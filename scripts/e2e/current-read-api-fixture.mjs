import { execFileSync } from "node:child_process";
import { createServer } from "node:https";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  TAIRA_CHAIN_ID,
  TAIRA_TORII_URL,
} from "../../src/utils/firstReleaseNetworkIdentity.ts";

export { TAIRA_CHAIN_ID, TAIRA_TORII_URL };
const releaseHost = new URL(TAIRA_TORII_URL).hostname;

/** Trust this temporary loopback certificate only in the Electron test child. */
export const createLocalFixtureTls = (directory) => {
  const keyPath = join(directory, "read-api-fixture.key");
  const caPath = join(directory, "read-api-fixture.crt");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      `/CN=${releaseHost}`,
      "-addext",
      `subjectAltName=IP:127.0.0.1,DNS:localhost,DNS:${releaseHost}`,
      "-keyout",
      keyPath,
      "-out",
      caPath,
    ],
    { stdio: "ignore" },
  );
  return {
    options: { key: readFileSync(keyPath), cert: readFileSync(caPath) },
    caPath,
    dispose() {
      rmSync(keyPath, { force: true });
      rmSync(caPath, { force: true });
    },
  };
};

/** Environment for one isolated Electron child talking to this fixture. */
export const isolatedElectronEnv = ({ profile, fixture, storageKeyHex }) => {
  const env = {
    ...process.env,
    IROHA_WALLET_TEST_PROFILE: profile,
    IROHA_WALLET_TEST_STORAGE_KEY: storageKeyHex,
    IROHA_WALLET_TEST_TORII: JSON.stringify({
      host: releaseHost,
      port: fixture.port,
      caPath: fixture.caPath,
    }),
    NODE_EXTRA_CA_CERTS: fixture.caPath,
  };
  for (const name of [
    "ELECTRON_RUN_AS_NODE",
    "ELECTRON_RENDERER_URL",
    "NODE_OPTIONS",
    "VITE_DEFAULT_TORII_URL",
    "VITE_DEFAULT_CHAIN_ID",
    "VITE_DEFAULT_CHAIN_PRESET",
  ]) {
    delete env[name];
  }
  return env;
};

/** Both public sources must report the exact same genesis NetworkId. */
export const fixtureIdentityResponse = (
  path,
  networkId,
  networkPrefix = 369,
) => {
  if (path === "/v1/accounts/capabilities") {
    return {
      schema_version: 1,
      network_id: networkId,
      network_prefix: networkPrefix,
      allowed_signing: ["ed25519"],
    };
  }
  if (path === "/v1/explorer/blocks/1") {
    return {
      height: 1,
      hash: networkId,
      created_at: "2026-01-01T00:00:00Z",
      prev_block_hash: null,
    };
  }
  return null;
};

export const createCurrentReadApiFixture = async ({ tls, networkId }) => {
  const hash = "AB".repeat(32);
  const capabilities = {
    network_id: networkId.slice(5, 69),
    consensus_instance: hash,
    finality: {
      x_layout_id: "11".repeat(16),
      dst_sig: "22".repeat(43),
      result_tag: "33".repeat(24),
      result_body_tag: "44".repeat(29),
    },
    current_generation: null,
    coalition_slashable_floor: null,
    liability_clock: 0,
    forgery_max_generation: null,
    pause_panel_ids: null,
    parliament_binding_ballot_available: false,
    reconciliation_available: false,
    parameters: null,
    committed_height: 1,
    light_client_profiles: [],
    chain_id: "local-read-only-fixture",
    profiles: [],
    profiles_policy_hash: hash,
    limits: {
      recent_messages: 50,
      outbound_page: 256,
      controls_page: 64,
      rotations_page: 16,
    },
    path_templates: [
      "/v1/sccp/capabilities",
      "/v1/sccp/registry",
      "/v1/sccp/messages/recent",
    ],
  };
  const requests = [];
  const server = createServer(tls.options, (req, res) => {
    const path = new URL(req.url, "https://localhost").pathname;
    const identity = fixtureIdentityResponse(path, networkId);
    if (req.method === "GET" && identity) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(identity));
      return;
    }
    const canonicalAuth = [
      "x-iroha-account",
      "x-iroha-signature",
      "x-iroha-timestamp-ms",
      "x-iroha-nonce",
      "x-iroha-public-key",
    ].every(
      (name) =>
        typeof req.headers[name] === "string" && req.headers[name].length > 0,
    );
    requests.push({ method: req.method, path, canonicalAuth });
    res.setHeader("Content-Type", "application/json");
    if (req.method !== "GET") {
      res.statusCode = 405;
      res.end("{}");
      return;
    }
    if (path.startsWith("/v1/sccp/") && canonicalAuth) {
      res.statusCode = 400;
      res.end("{}");
      return;
    }
    if (path === "/v1/sccp/capabilities") res.end(JSON.stringify(capabilities));
    else if (path === "/v1/sccp/registry") res.end("[]");
    else if (path === "/v1/sccp/messages/recent")
      res.end('{"messages":[],"next_before":null}');
    else if (
      /^\/v1\/kagemusha\/[0-9a-f]{64}\/wallets\/[0-9a-f]{64}\/(?:loads\/[0-9a-f]{64}(?:\/finality|\/epochs\/2)?|ledger\/[0-9a-f]{64}\/(?:finality|epochs\/2))$/.test(
        path,
      ) &&
      canonicalAuth
    ) {
      const original = Buffer.from([1, 2, 3, 4]);
      res.setHeader("Content-Type", "application/x-norito");
      res.setHeader("Content-Length", String(original.length));
      res.setHeader("Cache-Control", "private, no-store");
      res.end(original);
    } else {
      res.statusCode = 404;
      res.end("{}");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    endpoint: `https://127.0.0.1:${server.address().port}`,
    caPath: tls.caPath,
    requests,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      tls.dispose();
    },
  };
};

export const verifyCurrentReadApiBridge = async ({
  page,
  fixture,
  networkId,
  accountId,
}) => {
  const { default: assert } = await import("node:assert/strict");
  const result = await page.evaluate(
    async (input) => {
      const context = {
        toriiUrl: input.endpoint,
        networkId: input.networkId,
        networkPrefix: 369,
        accountId: input.accountId,
      };
      const sccp = await window.iroha.getSccpSnapshot({
        toriiUrl: input.endpoint,
        networkId: input.networkId,
        limit: 10,
      });
      const common = { schemeId: "11".repeat(32), walletId: "22".repeat(32) };
      const reads = [
        {
          kind: "load-issuance",
          selection: { ...common, requestId: "33".repeat(32) },
        },
        {
          kind: "load-finality",
          selection: { ...common, requestId: "33".repeat(32) },
        },
        {
          kind: "load-epoch",
          selection: { ...common, requestId: "33".repeat(32), boundary: "2" },
        },
        {
          kind: "ledger-finality",
          selection: { ...common, entrypointHash: "ab".repeat(32) },
        },
        {
          kind: "ledger-epoch",
          selection: {
            ...common,
            entrypointHash: "ab".repeat(32),
            boundary: "2",
          },
        },
      ];
      const originals = [];
      for (const read of reads) {
        const original = await window.iroha.getOfflineWalletOriginal({
          ...context,
          ...read,
        });
        originals.push({
          kind: original.kind,
          accountId: original.accountId,
          networkId: original.networkId,
          bytes: Array.from(original.canonicalResponseOriginal),
          typed: ArrayBuffer.isView(original.canonicalResponseOriginal),
        });
      }
      return {
        routeCount: sccp.routes.length,
        messageCount: sccp.recent.messages.length,
        originals,
      };
    },
    { endpoint: fixture.endpoint, networkId, accountId },
  );
  assert.equal(result.routeCount, 0);
  assert.equal(result.messageCount, 0);
  assert.equal(result.originals.length, 5);
  for (const original of result.originals) {
    assert.equal(original.accountId, accountId);
    assert.equal(original.networkId, networkId);
    assert.equal(original.typed, true);
    assert.deepEqual(original.bytes, [1, 2, 3, 4]);
  }
  assert.equal(fixture.requests.length, 8);
  assert.ok(
    fixture.requests.every(
      (request) =>
        request.method === "GET" &&
        request.canonicalAuth === request.path.startsWith("/v1/kagemusha/"),
    ),
  );
};
