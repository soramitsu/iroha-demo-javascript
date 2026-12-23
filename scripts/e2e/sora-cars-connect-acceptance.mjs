// Opt-in local acceptance: the SORA Cars Connect app client against the wallet's
// normal renderer.
//
//   SORA_CARS_GAME_ROOT=/path/to/sora-cars \
//   SORA_CARS_GAME_NATIVE_DIR=/path/to/iroha_js/native \
//   node scripts/e2e/sora-cars-connect-acceptance.mjs [--cases a,b] [--include-pending] [--headed] [--startup-only]
//
// SORA_CARS_GAME_NATIVE_DIR is the checksum-authenticated native binding the
// game SDK needs in Node to parse account literals (the paired evidence used
// the one built from SDK c076bbd3). SORA_CARS_BROWSER_EXECUTABLE or
// SORA_CARS_BROWSER_CHANNEL select a Chromium when Playwright's pinned build
// is not installed. SORA_CARS_STEP_TIMEOUT_MS bounds each wait.
//
// What runs, and what is real:
//
// * Game side, in a child process: the game checkout's own SDK
//   (node_modules/@iroha/iroha-js), an app session built exactly as
//   `RaceChainClient.connect()` builds it, the game's `settleRace` and
//   `checkWalletTransactionTransport`, and SDK finalization to verify the
//   wallet's signature. The settlement instruction is decoded from this
//   repository's committed fixture and rebuilt for the paired account.
// * Relay: a loopback pass-through for `/v1/connect/session` and
//   `/v1/connect/ws`. It refuses any frame that is not in Torii's wallet layout
//   (288-byte session ID field) instead of transcoding it; the game SDK from
//   7667e62b emits that layout itself. It does not reproduce Torii's
//   decode/re-encode, approval verification or buffering limits.
// * Wallet side: the production renderer (src/) in Chromium, clicked through
//   its normal approve/reject buttons, and the production
//   electron/irohaConnectBoundary.ts loaded in Node against the current
//   sibling SDK (scripts/iroha-sdk-current.mjs). Transaction reviews take the
//   production off-thread path: the preload client
//   (electron/connectTransactionReviewClient.ts) and the main-process runner
//   (electron/connectTransactionReviewRunner.ts) drive the production worker
//   core (electron/connectTransactionReviewWorkerCore.ts), and with it the
//   SDK's `reviewTransactionPayload`, in a worker thread
//   (scripts/e2e/connect-review-worker.mjs).
//
// Harness seams (the packaged app is unchanged and still write-authorizes only
// the release origins):
//
// * `window.iroha` is supplied by this script. Its Connect methods mirror
//   electron/preload.ts (the same boundary calls) and are forwarded to Node
//   over same-origin HTTP: synchronous XHR for the methods preload exposes
//   synchronously, fetch for the rest.
// * The review worker loads the production worker core through Vite SSR
//   instead of dist/main/connectTransactionReviewWorker.mjs, and skips that
//   entry's native-binding install (see connect-review-worker.mjs).
// * Endpoint inspection and the boundary's `assertContext` accept exactly the
//   loopback relay and the fixture network instead of a release origin.
// * `authorize` records the confirmation the main process would turn into its
//   native dialog and answers it from the case plan; `sign` uses a disposable
//   in-memory Ed25519 key.
//
// Output: output/e2e/sora-cars-connect/<run>/report.json (git-ignored).
import assert from "node:assert/strict";
import { execFileSync, fork } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { brotliDecompressSync } from "node:zlib";

import {
  buildIrohaSdkAliases,
  resolveCurrentIrohaSdkRoot,
} from "../iroha-sdk-current.mjs";
import {
  buildIrohaConnectWidgetAliases,
  resolveCurrentIrohaConnectWidgetRoot,
} from "../iroha-connect-widget-current.mjs";
import { createHarnessConnectReviewWorker } from "./connect-review-worker.mjs";

const HARNESS_FILE = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(HARNESS_FILE), "../..");
const rendererRoot = join(repoRoot, "src");
const FIXTURE_DIRECTORY = join(
  repoRoot,
  "tests/fixtures/sora-cars-settlement-20261120",
);

/** Loopback-only chain identifier for the fixture network (not a release chain). */
const HARNESS_CHAIN_ID = "5ca25ca2-0000-4000-8000-000000000753";
const RELAY_MAX_FRAME_BYTES = 16 * 1024 * 1024;
const TORII_SESSION_ID_FIELD_BYTES = 288;
const STEP_TIMEOUT_MS = Number(
  process.env.SORA_CARS_STEP_TIMEOUT_MS ?? 900_000,
);
const DEEP_LINK_EVENT = "iroha-connect-deep-link";
/** Title of the renderer's dialog while a request is under review. */
const REVIEW_PROGRESS_TITLE = "Reviewing request...";

const sha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");
const describeError = (error, depth = 0) =>
  error instanceof Error
    ? {
        name: error.name,
        message: error.message,
        ...(error.code === undefined ? {} : { code: String(error.code) }),
        ...(error.reason === undefined ? {} : { reason: String(error.reason) }),
        // Node's fetch reports the transport failure only in `cause`.
        ...(error.cause === undefined || depth > 2
          ? {}
          : { cause: describeError(error.cause, depth + 1) }),
      }
    : { name: "Error", message: String(error) };
const delay = (ms) =>
  new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
const roundMs = (ms) => Math.round(ms * 10) / 10;

// ───────────────────────────── case plan ─────────────────────────────────────

/**
 * `decision` is what the harness does when the wallet shows a signing review.
 * `expect` is the outcome the case must reach. `refusal`, for a refusal before
 * consent, is the wallet reason the game must receive, so that the intended
 * check (not some earlier one) is the one that fired. The binding checks use
 * the wording of the SDK's `reviewTransactionPayload`, which the boundary
 * relays after "The wallet refused this transaction: ". `pending` (unused
 * since the wallet's execution-request corridor landed) would name a wallet
 * change a case waits for; such cases run only with `--include-pending`.
 */
export const ACCEPTANCE_CASES = Object.freeze({
  pairing: {
    summary:
      "The game's RaceChainClient pairs with the wallet through the normal connection dialog.",
    pairVia: "race-chain-client",
    request: null,
  },
  ordinary: {
    summary:
      "An ordinary-size game transaction reaches the wallet's review or is refused with a response the game receives.",
    pairVia: "sdk-session",
    request: "ordinary",
    decision: "approve",
  },
  "settlement-approved": {
    summary:
      "The full-size settlement is reviewed, approved in the renderer, and the game verifies the signature over the payload hash.",
    pairVia: "sdk-session",
    request: "settlement",
    decision: "approve",
    expect: "signed",
  },
  "settlement-rejected": {
    summary:
      "The full-size settlement is reviewed and rejected in the renderer; the game receives no signature.",
    pairVia: "sdk-session",
    request: "settlement",
    decision: "reject",
    expect: "rejected-by-user",
  },
  "settlement-changed-outcome": {
    summary:
      "A settlement whose outcome no longer matches its proof statement is not presented as the recorded terms.",
    pairVia: "sdk-session",
    request: "settlement-changed-outcome",
    decision: "reject",
    expect: "refused-before-consent",
    // Not expressible against the current SDK: its review has no typed
    // game-settlement description and no outcome/statement-commitment check,
    // so this request is refused for another reason and the case fails here
    // until the SDK's settlement review reports this one.
    refusal: /settlement outcome differs from its statement commitment/u,
  },
  "settlement-wrong-network": {
    summary: "A settlement for another NetworkId is refused before consent.",
    pairVia: "sdk-session",
    request: "settlement-wrong-network",
    decision: "reject",
    expect: "refused-before-consent",
    refusal: /transaction payload NetworkId differs from the session network/u,
  },
  "settlement-wrong-account": {
    summary:
      "A settlement whose authority is not the paired account is refused before consent.",
    pairVia: "sdk-session",
    request: "settlement-wrong-account",
    decision: "reject",
    expect: "refused-before-consent",
    refusal: /transaction payload authority differs from the approved account/u,
  },
  oversize: {
    summary:
      "A frame above every wallet ceiling is refused without reaching review.",
    pairVia: "sdk-session",
    request: "oversize",
    decision: "reject",
    expect: "refused-at-admission",
  },
});

/** Parse `--cases a,b`, `--include-pending` and `--headed`. */
export const parseAcceptanceArguments = (argv) => {
  const options = {
    cases: null,
    includePending: false,
    headed: false,
    startupOnly: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--include-pending") options.includePending = true;
    else if (argument === "--headed") options.headed = true;
    else if (argument === "--startup-only") options.startupOnly = true;
    else if (argument === "--cases") {
      const value = argv[(index += 1)];
      assert.ok(value, "--cases requires a comma-separated list");
      options.cases = value.split(",").map((name) => name.trim());
    } else throw new Error(`Unknown argument ${argument}`);
  }
  const selected =
    options.cases ??
    Object.entries(ACCEPTANCE_CASES)
      .filter(([, plan]) => options.includePending || !plan.pending)
      .map(([name]) => name);
  for (const name of selected) {
    assert.ok(
      Object.hasOwn(ACCEPTANCE_CASES, name),
      `Unknown acceptance case ${name}`,
    );
  }
  assert.ok(selected.length > 0, "No acceptance case selected");
  return { ...options, cases: options.startupOnly ? [] : selected };
};

// ───────────────────────────── provenance ────────────────────────────────────

const git = (directory, ...args) => {
  try {
    // Porcelain status lines start with significant spaces: trim line ends only.
    return execFileSync("git", ["-C", directory, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).replace(/\n+$/u, "");
  } catch {
    return null;
  }
};

/** Read-only description of a checkout: commit and whether `paths` are dirty. */
export const describeCheckout = (directory, paths = ["."]) => {
  const commit = git(directory, "rev-parse", "HEAD");
  const status = git(directory, "status", "--porcelain", "--", ...paths);
  return {
    directory,
    commit,
    dirty: status === null ? null : status.length > 0,
    dirtyPaths: status ? status.split("\n").map((line) => line.slice(3)) : [],
  };
};

/** Wallet sources whose exact bytes decide what is displayed and signed. */
export const WALLET_SOURCE_FILES = Object.freeze([
  "src/components/HeaderIrohaConnectButton.vue",
  "src/components/ui/AppDialog.vue",
  "src/services/iroha.ts",
  "src/utils/irohaConnect.ts",
  "src/utils/soraswapConnectWire.ts",
  "src/utils/connectTransactionReview.ts",
  "src/types/connectTransactionReview.ts",
  "src/composables/useConnectRequestReview.ts",
  "electron/irohaConnectBoundary.ts",
  "electron/connectTransactionReviewClient.ts",
  "electron/connectTransactionReviewProtocol.ts",
  "electron/connectTransactionReviewRunner.ts",
  "electron/connectTransactionReviewWorker.ts",
  "electron/connectTransactionReviewWorkerCore.ts",
  "electron/preload.ts",
  "electron/main.ts",
  "scripts/e2e/sora-cars-connect-acceptance.mjs",
  "scripts/e2e/connect-review-worker.mjs",
]);

export const digestFiles = (root, files) =>
  Object.fromEntries(
    files.map((file) => [file, sha256Hex(readFileSync(join(root, file)))]),
  );

/**
 * Per-case responsiveness: every transaction inspection (run in the review
 * worker thread, as the main process runs it), the slowest bridge calls, and
 * what the renderer's main thread experienced in the harness.
 */
export const summarizeResponsiveness = (events, renderer) => {
  const inspections = events
    .filter((event) => event.event === "inspection")
    .map(({ payloadBytes, ok, wallMs, threadCpuMs, roundTripMs }) => ({
      payloadBytes,
      ok,
      wallMs,
      threadCpuMs,
      roundTripMs,
    }));
  const bridgeCalls = events
    .filter(
      (event) =>
        event.event === "bridge" && typeof event.durationMs === "number",
    )
    .map(({ method, durationMs }) => ({ method, durationMs }))
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, 3);
  const longTasks = renderer?.longTasks ?? [];
  const stalls = renderer?.stalls ?? [];
  return {
    inspections,
    slowestBridgeCalls: bridgeCalls,
    renderer:
      renderer === null || renderer === undefined
        ? null
        : {
            longTaskObserver: renderer.longTaskObserver,
            longestTaskMs: Math.max(
              0,
              ...longTasks.map((task) => task.durationMs),
            ),
            longestHeartbeatGapMs: Math.max(
              0,
              ...stalls.map((stall) => stall.gapMs),
            ),
            longTasksOver1s: longTasks.filter((task) => task.durationMs >= 1000)
              .length,
          },
  };
};

// ───────────────────────────── loopback relay ────────────────────────────────

/** Byte length Torii's layout gives the first frame field (the session ID). */
export const sessionIdFieldBytes = (frame) =>
  frame.length >= 8 ? Number(frame.readBigUInt64LE(0)) : -1;

const connectTokenFromProtocols = (header) => {
  for (const protocol of String(header ?? "").split(",")) {
    const match = /^iroha-connect\.token\.v1\.([A-Za-z0-9_-]+)$/u.exec(
      protocol.trim(),
    );
    if (match) return Buffer.from(match[1], "base64url").toString("utf8");
  }
  return null;
};

/**
 * Loopback stand-in for the Torii Connect relay and the one public game route
 * the client reads before a large request. Frames pass through unchanged.
 */
export const startLoopbackRelay = async ({ networkId, profileId, log }) => {
  const { WebSocketServer } = await import("ws");
  const sessions = new Map();
  let origin = "";
  const readJson = async (request) => {
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      assert.ok(size <= 64 * 1024, "relay request body is too large");
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  };
  const json = (response, status, value) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(value));
  };
  const http = createHttpServer((request, response) => {
    void (async () => {
      const url = new URL(request.url, origin);
      if (request.method === "POST" && url.pathname === "/v1/connect/session") {
        const body = await readJson(request);
        assert.equal(body.network_id, networkId, "session NetworkId");
        assert.equal(body.node, origin, "session node");
        const tokens = Object.fromEntries(
          ["app", "wallet", "management", "relay"].map((role) => [
            role,
            randomBytes(32).toString("base64url"),
          ]),
        );
        const uri = (role) =>
          `iroha://connect?${new URLSearchParams({
            sid: body.sid,
            network_id: body.network_id,
            app_pk: body.app_pk,
            nonce: body.nonce,
            node: origin,
            v: "1",
            role,
            token: tokens[role],
            relay: tokens.relay,
          })}`;
        sessions.set(body.sid, {
          sid: body.sid,
          tokens,
          sockets: { app: null, wallet: null },
          queued: { app: [], wallet: [] },
          frames: [],
          closed: [],
        });
        log({ event: "session-registered", sid: body.sid });
        return json(response, 200, {
          sid: body.sid,
          network_id: body.network_id,
          app_pk: body.app_pk,
          nonce: body.nonce,
          wallet_uri: uri("wallet"),
          app_uri: uri("app"),
          token_app: tokens.app,
          token_wallet: tokens.wallet,
          token_management: tokens.management,
          token_relay: tokens.relay,
        });
      }
      if (
        request.method === "GET" &&
        url.pathname === "/v1/games/capabilities"
      ) {
        // The game reads this before sending a frame above 64,000 bytes.
        return json(response, 200, {
          version: 1,
          enabled: true,
          native_game_sessions: true,
          network_id: networkId,
          execution_transport_ready: true,
          profiles: [{ profile_id: profileId, qualified: true }],
        });
      }
      log({
        event: "unexpected-route",
        method: request.method,
        path: url.pathname,
      });
      return json(response, 404, {
        error: "not served by the acceptance relay",
      });
    })().catch((error) => {
      log({ event: "relay-error", error: describeError(error) });
      json(response, 500, { error: String(error?.message ?? error) });
    });
  });
  const sockets = new WebSocketServer({
    noServer: true,
    maxPayload: RELAY_MAX_FRAME_BYTES,
    perMessageDeflate: false,
  });
  const deliver = (session, to, frame) => {
    const socket = session.sockets[to];
    if (socket?.readyState === 1) socket.send(frame);
    else session.queued[to].push(frame);
  };
  http.on("upgrade", (request, socket, head) => {
    const url = new URL(request.url, origin);
    const session = sessions.get(url.searchParams.get("sid"));
    const role = url.searchParams.get("role");
    const token = connectTokenFromProtocols(
      request.headers["sec-websocket-protocol"],
    );
    if (
      url.pathname !== "/v1/connect/ws" ||
      !session ||
      (role !== "app" && role !== "wallet") ||
      token !== session.tokens[role] ||
      session.sockets[role]
    ) {
      log({ event: "upgrade-refused", role, sid: session?.sid ?? null });
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(request, socket, head, (ws) => {
      const peer = role === "app" ? "wallet" : "app";
      session.sockets[role] = ws;
      log({ event: "socket-open", role, sid: session.sid });
      for (const frame of session.queued[role].splice(0)) ws.send(frame);
      ws.on("message", (data, isBinary) => {
        const frame = Buffer.from(data);
        const record = {
          from: role,
          bytes: frame.length,
          sha256: sha256Hex(frame),
          sessionIdFieldBytes: sessionIdFieldBytes(frame),
          forwarded: false,
        };
        session.frames.push(record);
        if (
          !isBinary ||
          record.sessionIdFieldBytes !== TORII_SESSION_ID_FIELD_BYTES
        ) {
          // No transcoding: only Torii's wallet layout is relayed.
          log({ event: "frame-refused", ...record });
          ws.close(1008, "frame is not in the Torii Connect layout");
          return;
        }
        record.forwarded = true;
        log({ event: "frame", ...record });
        deliver(session, peer, frame);
      });
      ws.on("close", (code, reason) => {
        session.closed.push({ role, code, reason: reason.toString("utf8") });
        log({ event: "socket-close", role, sid: session.sid, code });
        session.sockets[role] = null;
        // Harness policy, not verified against Torii: a departing peer ends the session.
        session.sockets[peer]?.close(1000, `${role} left the session`);
      });
    });
  });
  // The game client builds a 2.7 MB settlement synchronously before its next
  // request, so its event loop can miss the server closing an idle keep-alive
  // socket and then reuse it ("fetch failed"). Keep idle sockets for a step.
  http.keepAliveTimeout = STEP_TIMEOUT_MS;
  http.headersTimeout = STEP_TIMEOUT_MS + 1_000;
  await new Promise((resolveListen) =>
    http.listen(0, "127.0.0.1", resolveListen),
  );
  origin = `http://127.0.0.1:${http.address().port}`;
  return {
    origin,
    session: (sid) => sessions.get(sid) ?? null,
    /** Send bytes to the wallet as if the app had sent them (not recorded as app frames). */
    injectTowardWallet: (sid, frame) => {
      const session = sessions.get(sid);
      assert.ok(session, "unknown relay session");
      session.frames.push({
        from: "harness-injection",
        bytes: frame.length,
        sha256: sha256Hex(frame),
        sessionIdFieldBytes: sessionIdFieldBytes(Buffer.from(frame)),
        forwarded: true,
      });
      deliver(session, "wallet", Buffer.from(frame));
    },
    close: async () => {
      for (const client of sockets.clients) client.terminate();
      await new Promise((resolveClose) => sockets.close(resolveClose));
      await new Promise((resolveClose) => http.close(resolveClose));
    },
  };
};

// ───────────────────────────── game client (child) ───────────────────────────

/**
 * Split a compact-length Norito sequence into its fields (the transaction
 * payload uses compact lengths; Connect frames use fixed u64 lengths).
 */
const requireSingleSettlementArchive = (compactFields, payload) => {
  const fields = compactFields(payload);
  assert.equal(fields.length, 10, "transaction payload field count");
  const executable = fields[3];
  assert.equal(executable.readUInt32LE(0), 0, "native instruction executable");
  const vector = compactFields(executable.subarray(4))[0];
  const archives = compactFields(vector.subarray(8));
  assert.equal(Number(vector.readBigUInt64LE(0)), archives.length);
  assert.equal(archives.length, 1, "exactly one instruction");
  return archives[0];
};

const runGameClient = async () => {
  let context = null;
  let active = null;
  let pairings = 0;
  const emit = (message) => process.send(message);

  const handlers = {
    async init({
      gameRoot,
      relayOrigin,
      networkId,
      fixtureDirectory,
      cacheDir,
    }) {
      // The game's own SDK dependency, shared with the game sources loaded
      // below; the wallet side uses the current sibling SDK.
      const sdkRoot = realpathSync(
        join(gameRoot, "node_modules/@iroha/iroha-js"),
      );
      const exportsMap = JSON.parse(
        readFileSync(join(sdkRoot, "package.json"), "utf8"),
      ).exports;
      const sdk = (name) =>
        import(
          pathToFileURL(resolve(sdkRoot, exportsMap[`./${name}`].import)).href
        );
      const [connect, codec, norito, gameCodec] = await Promise.all([
        sdk("connect-browser"),
        sdk("transaction-codec"),
        sdk("norito"),
        sdk("game"),
      ]);
      const { createServer } = await import("vite");
      const vite = await createServer({
        root: gameRoot,
        configFile: false,
        cacheDir,
        logLevel: "error",
        appType: "custom",
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, include: [] },
        // One SDK instance for the game sources and for this client.
        ssr: { external: ["@iroha/iroha-js"] },
      });
      const [races, client, environment] = await Promise.all([
        vite.ssrLoadModule("/src/chain/races.ts"),
        vite.ssrLoadModule("/src/chain/client.ts"),
        vite.ssrLoadModule("/src/game/environment.ts"),
      ]);
      const { compactFields } = await import(
        pathToFileURL(join(gameRoot, "scripts/fixtures/connect-wallet.mjs"))
          .href
      );
      // The game checkout's own @noble/curves.
      const { ed25519 } = createRequire(join(gameRoot, "package.json"))(
        "@noble/curves/ed25519",
      );
      const manifest = JSON.parse(
        readFileSync(join(fixtureDirectory, "capture.json"), "utf8"),
      );
      context = {
        gameRoot,
        relayOrigin,
        fixtureDirectory,
        manifest,
        sdkRoot,
        connect,
        codec,
        norito,
        gameCodec,
        vite,
        races,
        client,
        compactFields,
        ed25519,
        network: connect.NetworkId.parse(networkId),
        profileId: environment.RACE_PROFILE_ID,
        settlement: null,
      };
      return {
        sdkRoot,
        profileId: context.profileId,
        signRequestFrameOverhead:
          connect.CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_V1,
        nativeDir: process.env.IROHA_JS_NATIVE_DIR ?? null,
      };
    },

    /** Decode the fixture's settlement and prove the rebuild is byte-identical. */
    async loadSettlement() {
      const { manifest, fixtureDirectory, compactFields, norito, codec } =
        context;
      const payload = brotliDecompressSync(
        readFileSync(join(fixtureDirectory, manifest.unsignedPayload.path)),
        { maxOutputLength: 4 * 1024 * 1024 },
      );
      assert.equal(sha256Hex(payload), manifest.unsignedPayload.decoded.sha256);
      const instruction = norito.noritoDecodeInstructionBoxArchive(
        requireSingleSettlementArchive(compactFields, payload),
      );
      assert.deepEqual(Object.keys(instruction), ["SettleGameSessionV1"]);
      const feePayment = {
        payer: "authority",
        chargeLimits: [
          {
            kind: "nexus",
            assetDefinitionId: manifest.displayFields.feeAsset.value,
            maxAmount: manifest.displayFields.maximumFee.value,
          },
        ],
      };
      const body = instruction.SettleGameSessionV1;
      const rebuilt = codec.buildBrowserInstructionTransactionPayload({
        networkId: context.connect.NetworkId.parse(manifest.networkId),
        authority: manifest.authority,
        instructions: [
          context.races.settleRace(body.session_id, body.proof, body.outcome),
        ],
        feePayment,
        creationTimeMs: 1n,
        ttlMs: 120_000,
      });
      const identical = Buffer.from(rebuilt).equals(payload);
      context.settlement = { body, feePayment };
      return {
        sessionId: body.session_id,
        winnerSlots: body.outcome.winner_slots,
        fixtureRebuildIdentical: identical,
        fixturePayloadSha256: sha256Hex(payload),
        rebuiltPayloadSha256: sha256Hex(rebuilt),
      };
    },

    /** Pair as the game does; the approval arrives later as an event. */
    async pair({ via }) {
      const { connect, relayOrigin, network, client, profileId } = context;
      active?.close();
      const pairingId = (pairings += 1);
      const watch = (pairing, waitForApproval) => {
        waitForApproval.then(
          (approval) => {
            pairing.approval = approval;
            emit({
              event: "approval",
              pairingId,
              accountId: approval.accountId,
              signingPublicKeyHex: Buffer.from(
                approval.signingPublicKey,
              ).toString("hex"),
            });
          },
          (error) =>
            emit({
              event: "approval-error",
              pairingId,
              error: describeError(error),
            }),
        );
      };
      if (via === "race-chain-client") {
        // The game's own client class. It keeps its session private and, in an
        // unqualified release, refuses to sign a settlement, so signing cases
        // use the SDK session below with the same options.
        const raceClient = new client.RaceChainClient({
          toriiUrl: relayOrigin,
          networkId: network.toString(),
          profileId,
        });
        const { walletUri, waitForApproval } = await raceClient.connect();
        active = {
          via,
          approval: null,
          session: null,
          close: () => raceClient.disconnect(),
          state: () => ({ ...raceClient.state }),
        };
        watch(active, waitForApproval);
        return { pairingId, walletUri, canStake: raceClient.canStake };
      }
      const preview = connect.createConnectSessionPreview({
        networkId: network,
        node: relayOrigin,
      });
      const registered = await connect.registerConnectSession(
        relayOrigin,
        preview,
        {
          node: relayOrigin,
        },
      );
      const session = connect.createConnectAppSession({
        baseUrl: relayOrigin,
        preview,
        session: registered,
        permissions: {
          methods: ["sign_transaction"],
          events: [],
          resources: [],
        },
        appMeta: { name: "SORA CARS", url: null },
        allowInsecure: true,
      });
      active = {
        via,
        approval: null,
        session,
        sid: registered.sid,
        close: () => {
          try {
            session.close("Disconnected by the acceptance harness");
          } catch {
            // Already closed.
          }
        },
        state: () => null,
      };
      watch(active, session.waitForApproval());
      return { pairingId, walletUri: registered.wallet_uri };
    },

    /** Build one request, send it, and verify whatever the wallet returns. */
    async sign({ request, timeoutMs }) {
      const { codec, races, client, relayOrigin, network, manifest, ed25519 } =
        context;
      assert.ok(
        active?.session && active.approval,
        "pair with the SDK session first",
      );
      const { approval, session } = active;
      let instruction;
      let feePayment;
      let networkId = network;
      let authority = approval.accountId;
      if (request === "ordinary") {
        instruction = context.gameCodec.buildGameInstructionV1(
          "StartGameSessionV1",
          { session_id: manifest.displayFields.session.value },
        );
        feePayment = {
          payer: "authority",
          chargeLimits: [
            {
              kind: "nexus",
              assetDefinitionId: manifest.displayFields.feeAsset.value,
              maxAmount: manifest.displayFields.maximumFee.value,
            },
          ],
        };
      } else {
        assert.ok(context.settlement, "loadSettlement first");
        const { body } = context.settlement;
        feePayment = context.settlement.feePayment;
        let outcome = body.outcome;
        if (request === "settlement-changed-outcome") {
          outcome = {
            ...outcome,
            winner_slots: outcome.winner_slots.slice(0, 1),
          };
        } else if (request === "settlement-wrong-network") {
          networkId = context.connect.NetworkId.parse(manifest.wrongNetworkId);
        } else if (request === "settlement-wrong-account") {
          authority = manifest.wrongAuthority;
        } else assert.equal(request, "settlement");
        instruction = races.settleRace(body.session_id, body.proof, outcome);
      }
      const payloadBytes = codec.buildBrowserInstructionTransactionPayload({
        networkId,
        authority,
        instructions: [instruction],
        feePayment,
        creationTimeMs: Date.now(),
        ttlMs: 120_000,
      });
      const payloadHashHex =
        codec.browserTransactionPayloadHashHex(payloadBytes);
      const requestDigest = {
        payloadBytes: payloadBytes.length,
        payloadSha256: sha256Hex(payloadBytes),
        payloadHashHex,
        networkId: networkId.toString(),
        authority,
      };
      emit({ event: "request-built", request, requestDigest });
      const signable = {
        networkId,
        authority,
        signingPublicKey: approval.signingPublicKey,
        payloadBytes,
        payloadHashHex,
      };
      // The game's own pre-send checks; a deliberately foreign request skips
      // only the signable check it is designed to fail.
      const signableCheck =
        request === "settlement-wrong-network" ||
        request === "settlement-wrong-account"
          ? "skipped for a deliberately foreign request"
          : (codec.validateBrowserInstructionTransactionSignable(signable),
            "passed");
      // `RaceChainClient.signTransaction` checks the transport against the
      // client's own pinned network, never the payload's, so a request built
      // for another network still reaches the wallet.
      await client.checkWalletTransactionTransport(
        payloadBytes.byteLength,
        fetch,
        relayOrigin,
        network,
      );
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("The wallet did not answer in time.")),
          timeoutMs,
        );
      });
      try {
        const signature = await Promise.race([
          session.signTransaction(payloadBytes),
          timeout,
        ]);
        const signatureBytes = Buffer.from(signature);
        const verification = {
          // Independent check: Ed25519 over the payload hash bytes.
          signatureOverPayloadHash: ed25519.verify(
            signatureBytes,
            Buffer.from(payloadHashHex, "hex"),
            approval.signingPublicKey,
          ),
          sdkFinalized: false,
          transactionHashHex: null,
          error: null,
        };
        try {
          // The game's own acceptance path (`RaceChainClient` finalizes the same way).
          const finalized = codec.finalizeBrowserInstructionTransaction(
            signable,
            signature,
            approval.signingPublicKey,
          );
          verification.sdkFinalized = true;
          verification.transactionHashHex = finalized.hashHex;
        } catch (error) {
          verification.error = describeError(error);
        }
        return {
          requestDigest,
          signableCheck,
          response: {
            type: "sign_result_ok",
            signatureBytes: signatureBytes.length,
          },
          verification,
        };
      } catch (error) {
        return {
          requestDigest,
          signableCheck,
          response: { type: "no_signature", error: describeError(error) },
          verification: null,
        };
      } finally {
        clearTimeout(timer);
      }
    },

    async close() {
      active?.close();
      active = null;
    },

    async shutdown() {
      active?.close();
      await context?.vite.close();
      setImmediate(() => process.exit(0));
    },
  };

  process.on("message", (message) => {
    const { id, op, ...input } = message;
    void (async () => {
      try {
        assert.ok(
          Object.hasOwn(handlers, op),
          `Unknown game client operation ${op}`,
        );
        emit({ id, ok: true, value: (await handlers[op](input)) ?? null });
      } catch (error) {
        emit({ id, ok: false, error: describeError(error) });
      }
    })();
  });
  emit({ event: "ready" });
};

/** Parent-side handle on the game client child process. */
const startGameClient = ({ nativeDir, onEvent }) => {
  const child = fork(HARNESS_FILE, ["--game-client"], {
    cwd: repoRoot,
    // The game SDK loads only its own binding, never the wallet's.
    env: Object.fromEntries([
      ...Object.entries(process.env).filter(
        ([name]) => name !== "IROHA_JS_NATIVE_DIR",
      ),
      ...(nativeDir ? [["IROHA_JS_NATIVE_DIR", nativeDir]] : []),
    ]),
    serialization: "advanced",
  });
  const pending = new Map();
  let nextId = 0;
  let ready;
  const whenReady = new Promise((resolveReady) => {
    ready = resolveReady;
  });
  child.on("message", (message) => {
    if (message.event === "ready") return ready();
    if (message.event) return onEvent(message);
    const waiter = pending.get(message.id);
    if (!waiter) return undefined;
    pending.delete(message.id);
    if (message.ok) waiter.resolve(message.value);
    else {
      waiter.reject(
        Object.assign(new Error(message.error.message), {
          details: message.error,
        }),
      );
    }
    return undefined;
  });
  child.on("exit", (code) => {
    for (const waiter of pending.values()) {
      waiter.reject(new Error(`The game client exited with code ${code}.`));
    }
    pending.clear();
  });
  return {
    call: async (op, input = {}) => {
      await whenReady;
      const id = (nextId += 1);
      return new Promise((resolveCall, reject) => {
        pending.set(id, { resolve: resolveCall, reject });
        child.send({ id, op, ...input });
      });
    },
    stop: () => child.kill(),
  };
};

// ───────────────────────────── wallet side ───────────────────────────────────

const ENDPOINT_FEATURES = Object.freeze([
  "accountRegistration",
  "assetTransfers",
  "kaigiMeetings",
  "governanceWrites",
  "stakingWrites",
  "subscriptionWrites",
  "soraCloudLeases",
  "vpnSessions",
  "irohaConnectSessions",
]);

/**
 * Renderer bootstrap: seeds the public session and supplies `window.iroha`.
 * Connect methods go to Node; identity reads are static, as in
 * scripts/e2e/ui-smoke.mjs; everything else rejects and is recorded.
 */
export const buildRendererInitScript = (config) => `(() => {
  const config = ${JSON.stringify(config)};
  const state = { pendingDeepLink: null, unavailable: [], longTasks: [], stalls: [] };
  // Responsiveness: main-thread long tasks, plus a heartbeat that notices any
  // stall (a synchronous bridge call holds the main thread like preload does).
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        state.longTasks.push({
          startEpochMs: Math.round(performance.timeOrigin + entry.startTime),
          durationMs: Math.round(entry.duration),
        });
      }
    }).observe({ type: "longtask", buffered: true });
  } catch {
    state.longTasks = null;
  }
  let heartbeat = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (now - heartbeat > 250) {
      state.stalls.push({
        endEpochMs: Math.round(performance.timeOrigin + now),
        gapMs: Math.round(now - heartbeat),
      });
    }
    heartbeat = now;
  }, 50);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("iroha-demo:")) localStorage.removeItem(key);
  }
  localStorage.setItem(config.sessionStorageKey, JSON.stringify(config.session));
  localStorage.setItem("iroha-demo:locale", "en-US");
  const reply = (text) => {
    const parsed = JSON.parse(text);
    if (!parsed.ok) throw new Error(parsed.error);
    return parsed.value;
  };
  const body = (input) => JSON.stringify({ input: input === undefined ? null : input });
  const callSync = (method, input) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/__acceptance/bridge/" + method, false);
    request.setRequestHeader("content-type", "application/json");
    request.send(body(input));
    return reply(request.responseText);
  };
  const callAsync = async (method, input) => {
    const response = await fetch("/__acceptance/bridge/" + method, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body(input),
    });
    return reply(await response.text());
  };
  const now = () => Date.now();
  const account = config.account;
  const appearance = { preference: "dark", effective: "dark" };
  const bridge = {
    getAppearance: async () => ({ ...appearance }),
    onAppearanceChanged: () => () => {},
    appearanceReady: async (applied) => ({
      ready: applied.preference === appearance.preference && applied.effective === appearance.effective,
      state: { ...appearance },
    }),
    // Mirrors of electron/preload.ts; the synchronous ones stay synchronous.
    // processIrohaConnectFrame is asynchronous: its review runs off-thread.
    setIrohaConnectContext: (input) => void callSync("setIrohaConnectContext", input),
    resetIrohaConnectBoundary: () => void callSync("resetIrohaConnectBoundary"),
    prepareIrohaConnectSession: (input) => callAsync("prepareIrohaConnectSession", input),
    approveIrohaConnectSession: (input) => callAsync("approveIrohaConnectSession", input),
    processIrohaConnectFrame: (input) => callAsync("processIrohaConnectFrame", input),
    approveIrohaConnectRequest: (input) => callAsync("approveIrohaConnectRequest", input),
    rejectIrohaConnectRequest: (input) => callSync("rejectIrohaConnectRequest", input),
    closeIrohaConnectSession: (input) => void callSync("closeIrohaConnectSession", input),
    takePendingIrohaConnectDeepLink: async () => {
      const uri = state.pendingDeepLink;
      state.pendingDeepLink = null;
      return uri;
    },
    // Harness seam: the loopback relay stands in for a write-authorized endpoint.
    inspectEndpoint: async (input) => {
      const expected = config.session.connection;
      if (input.toriiUrl !== expected.toriiUrl || input.networkId !== expected.networkId ||
          input.networkPrefix !== expected.networkPrefix || input.chainId !== expected.chainId) {
        throw new Error("Endpoint is outside the acceptance fixture.");
      }
      const identity = { chainId: expected.chainId, networkId: expected.networkId, networkPrefix: expected.networkPrefix };
      return {
        schema: "iroha.wallet.endpoint-inspection.v1",
        toriiUrl: expected.toriiUrl,
        expected: identity,
        observed: { ...identity, genesisHash: config.genesisHash },
        identityStatus: "matched",
        accessMode: "read-write",
        checkedAtMs: now(),
        evidence: [{ source: "account-capabilities-v1", identity, observedAtMs: now() }],
        diagnostic: {
          code: "endpoint_identity_matched",
          message: "Endpoint identity is injected by the SORA Cars acceptance harness.",
        },
        features: Object.fromEntries(
          config.features.map((feature) => [
            feature,
            {
              supported: feature === "irohaConnectSessions",
              source: feature === "irohaConnectSessions" ? "openapi" : "unavailable",
              requiredOperations: feature === "irohaConnectSessions" ? ["POST /v1/connect/session"] : [],
              missingOperations: [],
            },
          ]),
        ),
      };
    },
    ping: async () => ({ status: "ok" }),
    isSecureVaultAvailable: async () => true,
    listAccountSecretFlags: async ({ accountIds }) =>
      Object.fromEntries((accountIds || []).map((id) => [id, id === account.accountId])),
    deriveAccountAddress: ({ publicKeyHex, networkPrefix, signingAlgorithm }) => {
      if (publicKeyHex !== account.publicKeyHex || networkPrefix !== config.networkPrefix || signingAlgorithm !== "ed25519") {
        throw new Error("Unexpected acceptance account identity.");
      }
      return { ...account, signingAlgorithm };
    },
    normalizeAccountId: ({ accountId, networkPrefix }) => {
      if (
        accountId !== account.accountId ||
        (networkPrefix !== undefined && networkPrefix !== config.networkPrefix)
      ) {
        throw new Error("Account ID is not canonical for the acceptance network.");
      }
      return accountId;
    },
  };
  window.iroha = new Proxy(bridge, {
    get(target, name) {
      if (typeof name !== "string" || name === "then") return undefined;
      if (Object.prototype.hasOwnProperty.call(target, name)) return target[name];
      state.unavailable.push(name);
      return () =>
        Promise.reject(
          new Error(name + " is not available in the SORA Cars acceptance harness."),
        );
    },
  });
  window.__soraCarsAcceptance = {
    state,
    // The path an iroha://connect link takes after the OS hands it to the app.
    offerDeepLink(uri) {
      state.pendingDeepLink = uri;
      window.dispatchEvent(new Event(${JSON.stringify(DEEP_LINK_EVENT)}));
    },
  };
})();`;

const FEE_TERM_KEYS = new Set(["feePayer", "feeAsset", "maximumFee"]);

/**
 * The rows the normal renderer (src/utils/connectTransactionReview.ts) must
 * show for the recorded settlement: each settlement term under its SDK label;
 * the fee as the SDK reviews it, an `authority` payer, which the boundary has
 * bound to the paired (active) account, and one fee limit row
 * `<maximum> <asset> (nexus)` for the nexus charge limit the game builds.
 */
const expectedSettlementRows = (displayFields, accountId) => [
  ...Object.entries(displayFields)
    .filter(([key]) => !FEE_TERM_KEYS.has(key))
    .map(([, { label, value }]) => [label, value]),
  ["Active account", accountId],
  ["Fee payer", "authority"],
  [
    "Fee limit",
    `${displayFields.maximumFee.value} ${displayFields.feeAsset.value} (nexus)`,
  ],
];

/** What the open wallet dialog shows, as text. Runs in the page. */
const scrapeOpenDialog = () => {
  const dialog = document.querySelector("dialog.ui-dialog[open]");
  if (!dialog) return null;
  const text = (element) => element?.textContent?.trim() ?? null;
  return {
    eyebrow: text(dialog.querySelector(".ui-dialog-eyebrow")),
    title: text(dialog.querySelector("h2")),
    description: text(
      dialog.querySelector(".ui-dialog-header p:not(.ui-dialog-eyebrow)"),
    ),
    rows: [...dialog.querySelectorAll(".kv")].map((row) => ({
      label: text(row.querySelector(".kv-label")),
      value: row.querySelector(".kv-value")?.textContent ?? null,
      warning: row.classList.contains("error"),
    })),
    errors: [...dialog.querySelectorAll(".helper.error")].map(text),
    actions: [...dialog.querySelectorAll(".ui-dialog-actions button")].map(
      (button) => ({ label: text(button), disabled: button.disabled }),
    ),
    text: dialog.innerText,
  };
};

/** The header Connect panel's status line and session rows. Runs in the page. */
const scrapeConnectPanel = () => {
  const text = (element) => element?.textContent?.trim() ?? null;
  const message = document.querySelector(".header-connect-message");
  return {
    message: text(message),
    isError: message?.classList.contains("error") ?? false,
    session: [...document.querySelectorAll(".header-connect-session .kv")].map(
      (row) => ({
        label: text(row.querySelector(".kv-label")),
        value: text(row.querySelector(".kv-value")),
      }),
    ),
  };
};

const startWallet = async ({
  sdkRoot,
  relayOrigin,
  networkId,
  headed,
  outputDirectory,
  registerCleanup,
  cacheDir,
  record,
}) => {
  const { createServer } = await import("vite");
  const { default: vue } = await import("@vitejs/plugin-vue");
  const { chromium } = await import("playwright");
  const { ed25519 } = await import("@noble/curves/ed25519");
  const widgetRoot = resolveCurrentIrohaConnectWidgetRoot({
    projectRoot: repoRoot,
  });
  const sharedAliases = [
    { find: /^@\//u, replacement: `${rendererRoot}/` },
    {
      find: /^@noble\/hashes\/webcrypto\.js$/u,
      replacement: join(
        repoRoot,
        "node_modules/@scure/bip39/node_modules/@noble/hashes/webcrypto.js",
      ),
    },
    ...buildIrohaSdkAliases(sdkRoot),
    // The shared SORA Nexus sakura layer, from the sibling checkout as the
    // production renderer build resolves it.
    ...buildIrohaConnectWidgetAliases(widgetRoot),
  ];
  const dedupe = ["@noble/curves", "@noble/hashes"];

  // Production modules in Node, resolved against the current sibling SDK.
  const node = await createServer({
    root: repoRoot,
    configFile: false,
    logLevel: "error",
    appType: "custom",
    resolve: { alias: sharedAliases, dedupe },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const boundaryModule = await node.ssrLoadModule(
    "/electron/irohaConnectBoundary.ts",
  );
  const reviewClient = await node.ssrLoadModule(
    "/electron/connectTransactionReviewClient.ts",
  );
  const reviewRunner = await node.ssrLoadModule(
    "/electron/connectTransactionReviewRunner.ts",
  );
  const reviewUi = await node.ssrLoadModule(
    "/src/utils/connectTransactionReview.ts",
  );
  const wire = await node.ssrLoadModule("/src/utils/soraswapConnectWire.ts");
  const { AccountAddress } = await import(
    pathToFileURL(join(sdkRoot, "dist/address.js")).href
  );

  const { SESSION_STORAGE_KEY, SESSION_STORAGE_SCHEMA } =
    await node.ssrLoadModule("/src/stores/session.ts");

  // Disposable identity: generated here, never written anywhere.
  const privateKey = ed25519.utils.randomPrivateKey();
  const publicKeyHex = Buffer.from(ed25519.getPublicKey(privateKey))
    .toString("hex")
    .toUpperCase();
  const networkPrefix = 753;
  const accountId = AccountAddress.fromAccount({
    publicKey: Buffer.from(publicKeyHex, "hex"),
    algorithm: "ed25519",
  }).toI105(networkPrefix);
  const walletContext = {
    toriiUrl: relayOrigin,
    chainId: HARNESS_CHAIN_ID,
    networkPrefix,
    networkId,
    accountId,
  };

  const decisions = { session: true, request: true };
  const reviewWorkers = new reviewRunner.ConnectTransactionReviewRunner({
    createWorker: () =>
      createHarnessConnectReviewWorker({
        repoRoot,
        sdkRoot,
        heapMb: reviewRunner.CONNECT_TRANSACTION_REVIEW_WORKER_HEAP_MB,
      }),
    timeoutMs: STEP_TIMEOUT_MS,
    // Keep one worker for the whole run: this worker starts a Vite SSR server
    // and transforms the SDK, unlike the packaged worker's prebuilt bundle.
    idleMs: 24 * 60 * 60 * 1000,
  });
  const boundary = new boundaryModule.IrohaConnectBoundary({
    // Harness seam for preload's release-origin write gate.
    assertContext: async (input) => {
      assert.deepEqual(
        input,
        walletContext,
        "wallet context is not the injected fixture context",
      );
      return { ...input };
    },
    accountPublicKey: async () => publicKeyHex.toLowerCase(),
    // Stands in for the main-process native dialog: record exactly what it
    // would receive, then answer from the case plan.
    authorize: async (confirmation) => {
      const approved =
        confirmation.kind === "session" ? decisions.session : decisions.request;
      record({
        event: "native-confirmation",
        acceptedByMainProcessGuard:
          boundaryModule.isIrohaConnectConfirmation(confirmation),
        confirmation,
        transactionReviewLines:
          confirmation.kind === "sign_request_tx"
            ? reviewUi.formatConnectTransactionReviewLines(confirmation.review)
            : null,
        approved,
      });
      return approved;
    },
    // Same wiring as electron/preload.ts and the main process: the preload
    // client sends the bytes to the runner, which reviews them in a worker
    // thread and records that thread's CPU time.
    reviewTransaction: reviewClient.createOffThreadConnectTransactionReviewer(
      async (_channel, input) => {
        const started = performance.now();
        let response = null;
        const outcome = await reviewRunner.reviewConnectTransactionForIpc(
          reviewWorkers,
          input,
          (value) => (response = value),
        );
        record({
          event: "inspection",
          payloadBytes: input.payloadBytes.length,
          ok: outcome.ok,
          wallMs: response?.timing.wallMs ?? null,
          threadCpuMs: response?.timing.threadCpuMs ?? null,
          roundTripMs: roundMs(performance.now() - started),
          ...(outcome.ok ? {} : { error: outcome.error }),
        });
        return outcome;
      },
    ),
    sign: async (_context, message) => {
      const signature = Buffer.from(ed25519.sign(message, privateKey));
      return {
        algorithmCode: 0,
        algorithmLabel: "Ed25519",
        signatureHex: signature.toString("hex"),
        signatureBase64: signature.toString("base64"),
      };
    },
  });

  // electron/preload.ts, Connect methods only: the same boundary calls.
  const bridge = {
    setIrohaConnectContext: (input) => boundary.setContext(input),
    resetIrohaConnectBoundary: () => boundary.reset(),
    prepareIrohaConnectSession: (input) => boundary.prepareSession(input),
    approveIrohaConnectSession: (input) => boundary.approveSession(input),
    processIrohaConnectFrame: (input) => boundary.processFrame(input),
    approveIrohaConnectRequest: (input) => boundary.approveRequest(input),
    rejectIrohaConnectRequest: (input) => boundary.rejectRequest(input),
    closeIrohaConnectSession: ({ sessionToken }) =>
      boundary.closeSession(sessionToken),
  };
  /** Keep frames and tokens out of the log; record sizes, digests and reviews. */
  const summarize = (method, input, value) => {
    const summary = {};
    if (typeof input?.frameBase64 === "string") {
      const frame = Buffer.from(input.frameBase64, "base64");
      summary.frame = { bytes: frame.length, sha256: sha256Hex(frame) };
    }
    if (method === "processIrohaConnectFrame" && value) {
      summary.result = {
        kind: value.kind,
        ...(value.error === undefined ? {} : { error: value.error }),
        ...(value.reason === undefined ? {} : { reason: value.reason }),
        ...(value.kind === "request"
          ? {
              requestType: value.requestType,
              byteLength: value.byteLength,
              review: value.review,
            }
          : {}),
      };
    }
    if (method === "approveIrohaConnectRequest" && value) {
      summary.result = { signed: value.signed };
    }
    if (typeof value?.frameBase64 === "string") {
      const frame = Buffer.from(value.frameBase64, "base64");
      summary.responseFrame = { bytes: frame.length, sha256: sha256Hex(frame) };
    }
    return summary;
  };
  const serveBridge = (request, response) => {
    const method = new URL(request.url, "http://127.0.0.1").pathname.slice(1);
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size <= RELAY_MAX_FRAME_BYTES * 2) chunks.push(chunk);
    });
    request.on("end", () => {
      void (async () => {
        let reply;
        let input = null;
        try {
          assert.ok(
            Object.hasOwn(bridge, method),
            `Unknown bridge method ${method}`,
          );
          assert.ok(
            size <= RELAY_MAX_FRAME_BYTES * 2,
            "bridge request is too large",
          );
          input = JSON.parse(Buffer.concat(chunks).toString("utf8")).input;
          const started = performance.now();
          const value = await bridge[method](input ?? undefined);
          record({
            event: "bridge",
            method,
            ok: true,
            durationMs: roundMs(performance.now() - started),
            ...summarize(method, input, value),
          });
          reply = { ok: true, value: value === undefined ? null : value };
        } catch (error) {
          record({
            event: "bridge",
            method,
            ok: false,
            error: describeError(error),
            ...summarize(method, input, null),
          });
          reply = { ok: false, error: String(error?.message ?? error) };
        }
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify(reply));
      })();
    });
  };

  // The normal renderer, served as scripts/e2e/ui-smoke.mjs serves it, with the
  // production renderer aliases.
  const renderer = await createServer({
    root: rendererRoot,
    configFile: false,
    publicDir: false,
    cacheDir,
    plugins: [
      vue(),
      {
        name: "sora-cars-acceptance-bridge",
        configureServer(server) {
          server.middlewares.use("/__acceptance/bridge", serveBridge);
        },
      },
    ],
    resolve: {
      alias: [
        ...sharedAliases,
        {
          find: /^buffer$/u,
          replacement: join(repoRoot, "node_modules/buffer/index.js"),
        },
      ],
      dedupe,
    },
    server: {
      host: "127.0.0.1",
      port: 0,
      strictPort: false,
      hmr: false,
      watch: { ignored: ["**/*"] },
      fs: { allow: [repoRoot, sdkRoot, widgetRoot] },
    },
    logLevel: "warn",
    clearScreen: false,
  });
  let browser;
  registerCleanup(async () => {
    privateKey.fill(0);
    reviewWorkers.dispose();
    await Promise.all([browser?.close(), renderer.close(), node.close()]);
  });
  await renderer.listen();
  const baseUrl = `http://127.0.0.1:${renderer.httpServer.address().port}/`;

  browser = await chromium.launch({
    headless: !headed,
    ...(process.env.SORA_CARS_BROWSER_EXECUTABLE
      ? { executablePath: process.env.SORA_CARS_BROWSER_EXECUTABLE }
      : {}),
    ...(process.env.SORA_CARS_BROWSER_CHANNEL
      ? { channel: process.env.SORA_CARS_BROWSER_CHANNEL }
      : {}),
  });
  const browserContext = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: "en-US",
    reducedMotion: "reduce",
  });
  await browserContext.addInitScript({
    content: buildRendererInitScript({
      networkId,
      // The NetworkId literal is `hash:<genesis hash, upper hex>#<CRC>`.
      genesisHash: networkId.slice(5, 69).toLowerCase(),
      networkPrefix,
      features: ENDPOINT_FEATURES,
      account: { accountId, publicKeyHex },
      sessionStorageKey: SESSION_STORAGE_KEY,
      session: {
        schema: SESSION_STORAGE_SCHEMA,
        connection: {
          toriiUrl: relayOrigin,
          chainId: HARNESS_CHAIN_ID,
          networkId,
          assetDefinitionId: "",
          networkPrefix,
        },
        authority: {
          accountId: "",
          signingAlgorithm: "ed25519",
          hasStoredSecret: false,
        },
        accounts: [
          {
            displayName: "SORA Cars acceptance",
            domain: "default",
            accountId,
            publicKeyHex,
            signingAlgorithm: "ed25519",
            hasStoredSecret: true,
            localOnly: false,
          },
        ],
        activeAccountId: accountId,
      },
    }),
  });
  const page = await browserContext.newPage();
  // A cold Vite transform of the renderer can exceed Playwright's 30-second
  // defaults on a loaded host; every wait uses the harness step bound instead.
  page.setDefaultTimeout(STEP_TIMEOUT_MS);
  page.setDefaultNavigationTimeout(STEP_TIMEOUT_MS);
  const consoleErrors = [];
  const consoleWarnings = [];
  page.on("pageerror", (error) =>
    consoleErrors.push(error.stack ?? String(error)),
  );
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
    if (message.type() === "warning") consoleWarnings.push(message.text());
  });
  const failedRequests = [];
  page.on("requestfailed", (request) => {
    failedRequests.push({
      url: request.url(),
      error: request.failure()?.errorText,
    });
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      failedRequests.push({ url: response.url(), status: response.status() });
    }
  });
  const startupTimeout = Math.min(STEP_TIMEOUT_MS, 120_000);
  try {
    await page.goto(`${baseUrl}#/settings`, {
      waitUntil: "domcontentloaded",
      timeout: startupTimeout,
    });
    await page
      .getByTestId("settings-network-status")
      .waitFor({ state: "visible", timeout: startupTimeout });
    await page.getByTestId("header-irohaconnect-button").waitFor({
      state: "visible",
      timeout: startupTimeout,
    });
  } finally {
    const snapshot = await page.evaluate(() => ({
      url: location.href,
      title: document.title,
      readyState: document.readyState,
      mounted:
        document.querySelector("#app")?.hasAttribute("data-v-app") ?? false,
      shellVisible: !!document.querySelector(".app-shell")?.getClientRects()
        .length,
      connectButtonVisible: !!document
        .querySelector("[data-testid='header-irohaconnect-button']")
        ?.getClientRects().length,
      bodyText: document.body?.innerText ?? "",
      unavailableBridgeCalls: [
        ...new Set(window.__soraCarsAcceptance?.state.unavailable),
      ],
    }));
    await writeFile(
      join(outputDirectory, "startup.json"),
      JSON.stringify(
        {
          ...snapshot,
          chromium: browser.version(),
          consoleErrors,
          consoleWarnings,
          failedRequests,
        },
        null,
        2,
      ) + "\n",
    );
    await page.screenshot({
      path: join(outputDirectory, "startup.png"),
      timeout: startupTimeout,
    });
  }

  assert.deepEqual(
    consoleErrors,
    [],
    "Renderer error during startup; see startup.json",
  );

  return {
    accountId,
    walletContext,
    decisions,
    wire,
    page,
    consoleErrors,
    chromiumVersion: browser.version(),
    /** The ceiling the wallet itself exports; never hard-coded here. */
    executionRequestFrameCeiling:
      wire.IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES,
    /** A structurally valid app-to-wallet ciphertext frame of exact size. */
    ciphertextFrameOfSize: (sid, totalBytes) => {
      const frame = wire.encodeCiphertextConnectFrame({
        sid,
        direction: "app_to_wallet",
        seq: 2,
        aead: new Uint8Array(totalBytes - 372),
      });
      assert.equal(frame.length, totalBytes);
      return frame;
    },
    openDialog: () => page.evaluate(scrapeOpenDialog),
    connectPanel: () => page.evaluate(scrapeConnectPanel),
    unavailableBridgeCalls: () =>
      page.evaluate(() => [
        ...new Set(window.__soraCarsAcceptance.state.unavailable),
      ]),
    /** Main-thread long tasks and heartbeat stalls since `sinceEpochMs`. */
    rendererStalls: (sinceEpochMs) =>
      page.evaluate((since) => {
        const { longTasks, stalls } = window.__soraCarsAcceptance.state;
        return {
          longTaskObserver: longTasks !== null,
          longTasks: (longTasks ?? []).filter(
            (task) => task.startEpochMs + task.durationMs >= since,
          ),
          stalls: stalls.filter((stall) => stall.endEpochMs >= since),
        };
      }, sinceEpochMs),
    offerDeepLink: (uri) =>
      page.evaluate(
        (link) => window.__soraCarsAcceptance.offerDeepLink(link),
        uri,
      ),
    /** Click the dialog's primary action (approve) or its secondary one (reject). */
    clickDialog: (action) =>
      page
        .locator(
          `dialog.ui-dialog[open] .ui-dialog-actions button${
            action === "approve" ? ":not(.secondary)" : ".secondary"
          }`,
        )
        .click(),
  };
};

// ───────────────────────────── orchestration ─────────────────────────────────

const waitFor = async (probe, label, timeoutMs = STEP_TIMEOUT_MS) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await probe();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out: ${label}`);
    await delay(200);
  }
};

const main = async () => {
  // Wallet side: the wallet's own verified native pair (dist/native, built at
  // the sibling SDK's exact commit and checked by postinstall), as
  // vitest.config.ts selects it; the sibling checkout keeps no native
  // artifacts. The SDK loader verifies the pair again before use. The game
  // client child never inherits this directory (see startGameClient).
  process.env.IROHA_JS_NATIVE_DIR ??= join(repoRoot, "dist/native");
  const options = parseAcceptanceArguments(process.argv.slice(2));
  const gameRoot = process.env.SORA_CARS_GAME_ROOT;
  assert.ok(
    gameRoot && existsSync(join(gameRoot, "src/chain/client.ts")),
    "Set SORA_CARS_GAME_ROOT to a SORA Cars checkout (signed revision 04e0ff72).",
  );
  const nativeDir = process.env.SORA_CARS_GAME_NATIVE_DIR ?? null;
  const manifest = JSON.parse(
    readFileSync(join(FIXTURE_DIRECTORY, "capture.json"), "utf8"),
  );
  const sdkRoot = resolveCurrentIrohaSdkRoot({
    projectRoot: repoRoot,
    log: () => {},
  });
  const runId = new Date().toISOString().replace(/[:.]/gu, "-");
  const outputDirectory = join(repoRoot, "output/e2e/sora-cars-connect", runId);
  await mkdir(outputDirectory, { recursive: true });

  const timeline = [];
  const record = (entry) => timeline.push({ atMs: Date.now(), ...entry });
  /** What the wallet boundary and bridge did from timeline index `from` on. */
  const walletEvents = (from) =>
    timeline
      .slice(from)
      .filter((item) => item.source === "wallet")
      .map((item) => {
        const event = { ...item };
        delete event.atMs;
        delete event.source;
        return event;
      });
  const gameEvents = [];
  const gameSdkRoot = realpathSync(
    join(gameRoot, "node_modules/@iroha/iroha-js"),
  );
  const report = {
    schema: "iroha.wallet.sora-cars-connect-acceptance.v1",
    runId,
    startedAt: new Date().toISOString(),
    scope:
      "Local loopback acceptance on the fixture network. No release endpoint, funded account or ledger submission is involved.",
    wallet: {
      ...describeCheckout(repoRoot),
      version: JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"))
        .version,
      sourceSha256: digestFiles(repoRoot, WALLET_SOURCE_FILES),
      sdk: {
        root: sdkRoot,
        ...describeCheckout(resolve(sdkRoot, "../.."), ["javascript/iroha_js"]),
      },
    },
    game: {
      ...describeCheckout(gameRoot),
      sdk: {
        root: gameSdkRoot,
        ...describeCheckout(resolve(gameSdkRoot, "../.."), [
          "javascript/iroha_js",
        ]),
      },
      nativeBinding: nativeDir
        ? {
            directory: nativeDir,
            sha256: sha256Hex(
              readFileSync(join(nativeDir, "iroha_js_host.node")),
            ),
          }
        : null,
    },
    fixture: {
      manifestSha256: sha256Hex(
        readFileSync(join(FIXTURE_DIRECTORY, "capture.json")),
      ),
      networkId: manifest.networkId,
      unsignedPayloadSha256: manifest.unsignedPayload.decoded.sha256,
    },
    environment: { node: process.version, platform: process.platform },
    cases: [],
  };

  const relay = await startLoopbackRelay({
    networkId: manifest.networkId,
    profileId: manifest.displayFields.profile.value,
    log: (entry) => record({ source: "relay", ...entry }),
  });
  const game = startGameClient({
    nativeDir,
    onEvent: (event) => {
      gameEvents.push(event);
      record({ source: "game", ...event });
    },
  });
  let wallet = null;
  let cleanupWallet;
  try {
    report.game.client = await game.call("init", {
      gameRoot,
      relayOrigin: relay.origin,
      networkId: manifest.networkId,
      fixtureDirectory: FIXTURE_DIRECTORY,
      cacheDir: join(outputDirectory, "game-vite-cache"),
    });
    wallet = await startWallet({
      sdkRoot,
      relayOrigin: relay.origin,
      networkId: manifest.networkId,
      headed: options.headed,
      outputDirectory,
      registerCleanup: (close) => {
        cleanupWallet = close;
      },
      // Kept across runs; never the wallet's own development cache.
      cacheDir: join(repoRoot, "output/e2e/sora-cars-connect/.vite-renderer"),
      record: (entry) => record({ source: "wallet", ...entry }),
    });
    report.wallet.account = wallet.accountId;
    report.wallet.context = wallet.walletContext;
    report.environment.chromium = wallet.chromiumVersion;
    if (
      options.cases.some((name) =>
        ACCEPTANCE_CASES[name].request?.startsWith("settlement"),
      )
    ) {
      report.game.settlement = await game.call("loadSettlement");
      assert.equal(
        report.game.settlement.fixtureRebuildIdentical,
        true,
        "the game SDK did not rebuild the fixture payload byte for byte",
      );
    }

    for (const name of options.cases) {
      const plan = ACCEPTANCE_CASES[name];
      const from = timeline.length;
      const caseStartedAtMs = Date.now();
      const entry = {
        name,
        summary: plan.summary,
        pending: plan.pending ?? null,
        displayed: { connection: null, request: null },
        reviewProgressShown: false,
        decision: null,
        boundary: null,
        game: null,
        error: null,
      };
      report.cases.push(entry);
      try {
        // Pairing through the renderer's normal connection dialog.
        wallet.decisions.session = true;
        wallet.decisions.request = plan.decision === "approve";
        const pairing = await game.call("pair", { via: plan.pairVia });
        entry.pairing = {
          via: plan.pairVia,
          sid: new URL(pairing.walletUri).searchParams.get("sid"),
        };
        await wallet.offerDeepLink(pairing.walletUri);
        entry.displayed.connection = await waitFor(async () => {
          const dialog = await wallet.openDialog();
          return dialog?.title === "Approve connection?" ? dialog : null;
        }, `${name}: connection dialog`);
        await wallet.clickDialog("approve");
        const approval = await waitFor(
          () =>
            gameEvents.find(
              (event) =>
                event.pairingId === pairing.pairingId &&
                (event.event === "approval" ||
                  event.event === "approval-error"),
            ),
          `${name}: game approval`,
        );
        entry.pairing.approval = approval;
        assert.equal(
          approval.event,
          "approval",
          "the game did not accept the wallet approval",
        );
        assert.equal(approval.accountId, wallet.accountId, "paired account");
        entry.pairing.panel = await wallet.connectPanel();

        if (plan.request === "oversize") {
          // One ciphertext frame for this session one byte above the wallet's
          // execution-request ceiling. The renderer must refuse it before any
          // bridge call, and close the relay socket.
          const ceiling = wallet.executionRequestFrameCeiling;
          const frame = wallet.ciphertextFrameOfSize(
            entry.pairing.sid,
            ceiling + 1,
          );
          const bridgeCallsBefore = walletEvents(from).filter(
            (event) =>
              event.event === "bridge" &&
              event.method === "processIrohaConnectFrame",
          ).length;
          relay.injectTowardWallet(entry.pairing.sid, frame);
          entry.panel = await waitFor(async () => {
            const panel = await wallet.connectPanel();
            return panel?.isError ? panel : null;
          }, `${name}: renderer refusal`);
          const bridgeCallsAfter = walletEvents(from).filter(
            (event) =>
              event.event === "bridge" &&
              event.method === "processIrohaConnectFrame",
          ).length;
          assert.equal(
            bridgeCallsAfter,
            bridgeCallsBefore,
            "the oversize frame reached preload",
          );
          assert.match(entry.panel.message, /relay frames must contain/u);
          entry.decision = "no consent requested";
          entry.outcome = "refused-at-admission";
          entry.oversize = { frameBytes: frame.length, ceiling };
          entry.boundary = walletEvents(from);
          entry.relayFrames = relay.session(entry.pairing.sid)?.frames ?? [];
          continue;
        }
        if (plan.request) {
          const signing = game.call("sign", {
            request: plan.request,
            timeoutMs: STEP_TIMEOUT_MS,
          });
          let settled = null;
          void signing.then(
            (value) => (settled = { value }),
            (error) => (settled = { error }),
          );
          // Either the review dialog opens, or the wallet answers or refuses
          // without consent and the game hears about it. While the review
          // runs, the renderer shows its progress dialog instead.
          const dialog = await waitFor(async () => {
            const open = await wallet.openDialog();
            if (open?.title === REVIEW_PROGRESS_TITLE) {
              entry.reviewProgressShown = true;
              return null;
            }
            if (open && open.title !== "Approve connection?") return open;
            return settled ? { settledWithoutDialog: true } : null;
          }, `${name}: signing review or refusal`);
          if (dialog.settledWithoutDialog) {
            entry.decision = "no consent requested";
          } else {
            entry.displayed.request = dialog;
            if (plan.request === "settlement") {
              // The normal renderer shows each settlement term on its own row
              // and the fee as the SDK reviews it; the fee payer is the
              // paired account.
              const rows = new Map(
                dialog.rows.map((row) => [row.label, row.value?.trim()]),
              );
              const expectedRows = expectedSettlementRows(
                manifest.displayFields,
                wallet.accountId,
              );
              for (const [label, expected] of expectedRows) {
                assert.equal(rows.get(label), expected, `displayed ${label}`);
              }
              entry.displayedTerms = Object.fromEntries(
                expectedRows.map(([label]) => [label, rows.get(label) ?? null]),
              );
            }
            entry.decision = plan.decision;
            await wallet.clickDialog(plan.decision);
          }
          await waitFor(() => settled, `${name}: game result`);
          if (settled.error) throw settled.error;
          entry.game = settled.value;
          entry.outcome =
            entry.game.response.type === "sign_result_ok"
              ? "signed"
              : entry.decision === "reject"
                ? "rejected-by-user"
                : "refused-before-consent";
          if (plan.expect) {
            assert.equal(entry.outcome, plan.expect, `${name}: outcome`);
          }
          if (plan.refusal) {
            assert.equal(
              entry.game.response.error?.code,
              "INVALID_TRANSACTION",
              `${name}: refusal code`,
            );
            assert.match(
              entry.game.response.error.message,
              plan.refusal,
              `${name}: refusal reason`,
            );
          }
          // Invariants that hold for every case: a signature exists only after
          // an approval in the renderer, and the game must be able to verify it.
          if (entry.game.response.type === "sign_result_ok") {
            assert.equal(
              entry.decision,
              "approve",
              "the wallet returned a signature without an approval in the renderer",
            );
            assert.ok(
              entry.game.verification.signatureOverPayloadHash &&
                entry.game.verification.sdkFinalized,
              "the game could not verify the wallet's signature over the payload hash",
            );
          }
        }
        entry.boundary = walletEvents(from);
        entry.relayFrames = relay.session(entry.pairing.sid)?.frames ?? [];
        entry.panel = await wallet.connectPanel();
      } catch (error) {
        entry.error = describeError(error);
        entry.boundary ??= walletEvents(from);
        entry.panel = await wallet.connectPanel().catch(() => null);
        entry.openDialog = await wallet.openDialog().catch(() => null);
      } finally {
        entry.responsiveness = summarizeResponsiveness(
          walletEvents(from),
          await wallet.rendererStalls(caseStartedAtMs).catch(() => null),
        );
        await game.call("close").catch(() => {});
        // Leave no dialog behind for the next case.
        if (await wallet.openDialog().catch(() => null)) {
          await wallet.clickDialog("reject").catch(() => {});
        }
        await delay(500);
      }
    }
    report.wallet.unavailableBridgeCalls =
      await wallet.unavailableBridgeCalls();
    report.wallet.consoleErrors = wallet.consoleErrors;
  } finally {
    report.finishedAt = new Date().toISOString();
    report.timeline = timeline;
    await game.call("shutdown").catch(() => {});
    game.stop();
    await cleanupWallet?.().catch(() => {});
    await relay.close().catch(() => {});
    await writeFile(
      join(outputDirectory, "report.json"),
      `${JSON.stringify(report, null, 2)}\n`,
    );
  }
  const failed = report.cases.filter((entry) => entry.error && !entry.pending);
  console.log(
    JSON.stringify(
      {
        report: join(outputDirectory, "report.json"),
        cases: report.cases.map((entry) => ({
          name: entry.name,
          pending: entry.pending,
          decision: entry.decision,
          gameResponse: entry.game?.response ?? null,
          verification: entry.game?.verification ?? null,
          error: entry.error?.message ?? null,
        })),
        passed: failed.length === 0,
      },
      null,
      2,
    ),
  );
  if (failed.length > 0) process.exitCode = 1;
};

if (process.argv[1] && resolve(process.argv[1]) === HARNESS_FILE) {
  if (process.argv[2] === "--game-client") await runGameClient();
  else {
    try {
      await main();
    } catch (error) {
      console.error(error instanceof Error ? error.stack : String(error));
      process.exitCode = 1;
    }
  }
}
