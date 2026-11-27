#!/usr/bin/env node

import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveCurrentIrohaSdkRoot } from "../iroha-sdk-current.mjs";
import { configureCurrentWalletNative } from "../current-wallet-native.mjs";

export const DEFAULT_TORII_URL = "https://taira.sora.org";
export const OPENAPI_MAX_BYTES = 32 * 1024 * 1024;
const TIMEOUT_MS = 30_000;
// A cold public TAIRA OpenAPI download is over 4 MiB.
const OPENAPI_TIMEOUT_MS = 120_000;

export const REQUIRED_OPERATIONS = [
  "GET /v1/sccp/capabilities",
  "GET /v1/sccp/registry",
  "GET /v1/sccp/messages/recent",
  "GET /v1/kagemusha/{scheme}/wallets/{wallet}/loads/{request}",
  "GET /v1/kagemusha/{scheme}/wallets/{wallet}/loads/{request}/finality",
  "GET /v1/kagemusha/{scheme}/wallets/{wallet}/loads/{request}/epochs/{boundary}",
  "GET /v1/kagemusha/{scheme}/wallets/{wallet}/ledger/{entrypoint}/finality",
  "GET /v1/kagemusha/{scheme}/wallets/{wallet}/ledger/{entrypoint}/epochs/{boundary}",
  "GET /v1/kaigi/calls/{call_id}",
  "GET /v1/kaigi/calls/{call_id}/signals",
  "POST /v1/fees/quote",
  "POST /v1/pipeline/transactions",
  "GET /v1/pipeline/transactions/status",
  "GET /v1/explorer/transactions/{hash}",
  "GET /v1/explorer/blocks/{identifier}",
];

export const normalizeToriiUrl = (value) => {
  const url = new URL(value);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "E2E_TORII_URL must be an HTTP(S) root without credentials, query, or fragment.",
    );
  }
  if (
    url.protocol !== "https:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  ) {
    throw new Error("Remote Torii endpoints require HTTPS.");
  }
  return url.toString().replace(/\/+$/u, "");
};

export const readBoundedText = async (response, maxBytes) => {
  const declared = response.headers.get("content-length");
  if (
    declared !== null &&
    (!/^(0|[1-9][0-9]*)$/u.test(declared) ||
      !Number.isSafeInteger(Number(declared)) ||
      Number(declared) > maxBytes)
  ) {
    await response.body?.cancel();
    throw new Error(
      `Response exceeds the ${maxBytes}-byte limit or has invalid Content-Length.`,
    );
  }
  if (!response.body) throw new Error("Response body is missing.");
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes)
        throw new Error(`Response exceeds the ${maxBytes}-byte limit.`);
      chunks.push(Buffer.from(value));
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks, length),
    );
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
};

const fetchPublic = async (
  fetchImpl,
  root,
  path,
  accept,
  maxBytes,
  timeoutMs = TIMEOUT_MS,
) => {
  const response = await fetchImpl(`${root}${path}`, {
    method: "GET",
    headers: { accept },
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error(`GET ${path}: HTTP ${response.status}.`);
  }
  if (
    response.redirected ||
    (response.url && response.url !== `${root}${path}`)
  ) {
    await response.body?.cancel();
    throw new Error(`GET ${path}: response URL changed.`);
  }
  const contentType = (response.headers.get("content-type") ?? "")
    .split(";", 1)[0]
    .trim()
    .toLowerCase();
  if (contentType !== accept) {
    await response.body?.cancel();
    throw new Error(
      `GET ${path}: expected ${accept}, received ${contentType || "no Content-Type"}.`,
    );
  }
  return readBoundedText(response, maxBytes);
};

const openApiOperations = (document) => {
  if (
    !document ||
    typeof document !== "object" ||
    !document.paths ||
    typeof document.paths !== "object" ||
    Array.isArray(document.paths)
  ) {
    throw new Error("OpenAPI must contain a paths object.");
  }
  // Parameter labels do not change a route template's identity.
  const normalize = (method, path) =>
    `${method.toUpperCase()} ${path.replace(/\{[^}]+\}/gu, "{id}")}`;
  const operations = new Set();
  for (const [path, entry] of Object.entries(document.paths)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    for (const method of ["get", "post", "put", "patch", "delete"]) {
      if (
        entry[method] &&
        typeof entry[method] === "object" &&
        !Array.isArray(entry[method])
      ) {
        operations.add(normalize(method, path));
      }
    }
  }
  return REQUIRED_OPERATIONS.filter(
    (operation) => !operations.has(normalize(...operation.split(" "))),
  );
};

/** Public reads only. A successful report grants no authentication or write authority. */
export const runPublicTestnetPreflight = async ({
  toriiUrl = DEFAULT_TORII_URL,
  expectedNetworkId,
  fetchImpl = fetch,
} = {}) => {
  const endpoint = normalizeToriiUrl(toriiUrl);
  const sdkRoot = resolveCurrentIrohaSdkRoot({ log: () => {} });
  const { NetworkId, ToriiClient, discoverNetworkIdentity } = await import(
    pathToFileURL(join(sdkRoot, "dist/index.js")).href
  );
  let expected =
    expectedNetworkId === undefined ? null : NetworkId.parse(expectedNetworkId);
  const report = {
    schema: "iroha.wallet.public-testnet-preflight.v1",
    observed_at: new Date().toISOString(),
    endpoint,
    expected_network_id: expected?.literal ?? null,
    scope:
      "credential-free public reads and advertised operation inventory only",
    authenticated_reads_tested: false,
    live_writes_tested: false,
    finality_verified: false,
    monetary_readiness_verified: false,
    checks: {},
    errors: [],
  };
  const check = async (name, operation) => {
    try {
      report.checks[name] = { passed: true, ...(await operation()) };
    } catch (error) {
      const message = (
        error instanceof Error ? error.message : String(error)
      ).slice(0, 2048);
      report.checks[name] = { passed: false, error: message };
      report.errors.push(`${name}: ${message}`);
    }
  };
  const client = new ToriiClient(endpoint, {
    fetchImpl: (url, init) =>
      fetchImpl(url, { ...init, credentials: "omit", redirect: "error" }),
  });
  // Reuse the connection for public probes so a large download cannot delay identity.
  await check("identity", async () => {
    const identity = await discoverNetworkIdentity(client, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (
      (expected && identity.networkId.literal !== expected.literal) ||
      (endpoint === DEFAULT_TORII_URL && identity.networkPrefix !== 369)
    ) {
      throw new Error("The public identity differs from the selected network.");
    }
    expected = identity.networkId;
    report.expected_network_id = expected.literal;
    return {
      network_id: identity.networkId.literal,
      network_prefix: identity.networkPrefix,
      genesis_hash_hex: identity.genesisHashHex,
    };
  });
  await check("health", async () => {
    const body = await fetchPublic(
      fetchImpl,
      endpoint,
      "/health",
      "text/plain",
      1024,
    );
    if (body !== "Healthy")
      throw new Error("Health did not return the exact Healthy response.");
    return { response: body };
  });
  await check("readiness", async () => {
    const body = await fetchPublic(
      fetchImpl,
      endpoint,
      "/readyz",
      "text/plain",
      1024,
    );
    if (body !== "Ready")
      throw new Error("Readiness did not return the exact Ready response.");
    return { response: body };
  });
  await check("operations", async () => {
    const text = await fetchPublic(
      fetchImpl,
      endpoint,
      "/openapi.json",
      "application/json",
      OPENAPI_MAX_BYTES,
      OPENAPI_TIMEOUT_MS,
    );
    const missing = openApiOperations(JSON.parse(text));
    return {
      passed: missing.length === 0,
      required: REQUIRED_OPERATIONS,
      missing,
      response_bytes: Buffer.byteLength(text),
    };
  });
  await check("sccp", async () => {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    if (!report.checks.identity.passed)
      throw new Error("Public network identity could not be verified.");
    const capabilities = await client.getSccpCapabilitiesV1({ signal });
    const matches =
      capabilities.network_id ===
      Buffer.from(expected.toBytes()).toString("hex").toUpperCase();
    const summary = {
      observed_network_id_hex: capabilities.network_id,
      expected_network_id_matches: matches,
      committed_height: String(capabilities.committed_height),
      parliament_binding_ballot_available:
        capabilities.parliament_binding_ballot_available,
      reconciliation_available: capabilities.reconciliation_available,
    };
    if (!matches) {
      return {
        ...summary,
        passed: false,
        registry_and_messages: "skipped: exact NetworkId mismatch",
      };
    }
    const [registry, recent] = await Promise.all([
      client.getSccpRegistryV1({ signal }),
      client.listSccpRecentMessagesV1({ limit: 10, signal }),
    ]);
    return {
      ...summary,
      registry_routes: registry.length,
      recent_messages: recent.messages.length,
    };
  });
  if (
    report.checks.operations.passed === false &&
    !report.checks.operations.error
  ) {
    report.errors.push(
      `operations: missing ${report.checks.operations.missing.join(", ")}`,
    );
  }
  if (report.checks.sccp.expected_network_id_matches === false) {
    report.errors.push(
      "sccp: exact NetworkId mismatch; independently verify the deployment identity before selecting E2E_NETWORK_ID.",
    );
  }
  report.public_preflight_passed = Object.values(report.checks).every(
    (entry) => entry.passed,
  );
  return report;
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    configureCurrentWalletNative();
    const report = await runPublicTestnetPreflight({
      toriiUrl: process.env.E2E_TORII_URL ?? DEFAULT_TORII_URL,
      expectedNetworkId: process.env.E2E_NETWORK_ID,
    });
    const json = `${JSON.stringify(report, null, 2)}\n`;
    if (process.env.E2E_PREFLIGHT_OUTPUT) {
      await writeFile(resolve(process.env.E2E_PREFLIGHT_OUTPUT), json, {
        flag: "wx",
        mode: 0o600,
      });
    }
    process.stdout.write(json);
    process.exitCode = report.public_preflight_passed ? 0 : 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
