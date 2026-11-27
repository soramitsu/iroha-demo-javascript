#!/usr/bin/env node

import assert from "node:assert/strict";
import { configureCurrentWalletNative } from "../current-wallet-native.mjs";

configureCurrentWalletNative();
const { AccountAddress, LocalSigningContext, NetworkId, ToriiClient } =
  await import("@iroha/iroha-js");
const { buildCanonicalJsonRequest } = await import(
  "@iroha/iroha-js/canonical-request"
);

const DEFAULT_TORII_URL = "https://taira.sora.org";
const DEFAULT_NETWORK_ID =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
const TAIRA_NETWORK_PREFIX = 369;
const GOVERNANCE_ABI_VERSION = 1;
const DATA_MODEL_VERSION = 4;

const REQUIRED_OPERATIONS = [
  "GET /v1/gov/capabilities",
  "GET /v1/sccp/capabilities",
  "GET /v1/sccp/registry",
  "GET /v1/sccp/messages/recent",
  "POST /v1/gov/citizens/draft",
  "POST /v1/gov/parliament/attempts/draft",
  "POST /v1/gov/parliament/transitions/draft",
  "GET /v1/kaigi/calls/{call_id}",
  "GET /v1/kaigi/calls/{call_id}/signals",
  "GET /v1/soracloud/hf/lease/status",
  "POST /v1/soracloud/hf/lease/join",
  "GET /v1/subscriptions",
  "GET /v1/subscriptions/plans",
  "GET /v1/subscriptions/{id}",
  "POST /v1/subscriptions",
  "POST /v1/subscriptions/{id}/pause",
  "POST /v1/subscriptions/{id}/resume",
  "POST /v1/subscriptions/{id}/cancel",
  "POST /v1/subscriptions/{id}/keep",
  "POST /v1/subscriptions/{id}/charge-now",
  "GET /v1/vpn/profile",
  "POST /v1/vpn/quotes",
  "POST /v1/vpn/sessions",
  "GET /v1/vpn/sessions/{id}",
  "GET /v1/vpn/receipts",
  "POST /v1/vpn/receipts",
  "POST /v1/connect/session",
  "POST /v1/fees/quote",
  "POST /v1/pipeline/transactions",
  "GET /v1/pipeline/transactions/status",
  "GET /v1/explorer/transactions/{id}",
  "GET /v1/explorer/blocks/{id}",
  "GET /v1/explorer/metrics",
];

const normalizeBaseUrl = (value) => {
  const parsed = new URL(String(value ?? "").trim());
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("E2E_TORII_URL must use HTTP or HTTPS.");
  }
  parsed.hash = "";
  parsed.search = "";
  parsed.pathname = parsed.pathname.replace(/\/+$/u, "");
  return parsed.toString().replace(/\/$/u, "");
};

const toriiUrl = normalizeBaseUrl(
  process.env.E2E_TORII_URL ?? DEFAULT_TORII_URL,
);
const expectedNetworkId = NetworkId.parse(
  process.env.E2E_NETWORK_ID ?? DEFAULT_NETWORK_ID,
);

const requireOperatorCredential = (name) => {
  const value = String(process.env[name] ?? "").trim();
  if (!value) {
    throw new Error(
      `Current Torii governance reads require canonical authentication. Set ${name} for this read-only operator gate.`,
    );
  }
  return value;
};

const operatorAccountId = requireOperatorCredential("E2E_ACCOUNT_ID");
AccountAddress.parseEncoded(operatorAccountId, TAIRA_NETWORK_PREFIX);
const operatorPrivateKeyHex = requireOperatorCredential("E2E_PRIVATE_KEY_HEX");
if (!/^(?:[0-9a-fA-F]{2})+$/u.test(operatorPrivateKeyHex)) {
  throw new Error(
    "E2E_PRIVATE_KEY_HEX must be non-empty, even-length hexadecimal.",
  );
}
const operatorPrivateKey = Buffer.from(operatorPrivateKeyHex, "hex");

const fetchJson = async (path, init = {}) => {
  const response = await fetch(`${toriiUrl}${path}`, {
    method: "GET",
    ...init,
    headers: { accept: "application/json", ...init.headers },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 320);
    throw new Error(
      `GET ${path} failed with HTTP ${response.status}${detail ? `: ${detail}` : ""}`,
    );
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("json")) {
    throw new Error(`GET ${path} did not return JSON.`);
  }
  return response.json();
};

const normalizeOperation = (method, path) =>
  `${method.toUpperCase()} ${path.replace(/\{[^}]+\}/gu, "{id}")}`;

const operationsFromOpenApi = (openApi) => {
  assert.ok(openApi && typeof openApi === "object" && !Array.isArray(openApi));
  assert.ok(
    openApi.paths &&
      typeof openApi.paths === "object" &&
      !Array.isArray(openApi.paths),
    "OpenAPI must expose a paths object.",
  );
  const operations = new Set();
  for (const [path, item] of Object.entries(openApi.paths)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    for (const method of ["get", "post", "put", "patch", "delete"]) {
      if (item[method] && typeof item[method] === "object") {
        operations.add(normalizeOperation(method, path));
      }
    }
  }
  return operations;
};

const governanceRequest = await buildCanonicalJsonRequest({
  accountId: operatorAccountId,
  networkId: expectedNetworkId,
  method: "GET",
  path: "/v1/gov/capabilities",
  baseUrl: toriiUrl,
  privateKey: operatorPrivateKey,
});

const [openApi, governance] = await Promise.all([
  fetchJson("/openapi.json"),
  fetchJson("/v1/gov/capabilities", {
    method: governanceRequest.method,
    headers: governanceRequest.headers,
    redirect: "error",
  }),
]);

const operations = operationsFromOpenApi(openApi);
const missingOperations = REQUIRED_OPERATIONS.filter(
  (operation) =>
    !operations.has(normalizeOperation(...operation.split(" ", 2))),
);
assert.deepEqual(
  missingOperations,
  [],
  `OpenAPI is missing current wallet operations: ${missingOperations.join(", ")}`,
);

assert.equal(governance.schema, "iroha.governance.capabilities.v1");
assert.equal(governance.version, 1);
assert.equal(
  NetworkId.parse(governance.network_id).literal,
  expectedNetworkId.literal,
);
assert.equal(Number(governance.network_prefix), TAIRA_NETWORK_PREFIX);
assert.equal(Number(governance.abi_version), GOVERNANCE_ABI_VERSION);
assert.equal(Number(governance.data_model_version), DATA_MODEL_VERSION);
assert.deepEqual(
  Object.keys(governance).sort(),
  [
    "abi_version",
    "bond_escrow_account",
    "citizenship_asset_id",
    "citizenship_bond_amount",
    "citizenship_escrow_account",
    "current_height",
    "data_model_version",
    "invitation_phase_blocks",
    "min_bond_amount",
    "min_enactment_delay",
    "network_id",
    "network_prefix",
    "proposal_backed_referendum_ballots_supported",
    "schema",
    "standalone_plain_ballots_supported",
    "standalone_zk_ballots_supported",
    "supported_proposal_kinds",
    "supported_routes",
    "target_body_sizes",
    "version",
    "voting_asset_id",
  ].sort(),
);
assert.equal(governance.proposal_backed_referendum_ballots_supported, false);
assert.equal(governance.standalone_zk_ballots_supported, false);

const client = new ToriiClient(toriiUrl, {
  localSigningContext: new LocalSigningContext(
    expectedNetworkId,
    TAIRA_NETWORK_PREFIX,
  ),
  canonicalRequestAuth: {
    accountId: operatorAccountId,
    privateKey: operatorPrivateKey,
  },
});
// SCCP is explicitly public: the typed SDK omits configured credentials.
const sccpSignal = AbortSignal.timeout(15_000);
const sccpCapabilities = await client.getSccpCapabilitiesV1({
  signal: sccpSignal,
});
assert.equal(
  sccpCapabilities.network_id,
  Buffer.from(expectedNetworkId.toBytes()).toString("hex").toUpperCase(),
);
const [sccpRegistry, sccpMessages] = await Promise.all([
  client.getSccpRegistryV1({ signal: sccpSignal }),
  client.listSccpRecentMessagesV1({ limit: 10, signal: sccpSignal }),
]);
// Offline originals require exact caller-owned selectors. The local HTTPS
// Electron smoke exercises all five; this gate never probes arbitrary records.
const [vpnProfile, explorerMetrics] = await Promise.all([
  client.getVpnProfile(),
  client.getExplorerMetrics(),
]);

assert.ok(vpnProfile, "The current VPN profile must be available.");
assert.ok(
  explorerMetrics,
  "Canonical-authenticated explorer metrics must be available.",
);

console.log(
  [
    `Current TAIRA API verified at ${toriiUrl}.`,
    `NetworkId: ${expectedNetworkId.literal}.`,
    `Governance: ABI ${GOVERNANCE_ABI_VERSION}, data model ${DATA_MODEL_VERSION}.`,
    `VPN profile: ${vpnProfile.available ? "available" : "disabled"}.`,
    `SCCP: ${sccpRegistry.length} route(s), ${sccpMessages.messages.length} recent message(s).`,
  ].join("\n"),
);
