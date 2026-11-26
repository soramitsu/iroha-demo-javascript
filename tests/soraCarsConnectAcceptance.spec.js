// @vitest-environment node

/**
 * Unit tests for the pieces of scripts/e2e/sora-cars-connect-acceptance.mjs that
 * run without the game checkout or a browser: the case plan, provenance
 * helpers, the renderer bootstrap and the loopback relay.
 */
import { createHash } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";

import {
  ACCEPTANCE_CASES,
  buildRendererInitScript,
  describeCheckout,
  digestFiles,
  measureSynchronous,
  parseAcceptanceArguments,
  sessionIdFieldBytes,
  startLoopbackRelay,
  summarizeResponsiveness,
  WALLET_SOURCE_FILES,
} from "../scripts/e2e/sora-cars-connect-acceptance.mjs";

const TIMEOUT_MS = 120_000;
const NETWORK_ID =
  "hash:97104D6D499469597764A276572BAE26750622EAC20556942A93F6842122B595#D2D3";
const PROFILE_ID =
  "hash:D0061F99990BEA3327C8AA7A107470377A7C1AA300639D0108FFA2DD1DA23B87#A48A";
const OPEN_FRAME = readFileSync(
  resolve(
    "tests/fixtures/sora-cars-settlement-20261120/torii-relayed-game-connect-open.nrt",
  ),
);
const sha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");

describe("SORA Cars acceptance case plan", { timeout: TIMEOUT_MS }, () => {
  it("runs every case by default, each with the outcome it must reach", () => {
    const options = parseAcceptanceArguments([]);
    expect(options).toMatchObject({ includePending: false, headed: false });
    expect(options.cases).toEqual([
      "pairing",
      "ordinary",
      "settlement-approved",
      "settlement-rejected",
      "settlement-changed-outcome",
      "settlement-wrong-network",
      "settlement-wrong-account",
      "oversize",
    ]);
    for (const name of options.cases) {
      expect(ACCEPTANCE_CASES[name].pending).toBeUndefined();
    }
    expect(
      Object.fromEntries(
        Object.entries(ACCEPTANCE_CASES)
          .filter(([, plan]) => plan.expect)
          .map(([name, plan]) => [name, plan.expect]),
      ),
    ).toEqual({
      "settlement-approved": "signed",
      "settlement-rejected": "rejected-by-user",
      "settlement-changed-outcome": "refused-before-consent",
      "settlement-wrong-network": "refused-before-consent",
      "settlement-wrong-account": "refused-before-consent",
      oversize: "refused-at-admission",
    });
    expect(
      parseAcceptanceArguments(["--cases", "oversize, pairing", "--headed"]),
    ).toMatchObject({ cases: ["oversize", "pairing"], headed: true });
  });

  it("names the wallet reason each refusal before consent must carry", () => {
    const refusals = Object.entries(ACCEPTANCE_CASES).filter(
      ([, plan]) => plan.refusal,
    );
    expect(refusals.map(([name]) => name)).toEqual([
      "settlement-changed-outcome",
      "settlement-wrong-network",
      "settlement-wrong-account",
    ]);
    for (const [, plan] of refusals) {
      expect(plan.expect).toBe("refused-before-consent");
    }
    const reason = (name) => ACCEPTANCE_CASES[name].refusal;
    // The wording electron/connectTransactionReview.ts uses for each check.
    expect(
      "The wallet refused this transaction: The transaction NetworkId is not this session's hash:…: transaction payload NetworkId does not match",
    ).toMatch(reason("settlement-wrong-network"));
    expect(
      "The wallet refused this transaction: The transaction authority is not the paired account: transaction payload authority does not match the requested signer",
    ).toMatch(reason("settlement-wrong-account"));
    expect(
      "The wallet refused this transaction: The transaction payload is not a reviewable game settlement: invalid settlement: settlement outcome differs from its statement commitment",
    ).toMatch(reason("settlement-changed-outcome"));
    // A refusal for another reason does not satisfy the network case.
    expect(
      "The wallet refused this transaction: The transaction authority is not the paired account: …",
    ).not.toMatch(reason("settlement-wrong-network"));
  });

  it("rejects unknown cases and arguments", () => {
    expect(() => parseAcceptanceArguments(["--cases", "settlement"])).toThrow(
      /Unknown acceptance case settlement/u,
    );
    expect(() => parseAcceptanceArguments(["--cases"])).toThrow(
      /comma-separated list/u,
    );
    expect(() => parseAcceptanceArguments(["--fast"])).toThrow(
      /Unknown argument --fast/u,
    );
  });
});

describe("SORA Cars acceptance provenance", { timeout: TIMEOUT_MS }, () => {
  const directories = [];
  afterEach(() => {
    for (const directory of directories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("describes a checkout without changing it", () => {
    const wallet = describeCheckout(resolve("."));
    expect(wallet.commit).toMatch(/^[0-9a-f]{40}$/u);
    expect(typeof wallet.dirty).toBe("boolean");
    expect(wallet.dirty).toBe(wallet.dirtyPaths.length > 0);

    const outside = mkdtempSync(join(tmpdir(), "sora-cars-acceptance-"));
    directories.push(outside);
    expect(describeCheckout(outside)).toEqual({
      directory: outside,
      commit: null,
      dirty: null,
      dirtyPaths: [],
    });
  });

  it("digests the exact sources it names", () => {
    const directory = mkdtempSync(join(tmpdir(), "sora-cars-acceptance-"));
    directories.push(directory);
    writeFileSync(join(directory, "a.txt"), "review");
    expect(digestFiles(directory, ["a.txt"])).toEqual({
      "a.txt": sha256Hex(Buffer.from("review")),
    });
    expect(() => digestFiles(directory, ["missing.txt"])).toThrow();
    // Every wallet source the report pins exists in this checkout.
    const digests = digestFiles(resolve("."), WALLET_SOURCE_FILES);
    expect(Object.keys(digests)).toEqual([...WALLET_SOURCE_FILES]);
    expect(WALLET_SOURCE_FILES).toContain("electron/irohaConnectBoundary.ts");
    expect(WALLET_SOURCE_FILES).toContain(
      "src/components/HeaderIrohaConnectButton.vue",
    );
  });
});

describe("SORA Cars acceptance responsiveness", () => {
  it("measures a synchronous call and returns its value", () => {
    const reports = [];
    const value = measureSynchronous(
      () => {
        let total = 0;
        for (let index = 0; index < 1e5; index += 1) total += index;
        return total;
      },
      (timing) => reports.push(timing),
    );
    expect(value).toBe(4_999_950_000);
    expect(reports).toHaveLength(1);
    expect(reports[0].ok).toBe(true);
    expect(reports[0].wallMs).toBeGreaterThanOrEqual(0);
    expect(reports[0].processCpuMs).toBeGreaterThanOrEqual(0);
  });

  it("reports a failed call and rethrows its error", () => {
    const reports = [];
    expect(() =>
      measureSynchronous(
        () => {
          throw new TypeError("not a reviewable game settlement");
        },
        (timing) => reports.push(timing),
      ),
    ).toThrow(/not a reviewable game settlement/u);
    expect(reports).toEqual([
      expect.objectContaining({ ok: false, wallMs: expect.any(Number) }),
    ]);
  });

  it("summarizes inspections, the slowest bridge calls and renderer stalls", () => {
    const events = [
      {
        event: "bridge",
        method: "setIrohaConnectContext",
        ok: true,
        durationMs: 1,
      },
      {
        event: "inspection",
        payloadBytes: 2_719_809,
        ok: true,
        wallMs: 9800.4,
        processCpuMs: 10123.1,
        extra: "dropped",
      },
      {
        event: "bridge",
        method: "processIrohaConnectFrame",
        ok: true,
        durationMs: 10012.5,
      },
      { event: "native-confirmation", approved: true },
      {
        event: "inspection",
        payloadBytes: 2_719_809,
        ok: true,
        wallMs: 9700,
        processCpuMs: 9901,
      },
      {
        event: "bridge",
        method: "approveIrohaConnectRequest",
        ok: true,
        durationMs: 9950,
      },
      {
        event: "bridge",
        method: "rejectIrohaConnectRequest",
        ok: true,
        durationMs: 2,
      },
      { event: "bridge", method: "closeIrohaConnectSession", ok: true },
    ];
    const summary = summarizeResponsiveness(events, {
      longTaskObserver: true,
      longTasks: [
        { startEpochMs: 1, durationMs: 10050 },
        { startEpochMs: 2, durationMs: 80 },
      ],
      stalls: [{ endEpochMs: 3, gapMs: 10040 }],
    });
    expect(summary.inspections).toEqual([
      {
        payloadBytes: 2_719_809,
        ok: true,
        wallMs: 9800.4,
        processCpuMs: 10123.1,
      },
      { payloadBytes: 2_719_809, ok: true, wallMs: 9700, processCpuMs: 9901 },
    ]);
    expect(summary.slowestBridgeCalls).toEqual([
      { method: "processIrohaConnectFrame", durationMs: 10012.5 },
      { method: "approveIrohaConnectRequest", durationMs: 9950 },
      { method: "rejectIrohaConnectRequest", durationMs: 2 },
    ]);
    expect(summary.renderer).toEqual({
      longTaskObserver: true,
      longestTaskMs: 10050,
      longestHeartbeatGapMs: 10040,
      longTasksOver1s: 1,
    });
  });

  it("keeps an unavailable renderer measurement distinct from a quiet one", () => {
    expect(summarizeResponsiveness([], null)).toEqual({
      inspections: [],
      slowestBridgeCalls: [],
      renderer: null,
    });
    expect(
      summarizeResponsiveness([], {
        longTaskObserver: false,
        longTasks: [],
        stalls: [],
      }).renderer,
    ).toEqual({
      longTaskObserver: false,
      longestTaskMs: 0,
      longestHeartbeatGapMs: 0,
      longTasksOver1s: 0,
    });
  });
});

describe("SORA Cars acceptance renderer bootstrap", () => {
  it("is valid script text that carries only public configuration", () => {
    const config = {
      networkId: NETWORK_ID,
      genesisHash: NETWORK_ID.slice(5, 69).toLowerCase(),
      networkPrefix: 753,
      features: ["irohaConnectSessions"],
      account: { accountId: "sorau-test", publicKeyHex: "ab".repeat(32) },
      session: { schema: "iroha-demo-public-session", version: 1 },
    };
    const script = buildRendererInitScript(config);
    expect(() => new Function(script)).not.toThrow();
    expect(script).toContain(JSON.stringify(config));
    expect(config.genesisHash).toBe(
      "97104d6d499469597764a276572bae26750622eac20556942a93f6842122b595",
    );
    // Synchronous preload methods stay synchronous in the renderer.
    for (const method of [
      "setIrohaConnectContext",
      "resetIrohaConnectBoundary",
      "processIrohaConnectFrame",
      "rejectIrohaConnectRequest",
      "closeIrohaConnectSession",
    ]) {
      expect(script).toMatch(
        new RegExp(`${method}: \\([a-z]*\\) =>[^\\n]*callSync`, "u"),
      );
    }
    for (const method of [
      "prepareIrohaConnectSession",
      "approveIrohaConnectSession",
      "approveIrohaConnectRequest",
    ]) {
      expect(script).toMatch(
        new RegExp(`${method}: \\(input\\) => callAsync`, "u"),
      );
    }
    expect(script).not.toMatch(/privateKey/iu);
    // The page records main-thread long tasks and heartbeat stalls.
    expect(script).toContain('observe({ type: "longtask", buffered: true })');
    expect(script).toMatch(/setInterval\(/u);
  });
});

describe("SORA Cars acceptance loopback relay", { timeout: TIMEOUT_MS }, () => {
  const relays = [];
  const sockets = [];
  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.terminate();
    for (const relay of relays.splice(0)) await relay.close();
  });

  const start = async () => {
    const events = [];
    const relay = await startLoopbackRelay({
      networkId: NETWORK_ID,
      profileId: PROFILE_ID,
      log: (event) => events.push(event),
    });
    relays.push(relay);
    return { relay, events };
  };
  const register = async (relay, overrides = {}) => {
    const response = await fetch(`${relay.origin}/v1/connect/session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sid: "c".repeat(43),
        network_id: NETWORK_ID,
        app_pk: "a".repeat(43),
        nonce: "n".repeat(22),
        node: relay.origin,
        ...overrides,
      }),
    });
    return { status: response.status, body: await response.json() };
  };
  const connect = (relay, sid, role, token) => {
    const socket = new WebSocket(
      `${relay.origin.replace("http", "ws")}/v1/connect/ws?sid=${sid}&role=${role}`,
      [`iroha-connect.token.v1.${Buffer.from(token).toString("base64url")}`],
    );
    sockets.push(socket);
    return socket;
  };

  it("reads the session ID field length Torii's layout uses", () => {
    expect(sessionIdFieldBytes(OPEN_FRAME)).toBe(288);
    expect(sessionIdFieldBytes(Buffer.alloc(4))).toBe(-1);
  });

  it("registers a session with canonical wallet and app links", async () => {
    const { relay } = await start();
    const { status, body } = await register(relay);
    expect(status).toBe(200);
    expect(Object.keys(body).sort()).toEqual([
      "app_pk",
      "app_uri",
      "network_id",
      "nonce",
      "sid",
      "token_app",
      "token_management",
      "token_relay",
      "token_wallet",
      "wallet_uri",
    ]);
    const wallet = new URL(body.wallet_uri);
    expect(wallet.protocol).toBe("iroha:");
    expect(Object.fromEntries(wallet.searchParams)).toEqual({
      sid: body.sid,
      network_id: NETWORK_ID,
      app_pk: body.app_pk,
      nonce: body.nonce,
      node: relay.origin,
      v: "1",
      role: "wallet",
      token: body.token_wallet,
      relay: body.token_relay,
    });
    expect(new URL(body.app_uri).searchParams.get("token")).toBe(
      body.token_app,
    );
    for (const token of [body.token_app, body.token_wallet, body.token_relay]) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    }
    expect(relay.session(body.sid)?.frames).toEqual([]);
    expect(relay.session("unknown")).toBeNull();

    expect((await register(relay, { network_id: "hash:other" })).status).toBe(
      500,
    );
    expect(
      (await register(relay, { node: "https://taira.sora.org" })).status,
    ).toBe(500);
  });

  it("serves the public game capability for the fixture network only", async () => {
    const { relay, events } = await start();
    const capability = await (
      await fetch(`${relay.origin}/v1/games/capabilities`)
    ).json();
    expect(capability).toEqual({
      version: 1,
      enabled: true,
      native_game_sessions: true,
      network_id: NETWORK_ID,
      execution_transport_ready: true,
      profiles: [{ profile_id: PROFILE_ID, qualified: true }],
    });
    const other = await fetch(`${relay.origin}/v1/pipeline/transactions`, {
      method: "POST",
    });
    expect(other.status).toBe(404);
    expect(events).toContainEqual({
      event: "unexpected-route",
      method: "POST",
      path: "/v1/pipeline/transactions",
    });
  });

  it("passes Torii-layout frames through unchanged in both directions", async () => {
    const { relay } = await start();
    const { body } = await register(relay);
    const app = connect(relay, body.sid, "app", body.token_app);
    await once(app, "open");
    // Sent before the wallet connects: held, then delivered in order.
    app.send(OPEN_FRAME);
    const wallet = connect(relay, body.sid, "wallet", body.token_wallet);
    const [received] = await once(wallet, "message");
    expect(Buffer.from(received).equals(OPEN_FRAME)).toBe(true);

    const reply = Buffer.concat([
      OPEN_FRAME.subarray(0, 296),
      Buffer.from("ok"),
    ]);
    wallet.send(reply);
    const [answer] = await once(app, "message");
    expect(Buffer.from(answer).equals(reply)).toBe(true);

    expect(relay.session(body.sid).frames).toEqual([
      {
        from: "app",
        bytes: OPEN_FRAME.length,
        sha256: sha256Hex(OPEN_FRAME),
        sessionIdFieldBytes: 288,
        forwarded: true,
      },
      {
        from: "wallet",
        bytes: reply.length,
        sha256: sha256Hex(reply),
        sessionIdFieldBytes: 288,
        forwarded: true,
      },
    ]);

    relay.injectTowardWallet(body.sid, reply);
    const [injected] = await once(wallet, "message");
    expect(Buffer.from(injected).equals(reply)).toBe(true);
    expect(relay.session(body.sid).frames.at(-1)).toMatchObject({
      from: "harness-injection",
      bytes: reply.length,
    });
    expect(() => relay.injectTowardWallet("unknown", reply)).toThrow(
      /unknown relay session/u,
    );

    // A departing wallet ends the session for the app.
    wallet.close();
    const [code] = await once(app, "close");
    expect(code).toBe(1000);
  });

  it("refuses frames that are not in the Torii layout instead of transcoding", async () => {
    const { relay, events } = await start();
    const { body } = await register(relay);
    const app = connect(relay, body.sid, "app", body.token_app);
    const wallet = connect(relay, body.sid, "wallet", body.token_wallet);
    await Promise.all([once(app, "open"), once(wallet, "open")]);
    const delivered = [];
    wallet.on("message", (data) => delivered.push(data));
    // A direct-SDK frame: 32 raw session ID bytes behind a u64 length of 32.
    const direct = Buffer.alloc(206);
    direct.writeBigUInt64LE(32n, 0);
    app.send(direct);
    const [code] = await once(app, "close");
    expect(code).toBe(1008);
    expect(delivered).toEqual([]);
    expect(relay.session(body.sid).frames).toEqual([
      {
        from: "app",
        bytes: 206,
        sha256: sha256Hex(direct),
        sessionIdFieldBytes: 32,
        forwarded: false,
      },
    ]);
    expect(events.map((event) => event.event)).toContain("frame-refused");
  });

  it("admits one socket per role and only with that role's token", async () => {
    const { relay, events } = await start();
    const { body } = await register(relay);
    const refused = async (sid, role, token) => {
      const socket = connect(relay, sid, role, token);
      const [error] = await once(socket, "error");
      expect(error).toBeInstanceOf(Error);
    };
    await refused(body.sid, "wallet", body.token_app);
    await refused(body.sid, "management", body.token_management);
    await refused("d".repeat(43), "app", body.token_app);
    const app = connect(relay, body.sid, "app", body.token_app);
    await once(app, "open");
    await refused(body.sid, "app", body.token_app);
    expect(
      events.filter((event) => event.event === "upgrade-refused"),
    ).toHaveLength(4);
  });
});
