#!/usr/bin/env node
// Credential-free public preflight for a Torii test endpoint.
//
// It reads only public routes, sends no account headers, cookies or keys, and
// never submits a transaction. A passing report says the endpoint presents an
// agreeing public identity and advertises the wallet's operation inventory; it
// grants no authentication, write, finality or funding readiness.
import { writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveCompatibleIrohaSdkRoot } from "../iroha-sdk-compat.mjs";

export const DEFAULT_TORII_URL = "https://taira.sora.org";
// The official TAIRA I105 prefix. TAIRA resets change the genesis-derived
// NetworkId, so the wallet derives it at connection time instead of pinning a
// release literal; pass E2E_NETWORK_ID to require one independently verified.
export const TAIRA_NETWORK_PREFIX = 369;
export const OPENAPI_MAX_BYTES = 32 * 1024 * 1024;
const TIMEOUT_MS = 30_000;
// A cold public TAIRA OpenAPI download is several MiB.
const OPENAPI_TIMEOUT_MS = 120_000;
const GOVERNANCE_MAX_BYTES = 64 * 1024;

// Operations behind the wallet's endpoint-gated writes and Kaigi/Connect
// sessions (electron/endpointInspector.ts FEATURE_OPERATION_REQUIREMENTS).
export const REQUIRED_OPERATIONS = Object.freeze([
  "GET /v1/accounts/capabilities",
  "GET /v1/explorer/blocks/{identifier}",
  "POST /v1/fees/quote",
  "POST /v1/pipeline/transactions",
  "GET /v1/pipeline/transactions/status",
  "GET /v1/explorer/transactions/{hash}",
  "GET /v1/explorer/metrics",
  "GET /v1/kaigi/calls/{call_id}",
  "GET /v1/kaigi/calls/{call_id}/signals",
  "POST /v1/connect/session",
]);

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
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
};

const publicInit = (accept, timeoutMs) => ({
  method: "GET",
  headers: { accept },
  credentials: "omit",
  redirect: "error",
  cache: "no-store",
  signal: AbortSignal.timeout(timeoutMs),
});

const fetchPublic = async (
  fetchImpl,
  root,
  path,
  accept,
  maxBytes,
  { timeoutMs = TIMEOUT_MS, allowStatus = [200] } = {},
) => {
  const response = await fetchImpl(
    `${root}${path}`,
    publicInit(accept, timeoutMs),
  );
  if (!allowStatus.includes(response.status)) {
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
  if (response.status !== 200) {
    await response.body?.cancel();
    return { status: response.status, text: null };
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
  return { status: 200, text: await readBoundedText(response, maxBytes) };
};

export const missingOperations = (document) => {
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

const loadSdk = async () => {
  const sdkRoot = resolveCompatibleIrohaSdkRoot({ log: () => {} });
  const load = (file) =>
    import(pathToFileURL(join(sdkRoot, "dist", file)).href);
  const [{ NetworkId }, { ToriiClient }, { discoverNetworkIdentity }] =
    await Promise.all([
      load("networkId.js"),
      load("toriiClient.js"),
      load("networkIdentityDiscovery.js"),
    ]);
  return { NetworkId, ToriiClient, discoverNetworkIdentity };
};

/** Public reads only. A successful report grants no authentication or write authority. */
export const runPublicTestnetPreflight = async ({
  toriiUrl = DEFAULT_TORII_URL,
  expectedNetworkId = null,
  fetchImpl = fetch,
} = {}) => {
  const endpoint = normalizeToriiUrl(toriiUrl);
  const { NetworkId, ToriiClient, discoverNetworkIdentity } = await loadSdk();
  const expected = expectedNetworkId
    ? NetworkId.parse(expectedNetworkId)
    : null;
  const report = {
    schema: "iroha.wallet.public-testnet-preflight.v2",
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
  let identity = null;
  await check("identity", async () => {
    // The account bootstrap and the genesis block must agree; neither alone
    // establishes a network identity.
    identity = await discoverNetworkIdentity(client, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (expected && identity.networkId.literal !== expected.literal) {
      throw new Error(
        "The public identity differs from the independently verified E2E_NETWORK_ID.",
      );
    }
    if (
      endpoint === DEFAULT_TORII_URL &&
      identity.networkPrefix !== TAIRA_NETWORK_PREFIX
    ) {
      throw new Error("The public TAIRA endpoint reports a foreign prefix.");
    }
    return {
      network_id: identity.networkId.literal,
      network_prefix: identity.networkPrefix,
      genesis_hash_hex: identity.genesisHashHex,
    };
  });
  await check("health", async () => {
    const { text } = await fetchPublic(
      fetchImpl,
      endpoint,
      "/health",
      "text/plain",
      1024,
    );
    if (text !== "Healthy")
      throw new Error("Health did not return the exact Healthy response.");
    return { response: text };
  });
  await check("readiness", async () => {
    const { text } = await fetchPublic(
      fetchImpl,
      endpoint,
      "/readyz",
      "text/plain",
      1024,
    );
    if (text !== "Ready")
      throw new Error("Readiness did not return the exact Ready response.");
    return { response: text };
  });
  await check("operations", async () => {
    const { text } = await fetchPublic(
      fetchImpl,
      endpoint,
      "/openapi.json",
      "application/json",
      OPENAPI_MAX_BYTES,
      { timeoutMs: OPENAPI_TIMEOUT_MS },
    );
    const missing = missingOperations(JSON.parse(text));
    return {
      passed: missing.length === 0,
      required: REQUIRED_OPERATIONS,
      missing,
      response_bytes: Buffer.byteLength(text),
    };
  });
  // A feature contract may cross-check identity but never replaces it: an
  // absent or access-controlled governance projection does not fail the
  // preflight, a disagreeing one does.
  await check("governance", async () => {
    const { status, text } = await fetchPublic(
      fetchImpl,
      endpoint,
      "/v1/gov/capabilities",
      "application/json",
      GOVERNANCE_MAX_BYTES,
      { allowStatus: [200, 401, 403, 404] },
    );
    if (text === null) {
      return { available: false, http_status: status };
    }
    const payload = JSON.parse(text);
    if (!identity) {
      return {
        passed: false,
        available: true,
        cross_check: "skipped: no agreeing identity",
      };
    }
    const agrees =
      payload?.network_id === identity.networkId.literal &&
      payload?.network_prefix === identity.networkPrefix;
    return {
      passed: agrees,
      available: true,
      network_id: payload?.network_id ?? null,
      network_prefix: payload?.network_prefix ?? null,
      agrees_with_identity: agrees,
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
  if (report.checks.governance.agrees_with_identity === false) {
    report.errors.push(
      "governance: capabilities report a different chain identity than the account bootstrap and genesis block.",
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
    const report = await runPublicTestnetPreflight({
      toriiUrl: process.env.E2E_TORII_URL ?? DEFAULT_TORII_URL,
      expectedNetworkId: process.env.E2E_NETWORK_ID || null,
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
