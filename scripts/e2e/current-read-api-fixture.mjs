/* global BigInt */
// Loopback Torii fixture for the disposable Electron smoke checks.
//
// The wallet authorizes writes only for its release origin
// (https://taira.sora.org), so scripts/e2e/isolated-electron.cjs answers that
// origin with this fixture inside the Electron child. The certificate below is
// temporary and trusted only for that mapping in that child.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer as createHttpsServer } from "node:https";
import { createServer as createHttpServer } from "node:http";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolveCompatibleIrohaSdkRoot } from "../iroha-sdk-compat.mjs";

export const RELEASE_TORII_HOST = "taira.sora.org";
export const RELEASE_TORII_URL = `https://${RELEASE_TORII_HOST}`;
export const RELEASE_CHAIN_ID = "fc56984b-2be7-431d-840e-21514d1883f0";
export const RELEASE_NETWORK_PREFIX = 369;

/** Load SDK modules from the exact sibling SDK the wallet build uses. */
export const loadCurrentSdkModules = async (names) => {
  const root = resolveCompatibleIrohaSdkRoot({ log: () => {} });
  const modules = {};
  for (const [key, file] of Object.entries(names)) {
    modules[key] = await import(pathToFileURL(join(root, "dist", file)).href);
  }
  return modules;
};

/** Create a one-day certificate for the loopback fixture. */
export const createLocalFixtureTls = (directory) => {
  const keyPath = join(directory, "torii-fixture.key");
  const caPath = join(directory, "torii-fixture.crt");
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
      `/CN=${RELEASE_TORII_HOST}`,
      "-addext",
      `subjectAltName=DNS:${RELEASE_TORII_HOST},DNS:localhost,IP:127.0.0.1`,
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
      host: RELEASE_TORII_HOST,
      port: fixture.port,
      caPath: fixture.caPath,
    }),
    NODE_EXTRA_CA_CERTS: fixture.caPath,
  };
  for (const name of [
    "ELECTRON_RUN_AS_NODE",
    "ELECTRON_RENDERER_URL",
    "NODE_OPTIONS",
    "IROHA_ROOT",
    "VITE_DEFAULT_TORII_URL",
    "VITE_DEFAULT_CHAIN_ID",
    "VITE_DEFAULT_CHAIN_PRESET",
  ]) {
    delete env[name];
  }
  return env;
};

const CANONICAL_AUTH_HEADERS = [
  "x-iroha-account",
  "x-iroha-signature",
  "x-iroha-timestamp-ms",
  "x-iroha-nonce",
];
export const hasCanonicalAuth = (headers) =>
  CANONICAL_AUTH_HEADERS.every(
    (name) => typeof headers[name] === "string" && headers[name].length > 0,
  );

/**
 * Identity scenarios for the normal wallet path. `writes` is the expected
 * write gate once a wallet is selected: an identity source that disagrees
 * pauses writes; a missing feature contract or a compatible upgrade does not.
 */
export const IDENTITY_SCENARIOS = Object.freeze({
  agreement: {
    writes: "enabled",
    summary: "account capabilities, genesis and governance agree",
  },
  "governance-disagreement": {
    writes: "paused",
    summary: "governance capabilities report a different NetworkId",
  },
  "governance-unauthorized": {
    writes: "enabled",
    summary: "governance capabilities answer 401",
  },
  "governance-missing": {
    writes: "enabled",
    summary: "governance capabilities answer 404",
  },
  "governance-upgrade": {
    writes: "enabled",
    summary:
      "governance advertises extra routes and proposal kinds with the same chain identity",
  },
  "genesis-changed": {
    writes: "paused",
    summary: "the genesis block hash differs from account capabilities",
  },
});

/**
 * Endpoint faults the Kaigi smoke applies after a successful meeting. The
 * release origin follows an official TAIRA reset (both identity sources agree
 * on a new genesis) by re-pinning, so foreign-network is not a write block.
 */
export const ENDPOINT_FAULT_MODES = Object.freeze({
  "prefix-mismatch": "account capabilities report I105 prefix 753",
  "foreign-network": "both identity sources agree on a different genesis",
  "genesis-conflict":
    "the genesis block hash differs from account capabilities",
  "no-signals": "OpenAPI omits the Kaigi signal route",
  unavailable: "every connection is dropped",
});
const FIXTURE_MODES = new Set([
  ...Object.keys(IDENTITY_SCENARIOS),
  ...Object.keys(ENDPOINT_FAULT_MODES),
]);

export const XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const GOVERNANCE_ESCROW_ACCOUNT =
  "testuﾛ1NfｷgﾉﾓﾉBｦKﾌﾘﾒoﾇﾂﾛrG81ﾋjWﾎﾕVncwﾌSｱ3pﾘﾋﾉhUS9Q76";
const GOVERNANCE_PROPOSAL_KINDS = [
  "DEPLOY_CONTRACT",
  "RUNTIME_UPGRADE",
  "SCCP_ROUTE_GOVERNANCE",
  "VALIDATION_FEE_POLICY",
  "VALIDATION_FEE_PAYOUT_LIFECYCLE",
  "MUSUBI_REGISTRY_GOVERNANCE",
  "SORAFS_PROVIDER_GOVERNANCE",
  "CONTRACT_LIFECYCLE_GOVERNANCE",
  "CONTRACT_EMERGENCY_HOLD",
  "GLOBAL_DATA_TRIGGER_PERMISSION_GOVERNANCE",
];
// Torii's current route list (crates/iroha_torii/src/gov.rs handle_gov_capabilities).
const GOVERNANCE_ROUTES = [
  "/v1/gov/capabilities",
  "/v1/gov/citizens/draft",
  "/v1/gov/parliament/attempts/draft",
  "/v1/gov/parliament/attempts/{governance_attempt_id}",
  "/v1/gov/parliament/attempts/{governance_attempt_id}/plan",
  "/v1/gov/parliament/transitions/draft",
  "/v1/gov/sorafs/authority/proposals/{id}",
  "/v1/gov/sorafs/authority/heads/{id}",
  "/v1/gov/sorafs/authority/leases/{id}",
  "/v1/gov/ballots/plain",
  "/v1/validation-fee/proposals",
  "/v1/validation-fee/proposals/{proposal_id}",
  "/v1/validation-fee/proposals/draft",
];

// Torii's current 21-field GovernanceCapabilitiesV1 projection with its exact
// wire types: every count, height, prefix and version except `version` is a
// decimal string. An upgrade adds routes and proposal kinds but keeps the
// chain identity.
export const governanceCapabilities = ({
  networkId,
  networkPrefix,
  upgrade,
}) => ({
  schema: "iroha.governance.capabilities.v1",
  version: 1,
  network_id: networkId,
  current_height: "42",
  network_prefix: String(networkPrefix),
  abi_version: "1",
  data_model_version: "4",
  proposal_backed_referendum_ballots_supported: false,
  standalone_plain_ballots_supported: true,
  standalone_zk_ballots_supported: false,
  citizenship_asset_id: XOR_ASSET_DEFINITION_ID,
  citizenship_bond_amount: "10000",
  citizenship_escrow_account: GOVERNANCE_ESCROW_ACCOUNT,
  voting_asset_id: XOR_ASSET_DEFINITION_ID,
  min_bond_amount: "150",
  bond_escrow_account: GOVERNANCE_ESCROW_ACCOUNT,
  min_enactment_delay: "600",
  invitation_phase_blocks: "3600",
  target_body_sizes: {
    rules_committee: "7",
    agenda_council: "9",
    interest_panel: "11",
    review_panel: "13",
    coordination_council: "150",
    mpc_committee: "50",
    fma_committee: "5",
    oversight_committee: "7",
    policy_jury: "25",
    confirmation_jury: "1000",
  },
  supported_proposal_kinds: [
    ...GOVERNANCE_PROPOSAL_KINDS,
    ...(upgrade ? ["FIXTURE_FUTURE_PROPOSAL_KIND"] : []),
  ],
  supported_routes: [
    ...GOVERNANCE_ROUTES,
    ...(upgrade ? ["/v1/gov/fixture-future-route/{id}"] : []),
  ],
});

// Operations the wallet's write features require (electron/endpointInspector.ts).
export const ADVERTISED_OPERATIONS = Object.freeze([
  "POST /v1/fees/quote",
  "POST /v1/pipeline/transactions",
  "GET /v1/pipeline/transactions/status",
  "GET /v1/explorer/transactions/{hash}",
  "GET /v1/explorer/blocks/{identifier}",
  "GET /v1/explorer/metrics",
  "GET /v1/kaigi/calls/{call_id}",
  "GET /v1/kaigi/calls/{call_id}/signals",
  "POST /v1/connect/session",
  "GET /v1/gov/capabilities",
]);

const openApiDocument = (operations) => {
  const paths = {};
  for (const operation of operations) {
    const [method, path] = operation.split(" ");
    paths[path] ??= {};
    paths[path][method.toLowerCase()] = { responses: { 200: {} } };
  }
  return { openapi: "3.1.0", info: { title: "fixture" }, paths };
};

const readBody = async (req) => {
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 4 * 1024 * 1024) throw new Error("fixture body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

/**
 * A loopback Torii that serves the wallet's identity, inventory and read
 * surface. `routes` handles additional paths (writes, Kaigi, Connect) and
 * returns true when it answered.
 */
export const createWalletToriiFixture = async ({
  tls,
  sdk,
  scenario = "agreement",
  networkPrefix = RELEASE_NETWORK_PREFIX,
  operations = ADVERTISED_OPERATIONS,
  routes = [],
  upgradeHandlers = [],
  verifyGovernanceAuth = null,
}) => {
  if (!FIXTURE_MODES.has(scenario)) {
    throw new Error(`Unknown fixture scenario ${scenario}.`);
  }
  const network = sdk.NetworkId.fromBytes(new Uint8Array(32).fill(0x2b));
  const foreign = sdk.NetworkId.fromBytes(new Uint8Array(32).fill(0x2d));
  const state = {
    scenario,
    requests: [],
    failures: [],
    governanceReads: [],
    // Torii committed state for GET /v1/accounts/{id}/signing-key, keyed by
    // the canonical I105 literal; an absent account answers 404.
    signingKeys: new Map(),
    signingKeyReads: [],
  };
  const record = (req, url, extra = {}) => {
    const entry = {
      method: req.method,
      path: url.pathname,
      query: url.search,
      canonicalAuth: hasCanonicalAuth(req.headers),
      at: Date.now(),
      ...extra,
    };
    state.requests.push(entry);
    return entry;
  };
  const send = (res, status, value, headers = {}) => {
    const body =
      value === undefined
        ? ""
        : typeof value === "string"
          ? value
          : JSON.stringify(value);
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    });
    res.end(body);
  };
  const handler = async (req, res) => {
    const url = new URL(req.url, RELEASE_TORII_URL);
    const path = url.pathname;
    const entry = record(req, url);
    if (state.scenario === "unavailable") {
      entry.dropped = true;
      req.socket.destroy();
      return;
    }
    try {
      const body = await readBody(req);
      const context = { req, res, url, path, body, entry, send, state };
      for (const route of routes) {
        if (await route(context)) return;
      }
      const foreignIdentity = state.scenario === "foreign-network";
      if (req.method === "GET" && path === "/v1/accounts/capabilities") {
        return send(res, 200, {
          schema_version: 1,
          network_id: foreignIdentity ? foreign.literal : network.literal,
          network_prefix:
            state.scenario === "prefix-mismatch" ? 753 : networkPrefix,
          allowed_signing: ["ed25519"],
        });
      }
      if (req.method === "GET" && path === "/v1/explorer/blocks/1") {
        return send(res, 200, {
          hash:
            foreignIdentity ||
            state.scenario === "genesis-changed" ||
            state.scenario === "genesis-conflict"
              ? foreign.literal
              : network.literal,
          height: 1,
          prev_block_hash: null,
          created_at: "2026-11-25T00:00:00Z",
          transactions_hash: null,
          transactions_rejected: 0,
          transactions_total: 0,
        });
      }
      if (req.method === "GET" && path === "/openapi.json") {
        return send(
          res,
          200,
          openApiDocument(
            state.scenario === "no-signals"
              ? operations.filter(
                  (operation) => !operation.endsWith("/signals"),
                )
              : operations,
          ),
        );
      }
      if (req.method === "GET" && path === "/v1/gov/capabilities") {
        if (state.scenario === "governance-unauthorized") {
          return send(res, 401, {
            code: "canonical_auth_required",
            message: "fixture",
          });
        }
        if (state.scenario === "governance-missing") {
          return send(res, 404, { code: "not_found", message: "fixture" });
        }
        // Torii serves this projection only to a canonically authenticated
        // account; the smoke supplies the verifier for its wallet key.
        const authenticated = hasCanonicalAuth(req.headers);
        const verified =
          authenticated &&
          (!verifyGovernanceAuth || (await verifyGovernanceAuth(context)));
        state.governanceReads.push({
          scenario: state.scenario,
          authenticated,
          verified,
        });
        if (!verified) {
          return send(res, 401, { code: "canonical_auth_invalid" });
        }
        return send(
          res,
          200,
          governanceCapabilities({
            networkId:
              state.scenario === "governance-disagreement" || foreignIdentity
                ? foreign.literal
                : network.literal,
            networkPrefix,
            upgrade: state.scenario === "governance-upgrade",
          }),
        );
      }
      const signingKeyPath = /^\/v1\/accounts\/([^/]+)\/signing-key$/u.exec(
        path,
      );
      if (req.method === "GET" && signingKeyPath) {
        // Public committed-state read (crates/iroha_torii/src/account_signing_keys.rs).
        const accountId = decodeURIComponent(signingKeyPath[1]);
        const registered = state.signingKeys.get(accountId) ?? null;
        state.signingKeyReads.push({
          accountId,
          registered: registered !== null,
          canonicalAuth: hasCanonicalAuth(req.headers),
        });
        return registered
          ? send(res, 200, registered)
          : send(res, 404, {
              code: "account_signing_key_not_found",
              message: "fixture",
            });
      }
      if (
        req.method === "POST" &&
        /^\/v1\/accounts\/[^/]+\/(?:assets|transactions)\/query$/u.test(path)
      ) {
        return send(res, 200, { items: [], next_cursor: null, total: 0 });
      }
      if (
        req.method === "GET" &&
        /^\/v1\/accounts\/[^/]+\/transactions$/u.test(path)
      ) {
        return send(res, 200, {
          items: [],
          total: 0,
          has_more: false,
          count_mode: "exact",
        });
      }
      if (req.method === "GET" && path === "/health") {
        res.writeHead(200, { "Content-Type": "text/plain" });
        return res.end("Healthy");
      }
      entry.unanswered = true;
      return send(res, 404, { code: "not_found", message: "fixture" });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      state.failures.push({ path, message: message.slice(0, 300) });
      if (!res.headersSent) send(res, 400, { error: "fixture request failed" });
      else res.destroy();
    }
  };
  const server = createHttpsServer(tls.options, handler);
  // The counterpart app side of IrohaConnect runs in this Node process and
  // reaches the same relay over plain loopback HTTP.
  const appServer = createHttpServer(handler);
  for (const upgrade of upgradeHandlers) {
    server.on("upgrade", (req, socket, head) =>
      upgrade(req, socket, head, "wallet"),
    );
    appServer.on("upgrade", (req, socket, head) =>
      upgrade(req, socket, head, "app"),
    );
  }
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  await new Promise((resolve) => appServer.listen(0, "127.0.0.1", resolve));
  return {
    port: server.address().port,
    appUrl: `http://127.0.0.1:${appServer.address().port}`,
    caPath: tls.caPath,
    networkId: network.literal,
    foreignNetworkId: foreign.literal,
    networkPrefix,
    state,
    /** Register (`{ public_key, generation }`) or revoke (`null`) a key. */
    setAccountSigningKey(accountId, registered) {
      if (registered === null) state.signingKeys.delete(accountId);
      else state.signingKeys.set(accountId, registered);
    },
    setScenario(value) {
      if (!FIXTURE_MODES.has(value)) {
        throw new Error(`Unknown fixture scenario ${value}.`);
      }
      state.scenario = value;
    },
    unanswered() {
      return [
        ...new Set(
          state.requests
            .filter((request) => request.unanswered)
            .map((request) => `${request.method} ${request.path}`),
        ),
      ];
    },
    async close() {
      server.closeAllConnections?.();
      appServer.closeAllConnections?.();
      await Promise.all([
        new Promise((resolve) => server.close(resolve)),
        new Promise((resolve) => appServer.close(resolve)),
      ]);
      tls.dispose();
    },
  };
};

// --- IrohaConnect relay -----------------------------------------------------

const WEBSOCKET_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_RELAY_FRAME_BYTES = 512 * 1024;

const encodeWebSocketFrame = (opcode, payload) => {
  const length = payload.length;
  const header =
    length < 126
      ? Buffer.from([0x80 | opcode, length])
      : length < 65536
        ? Buffer.from([0x80 | opcode, 126, length >> 8, length & 0xff])
        : (() => {
            const value = Buffer.alloc(10);
            value[0] = 0x80 | opcode;
            value[1] = 127;
            value.writeBigUInt64BE(BigInt(length), 2);
            return value;
          })();
  return Buffer.concat([header, payload]);
};

/** A minimal RFC 6455 server endpoint for the relay (binary frames only). */
const acceptWebSocket = (req, socket, head, protocol, onMessage, onClose) => {
  const accept = createHash("sha1")
    .update(`${req.headers["sec-websocket-key"]}${WEBSOCKET_GUID}`)
    .digest("base64");
  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${accept}`,
      `Sec-WebSocket-Protocol: ${protocol}`,
      "",
      "",
    ].join("\r\n"),
  );
  let buffered = head?.length ? Buffer.from(head) : Buffer.alloc(0);
  let fragments = [];
  let closed = false;
  const peer = {
    send(bytes) {
      if (!closed) socket.write(encodeWebSocketFrame(0x2, Buffer.from(bytes)));
    },
    close(code = 1000) {
      if (closed) return;
      closed = true;
      const payload = Buffer.alloc(2);
      payload.writeUInt16BE(code);
      socket.end(encodeWebSocketFrame(0x8, payload));
    },
  };
  const finish = () => {
    if (!closed) closed = true;
    onClose(peer);
  };
  socket.on("close", finish);
  socket.on("error", () => socket.destroy());
  socket.on("data", (chunk) => {
    buffered = Buffer.concat([buffered, chunk]);
    for (;;) {
      if (buffered.length < 2) return;
      const fin = (buffered[0] & 0x80) !== 0;
      const opcode = buffered[0] & 0x0f;
      const masked = (buffered[1] & 0x80) !== 0;
      let length = buffered[1] & 0x7f;
      let offset = 2;
      if (length === 126) {
        if (buffered.length < 4) return;
        length = buffered.readUInt16BE(2);
        offset = 4;
      } else if (length === 127) {
        if (buffered.length < 10) return;
        length = Number(buffered.readBigUInt64BE(2));
        offset = 10;
      }
      if (!masked || length > MAX_RELAY_FRAME_BYTES) {
        socket.destroy();
        return;
      }
      if (buffered.length < offset + 4 + length) return;
      const mask = buffered.subarray(offset, offset + 4);
      const payload = Buffer.from(
        buffered.subarray(offset + 4, offset + 4 + length),
      );
      for (let index = 0; index < payload.length; index += 1) {
        payload[index] ^= mask[index % 4];
      }
      buffered = buffered.subarray(offset + 4 + length);
      if (opcode === 0x8) {
        peer.close();
        return;
      }
      if (opcode === 0x9) {
        socket.write(encodeWebSocketFrame(0xa, payload));
        continue;
      }
      if (opcode === 0xa) continue;
      fragments.push(payload);
      if (fin) {
        const message = Buffer.concat(fragments);
        fragments = [];
        onMessage(peer, message, opcode);
      }
    }
  });
  return peer;
};

const connectTokenProtocol = (token) =>
  `iroha-connect.token.v1.${Buffer.from(token, "utf8").toString("base64url")}`;

/**
 * Relay binary frames between one app and one wallet socket per registered
 * session. Each side must present its own session token as the subprotocol.
 */
export const createConnectRelay = () => {
  const sessions = new Map();
  const events = [];
  const relayRoute = async ({ req, res, path, send }) => {
    if (req.method === "POST" && path === "/v1/connect/session") {
      send(res, 403, { code: "fixture_registers_sessions_locally" });
      return true;
    }
    return false;
  };
  const upgrade = (req, socket, head, listener) => {
    const url = new URL(req.url, RELEASE_TORII_URL);
    const sid = url.searchParams.get("sid") ?? "";
    const role = url.searchParams.get("role") ?? "";
    const session = sessions.get(sid);
    const offered = String(req.headers["sec-websocket-protocol"] ?? "")
      .split(",")
      .map((value) => value.trim());
    const expectedListener = role === "wallet" ? "wallet" : "app";
    const token = session?.tokens[role];
    const protocol = token ? connectTokenProtocol(token) : null;
    if (
      url.pathname !== "/v1/connect/ws" ||
      !session ||
      !["app", "wallet"].includes(role) ||
      listener !== expectedListener ||
      !protocol ||
      !offered.includes(protocol) ||
      session.peers[role]
    ) {
      events.push({ sid, role, event: "refused" });
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    const other = role === "app" ? "wallet" : "app";
    session.peers[role] = acceptWebSocket(
      req,
      socket,
      head,
      protocol,
      (_peer, message) => {
        session.frames[role] += 1;
        events.push({ sid, role, event: "frame", bytes: message.length });
        if (session.peers[other]) session.peers[other].send(message);
        else session.queued[other].push(message);
      },
      () => {
        events.push({ sid, role, event: "closed" });
        session.peers[role] = null;
      },
    );
    events.push({ sid, role, event: "open" });
    for (const message of session.queued[role].splice(0)) {
      session.peers[role].send(message);
    }
  };
  return {
    route: relayRoute,
    upgrade,
    events,
    register({ sid, appToken, walletToken }) {
      sessions.set(sid, {
        tokens: { app: appToken, wallet: walletToken },
        peers: { app: null, wallet: null },
        queued: { app: [], wallet: [] },
        frames: { app: 0, wallet: 0 },
      });
    },
    frames(sid) {
      return { ...sessions.get(sid)?.frames };
    },
    closeAll() {
      for (const session of sessions.values()) {
        session.peers.app?.close();
        session.peers.wallet?.close();
      }
    },
  };
};

// --- Isolated Electron launch -------------------------------------------------

export const ISOLATED_ELECTRON_BOOTSTRAP = fileURLToPath(
  new URL("./isolated-electron.cjs", import.meta.url),
);
export const WALLET_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** Refuse Playwright debug logging, which can include filled secrets. */
export const refusePlaywrightDebugLogging = () => {
  if (["DEBUG", "DEBUG_FILE", "PWDEBUG"].some((name) => process.env[name])) {
    throw new Error(
      "Disable Playwright debug logging before running a wallet smoke check.",
    );
  }
};

/** Launch the built wallet in one disposable profile with the test vault key. */
export const launchIsolatedWallet = async ({
  electron,
  profile,
  fixture,
  storageKeyHex,
  extraArgs = [],
  timeout = 90_000,
}) => {
  const app = await electron.launch({
    args: [
      "-r",
      ISOLATED_ELECTRON_BOOTSTRAP,
      "--lang=en-US",
      ...extraArgs,
      WALLET_ROOT,
    ],
    cwd: profile,
    env: isolatedElectronEnv({ profile, fixture, storageKeyHex }),
    timeout,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(timeout);
  return { app, page };
};

/** Close one Electron child and its helpers without racing the profile lock. */
export const closeIsolatedWallet = async (app) => {
  if (!app) return;
  const child = app.process();
  const exited =
    child.exitCode !== null || child.signalCode !== null
      ? Promise.resolve()
      : new Promise((resolve) => child.once("exit", resolve));
  let timer;
  try {
    await Promise.race([
      Promise.all([app.close().catch(() => undefined), exited]),
      new Promise((resolve) => {
        timer = setTimeout(() => {
          try {
            // Playwright starts Electron in its own process group on Unix.
            if (process.platform === "win32") child.kill("SIGKILL");
            else process.kill(-child.pid, "SIGKILL");
          } catch (error) {
            if (error.code !== "ESRCH") throw error;
          }
          resolve();
        }, 10_000);
      }),
    ]);
    await exited;
  } finally {
    clearTimeout(timer);
  }
};

/** Non-loopback destinations the jail refused in one profile. */
export const readBlockedNetwork = (profile) => {
  try {
    return readFileSync(join(profile, "blocked-network.jsonl"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
};

/**
 * Verify an X-Iroha-* canonical request signature for one known account over
 * the exact request bytes and the fixture's NetworkId.
 */
export const verifyCanonicalRequest = async ({
  sdk,
  req,
  url,
  body,
  networkId,
  publicKeyHex,
}) => {
  const { ed25519 } = await import("@noble/curves/ed25519");
  const timestampMs = Number(req.headers["x-iroha-timestamp-ms"]);
  const message = sdk.canonicalRequestSignatureMessage({
    networkId: sdk.NetworkId.parse(networkId),
    method: req.method,
    path: url.pathname,
    query: url.searchParams,
    body,
    timestampMs,
    nonce: req.headers["x-iroha-nonce"],
  });
  return ed25519.verify(
    Buffer.from(String(req.headers["x-iroha-signature"]), "base64"),
    message,
    Buffer.from(publicKeyHex, "hex"),
  );
};
