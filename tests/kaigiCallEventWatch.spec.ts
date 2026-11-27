// @vitest-environment node

import { readFileSync } from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";

import {
  NetworkId,
  buildCanonicalRequestHeaders,
  canonicalRequestSignatureMessage,
} from "@iroha/iroha-js/canonical-request";
import { ed25519 } from "@noble/curves/ed25519";
import { afterEach, describe, expect, it } from "vitest";

import { requireFirstReleaseIpcInput } from "../electron/firstReleaseIpcInput";
import {
  deliverFirstReleaseKaigiCallEvents,
  openFirstReleaseKaigiCallEventStream,
  type FirstReleaseKaigiWatchEvent,
} from "../electron/firstReleaseKaigiPayloads";
import { streamFirstReleaseSseJson } from "../electron/firstReleaseSse";

const CALL_ID = "default.universal:kaigi-weekly-sync";
const OTHER_CALL_ID = "default.universal:kaigi-other";
const ENDED_AT_MS = 1_700_000_900_000;
const EXPIRY_MS = 1_700_000_600_000;

const call = {
  call_id: CALL_ID,
  domain: "default.universal",
  call_name: "kaigi-weekly-sync",
};
const rosterUpdated = {
  kind: "roster_updated",
  call,
  privacy_mode: "transparent",
  participant_count: 2,
  commitment_count: 0,
  nullifier_count: 0,
};
const relayManifestUpdated = {
  kind: "relay_manifest_updated",
  call,
  hop_count: 3,
  expiry_ms: EXPIRY_MS,
};
const usageUpdated = {
  kind: "usage_updated",
  call,
  total_duration_ms: 90_000,
  total_billed_gas: 42,
  segments_recorded: 2,
};
const ended = {
  kind: "ended",
  call,
  status: "ended",
  ended_at_ms: ENDED_AT_MS,
};

const rosterUi = { kind: "roster_updated", callId: CALL_ID };
const relayManifestUi = {
  kind: "relay_manifest_updated",
  callId: CALL_ID,
  hopCount: 3,
  expiryMs: EXPIRY_MS,
};
const usageUi = {
  kind: "usage_updated",
  callId: CALL_ID,
  totalDurationMs: 90_000,
  totalBilledGas: 42,
  segmentsRecorded: 2,
};
const endedUi = { kind: "ended", callId: CALL_ID, endedAtMs: ENDED_AT_MS };
const streamClosed = { kind: "stream_closed", callId: CALL_ID };

// Torii frames each call event as `event: kaigi.call` with one JSON line.
const frame = (event: unknown): string =>
  `event: kaigi.call\ndata: ${JSON.stringify(event)}\n\n`;

const pause = (ms: number): Promise<void> =>
  new Promise((done) => setTimeout(done, ms));

const until = async (condition: () => boolean): Promise<void> => {
  const deadline = Date.now() + 10_000;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error("condition was not reached");
    await pause(5);
  }
};

const servers: ReturnType<typeof createServer>[] = [];

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((done) => {
          server.closeAllConnections();
          server.close(() => done());
        }),
    ),
  );
});

/** One loopback event stream; `closed` settles when the client disconnects. */
const serve = async (
  respond: (response: ServerResponse) => void,
): Promise<{ url: string; closed: Promise<void> }> => {
  let markClosed: () => void = () => undefined;
  const closed = new Promise<void>((done) => {
    markClosed = done;
  });
  const server = createServer((_request, response) => {
    response.on("close", markClosed);
    respond(response);
  });
  servers.push(server);
  await new Promise<void>((done, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", done);
  });
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/v1/kaigi/calls/${encodeURIComponent(CALL_ID)}/events`,
    closed,
  };
};

const openStream = (response: ServerResponse): void => {
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  response.write(": connected\n\n");
};

/** Run the watcher's delivery exactly as the preload does. */
const watch = (url: string, controller = new AbortController()) => {
  const delivered: FirstReleaseKaigiWatchEvent[] = [];
  let settled = false;
  const done = deliverFirstReleaseKaigiCallEvents({
    callId: CALL_ID,
    events: streamFirstReleaseSseJson({ url, signal: controller.signal }),
    signal: controller.signal,
    onEvent: (event) => {
      delivered.push(event);
    },
  }).then(() => {
    settled = true;
  });
  return { delivered, done, controller, isSettled: () => settled };
};

describe("Kaigi call event watcher", () => {
  it("delivers roster, relay-manifest, usage and ended in order and stops only at ended", async () => {
    const { url, closed } = await serve((response) => {
      openStream(response);
      void (async () => {
        for (const event of [
          rosterUpdated,
          relayManifestUpdated,
          usageUpdated,
          ended,
          // Nothing after the terminal event may reach the renderer.
          rosterUpdated,
        ]) {
          response.write(frame(event));
          await pause(15);
        }
        // The server never ends the stream: the watcher must.
      })();
    });

    const { delivered, done } = watch(url);
    await done;
    await closed;

    expect(delivered).toEqual([rosterUi, relayManifestUi, usageUi, endedUi]);
    expect(delivered.map((event) => event.kind)).not.toContain("stream_closed");
  });

  it("stops at ended even when later events share its network chunk", async () => {
    const { url, closed } = await serve((response) => {
      openStream(response);
      response.write(
        [usageUpdated, ended, relayManifestUpdated, usageUpdated]
          .map(frame)
          .join(""),
      );
    });

    const { delivered, done } = watch(url);
    await done;
    await closed;

    expect(delivered).toEqual([usageUi, endedUi]);
  });

  it("keeps one stream open across relay-manifest and usage events until the transport ends", async () => {
    let stream: ServerResponse | null = null;
    const { url } = await serve((response) => {
      openStream(response);
      stream = response;
    });

    const { delivered, done, isSettled } = watch(url);
    await until(() => stream !== null);
    const open = stream as unknown as ServerResponse;

    for (const [index, event] of [
      relayManifestUpdated,
      usageUpdated,
      usageUpdated,
      relayManifestUpdated,
      rosterUpdated,
    ].entries()) {
      open.write(frame(event));
      await until(() => delivered.length === index + 1);
    }
    await pause(50);
    expect(delivered).toEqual([
      relayManifestUi,
      usageUi,
      usageUi,
      relayManifestUi,
      rosterUi,
    ]);
    expect(isSettled()).toBe(false);
    expect(open.destroyed).toBe(false);

    // Only the transport ending without `ended` reports a closed stream.
    open.end();
    await done;
    expect(delivered.slice(5)).toEqual([streamClosed]);
  });

  it.each([
    ["a usage event with an extra field", { ...usageUpdated, status: "ended" }],
    [
      "a usage event missing a counter",
      {
        kind: "usage_updated",
        call,
        total_duration_ms: 90_000,
        segments_recorded: 2,
      },
    ],
    [
      "a usage event with an inexact counter",
      { ...usageUpdated, total_billed_gas: "42" },
    ],
    [
      "a relay-manifest event for another call",
      {
        ...relayManifestUpdated,
        call: {
          call_id: OTHER_CALL_ID,
          domain: "default.universal",
          call_name: "kaigi-other",
        },
      },
    ],
    [
      "a relay-manifest event with an out-of-range hop count",
      { ...relayManifestUpdated, hop_count: 0x1_0000_0000 },
    ],
    [
      "an ended event carrying usage fields",
      { ...usageUpdated, kind: "ended" },
    ],
    ["an unknown kind", { ...usageUpdated, kind: "relay_health_updated" }],
  ])("fails closed on %s", async (_label, malformed) => {
    const { url, closed } = await serve((response) => {
      openStream(response);
      // A valid `ended` behind malformed data must not be trusted.
      response.write([rosterUpdated, malformed, ended].map(frame).join(""));
    });

    const { delivered, done } = watch(url);
    await done;
    await closed;

    expect(delivered).toEqual([rosterUi, streamClosed]);
  });

  it("fails closed on ambiguous JSON and on a refused stream", async () => {
    const duplicateKey = await serve((response) => {
      openStream(response);
      response.write(
        `data: {"kind":"usage_updated","kind":"ended"}\n\n${frame(ended)}`,
      );
    });
    const ambiguous = watch(duplicateKey.url);
    await ambiguous.done;
    await duplicateKey.closed;
    expect(ambiguous.delivered).toEqual([streamClosed]);

    const refused = await serve((response) => {
      response.writeHead(401, { "Content-Type": "application/json" });
      response.end("{}");
    });
    const rejected = watch(refused.url);
    await rejected.done;
    expect(rejected.delivered).toEqual([streamClosed]);
  });

  it("delivers nothing more once the watcher is stopped", async () => {
    const { url, closed } = await serve((response) => {
      openStream(response);
      response.write(frame(relayManifestUpdated));
    });

    const { delivered, done, controller } = watch(url);
    await until(() => delivered.length === 1);
    controller.abort();
    await done;
    await closed;

    expect(delivered).toEqual([relayManifestUi]);
  });
});

describe("Kaigi call event stream authentication", () => {
  const ACCOUNT_ID = "testuﾛ1NﾐヱﾇCﾍUovﾏﾊｺｸﾛJbｵVtﾍykRﾗﾊhﾄﾏKqTjUｺwﾒrym3GS93U";
  const NETWORK_ID = NetworkId.fromBytes(new Uint8Array(32).fill(0x2b));
  const OTHER_NETWORK_ID = NetworkId.fromBytes(new Uint8Array(32).fill(0x2d));
  const signingKey = (): Buffer => Buffer.alloc(32, 7);
  const PUBLIC_KEY = ed25519.getPublicKey(signingKey());
  const EVENTS_PATH = `/v1/kaigi/calls/${encodeURIComponent(CALL_ID)}/events`;

  type SeenRequest = {
    method: string;
    path: string;
    query: string;
    headers: IncomingMessage["headers"];
    nonce: string;
    verified: boolean;
  };

  /**
   * A loopback stand-in for Torii's account-gated stream: it verifies the
   * canonical signature over the exact request for one NetworkId, refuses a
   * replayed nonce, and answers anything else with 401.
   */
  const serveCanonical = async (
    networkId: NetworkId,
    events: readonly unknown[],
  ): Promise<{ origin: string; requests: SeenRequest[] }> => {
    const requests: SeenRequest[] = [];
    const usedNonces = new Set<string>();
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? "", "http://127.0.0.1");
      const header = (name: string): string =>
        String(request.headers[name] ?? "");
      const nonce = header("x-iroha-nonce");
      const timestampMs = Number(header("x-iroha-timestamp-ms"));
      let verified = false;
      try {
        verified =
          header("x-iroha-account").length > 0 &&
          Math.abs(Date.now() - timestampMs) < 60_000 &&
          !usedNonces.has(nonce) &&
          ed25519.verify(
            Buffer.from(header("x-iroha-signature"), "base64"),
            canonicalRequestSignatureMessage({
              networkId,
              method: request.method ?? "",
              path: url.pathname,
              query: url.searchParams,
              body: Buffer.alloc(0),
              timestampMs,
              nonce,
            }),
            PUBLIC_KEY,
          );
      } catch {
        verified = false;
      }
      requests.push({
        method: request.method ?? "",
        path: url.pathname,
        query: url.search,
        headers: request.headers,
        nonce,
        verified,
      });
      if (!verified) {
        response.writeHead(401, { "Content-Type": "application/json" });
        response.end('{"code":"canonical_auth_invalid"}');
        return;
      }
      usedNonces.add(nonce);
      openStream(response);
      response.end(events.map(frame).join(""));
    });
    servers.push(server);
    await new Promise<void>((done, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", done);
    });
    const { port } = server.address() as AddressInfo;
    return { origin: `http://127.0.0.1:${port}`, requests };
  };

  /** One signed watch, opened and delivered exactly as the preload does. */
  const watchSigned = async (
    toriiUrl: string,
    networkId: NetworkId = NETWORK_ID,
  ): Promise<FirstReleaseKaigiWatchEvent[]> => {
    const controller = new AbortController();
    const privateKey = signingKey();
    let events: AsyncGenerator<unknown, void, unknown>;
    try {
      events = await openFirstReleaseKaigiCallEventStream({
        toriiUrl,
        callId: CALL_ID,
        auth: { accountId: ACCOUNT_ID, networkId, privateKey },
        signal: controller.signal,
      });
    } finally {
      // The preload wipes its key buffer as soon as the request is signed.
      privateKey.fill(0);
    }
    const delivered: FirstReleaseKaigiWatchEvent[] = [];
    await deliverFirstReleaseKaigiCallEvents({
      callId: CALL_ID,
      events,
      signal: controller.signal,
      onEvent: (event) => {
        delivered.push(event);
      },
    });
    return delivered;
  };

  it("signs the stream request with canonical headers Torii can verify", async () => {
    const { origin, requests } = await serveCanonical(NETWORK_ID, [
      relayManifestUpdated,
      usageUpdated,
      ended,
    ]);

    expect(await watchSigned(origin)).toEqual([
      relayManifestUi,
      usageUi,
      endedUi,
    ]);

    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request).toMatchObject({
      method: "GET",
      path: EVENTS_PATH,
      query: "",
      verified: true,
    });
    expect(request.headers.accept).toBe("text/event-stream");
    expect(request.headers["content-type"]).toBeUndefined();
    expect(request.headers["content-length"]).toBeUndefined();
    expect(request.headers["x-iroha-account"]).toBe(
      buildCanonicalRequestHeaders({
        accountId: ACCOUNT_ID,
        networkId: NETWORK_ID,
        method: "GET",
        path: EVENTS_PATH,
        privateKey: signingKey(),
      })["X-Iroha-Account"],
    );
    expect(request.nonce).toMatch(/^[0-9a-f]{32}$/u);
    // Only the signed headers leave the process: never the key itself.
    const sent = JSON.stringify(request.headers);
    for (const encoding of ["hex", "base64", "base64url"] as const) {
      expect(sent).not.toContain(signingKey().toString(encoding));
    }
  });

  it("signs the path under the endpoint's base path", async () => {
    const { origin, requests } = await serveCanonical(NETWORK_ID, [ended]);

    expect(await watchSigned(`${origin}/torii/`)).toEqual([endedUi]);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      path: `/torii${EVENTS_PATH}`,
      verified: true,
    });
  });

  it("binds the signature to the exact NetworkId", async () => {
    const { origin, requests } = await serveCanonical(OTHER_NETWORK_ID, [
      usageUpdated,
      ended,
    ]);

    // A signature for another network is refused: nothing is delivered and
    // there is no unsigned retry.
    expect(await watchSigned(origin)).toEqual([streamClosed]);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.verified).toBe(false);
  });

  it("signs every reconnect again with a fresh nonce", async () => {
    // The stream ends without `ended`, so the watcher reconnects.
    const { origin, requests } = await serveCanonical(NETWORK_ID, [
      relayManifestUpdated,
    ]);

    expect(await watchSigned(origin)).toEqual([relayManifestUi, streamClosed]);
    expect(await watchSigned(origin)).toEqual([relayManifestUi, streamClosed]);
    expect(await watchSigned(origin)).toEqual([relayManifestUi, streamClosed]);

    // The server refuses a replayed nonce, so each request was signed anew.
    expect(requests.map((request) => request.verified)).toEqual([
      true,
      true,
      true,
    ]);
    expect(new Set(requests.map((request) => request.nonce)).size).toBe(3);
    expect(
      new Set(requests.map((request) => request.headers["x-iroha-signature"]))
        .size,
    ).toBe(3);
  });

  it("refuses to open a stream without an account, key or NetworkId and sends nothing", async () => {
    const { origin, requests } = await serveCanonical(NETWORK_ID, [ended]);
    const open = (auth: Record<string, unknown>) =>
      openFirstReleaseKaigiCallEventStream({
        toriiUrl: origin,
        callId: CALL_ID,
        auth: {
          accountId: ACCOUNT_ID,
          networkId: NETWORK_ID,
          privateKey: signingKey(),
          ...auth,
        } as Parameters<typeof openFirstReleaseKaigiCallEventStream>[0]["auth"],
      });

    await expect(open({ accountId: "" })).rejects.toThrow(/watching account/u);
    await expect(open({ accountId: undefined })).rejects.toThrow(
      /watching account/u,
    );
    await expect(open({ privateKey: Buffer.alloc(0) })).rejects.toThrow(
      /signing key/u,
    );
    await expect(open({ privateKey: undefined })).rejects.toThrow(
      /signing key/u,
    );
    await expect(
      open({ privateKey: signingKey().toString("hex") }),
    ).rejects.toThrow(/signing key/u);
    await expect(open({ networkId: undefined })).rejects.toThrow();
    await expect(
      openFirstReleaseKaigiCallEventStream({
        toriiUrl: origin,
        callId: "not a call id",
        auth: {
          accountId: ACCOUNT_ID,
          networkId: NETWORK_ID,
          privateKey: signingKey(),
        },
      }),
    ).rejects.toThrow(/Watched Kaigi call id/u);

    await pause(50);
    expect(requests).toHaveLength(0);
  });

  it("requires the watching account and endpoint identity in the bridge input", () => {
    const input = {
      toriiUrl: "https://taira.sora.org",
      chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
      callId: CALL_ID,
    };
    expect(requireFirstReleaseIpcInput(input, "kaigiWatch")).toEqual(input);
    for (const field of ["accountId", "chainId", "networkPrefix"] as const) {
      const withoutField = Object.fromEntries(
        Object.entries(input).filter(([key]) => key !== field),
      );
      expect(() =>
        requireFirstReleaseIpcInput(withoutField, "kaigiWatch"),
      ).toThrow(/unsupported shape/u);
    }
    expect(() =>
      requireFirstReleaseIpcInput(
        { ...input, privateKeyHex: "00".repeat(32) },
        "kaigiWatch",
      ),
    ).toThrow(/unsupported shape/u);
  });

  it("is the only path from the preload to a call event stream", () => {
    const preload = readFileSync(resolve("electron/preload.ts"), "utf8");
    const start = preload.indexOf("async watchKaigiCallEvents(input, onEvent)");
    const end = preload.indexOf("stopWatchingKaigiCallEvents(input) {", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const watcher = preload.slice(start, end);

    // Trust, then the vault key, then one signed request, then delivery.
    const steps = [
      'requireFirstReleaseIpcInput(input, "kaigiWatch")',
      "await resolveTrustedEndpointNetworkId({",
      "await resolveSigningMaterial({",
      "await withPrivateKeyBufferAsync(",
      "openFirstReleaseKaigiCallEventStream({",
      "kaigiCallWatchers.set(subscriptionId, controller)",
      "void deliverFirstReleaseKaigiCallEvents({",
    ].map((step) => watcher.indexOf(step));
    expect(steps.every((index) => index >= 0)).toBe(true);
    expect(steps).toEqual([...steps].sort((left, right) => left - right));

    // No unsigned or optional-key stream, and no second decode loop or
    // direct renderer delivery beside the helper.
    for (const forbidden of [
      "resolveOptionalSigningMaterial",
      "buildNexusEndpoint(",
      "fetchGetResponse(",
      "hexToBuffer(",
      "for await",
      "onEvent(",
    ]) {
      expect(watcher).not.toContain(forbidden);
    }
    expect(preload).not.toContain("streamFirstReleaseSseJson");
    expect(preload).toContain(
      "type KaigiCallEvent = FirstReleaseKaigiWatchEvent;",
    );

    // The opener is the single transport call and always sends the headers.
    const payloads = readFileSync(
      resolve("electron/firstReleaseKaigiPayloads.ts"),
      "utf8",
    );
    expect(payloads.match(/streamFirstReleaseSseJson\(/gu)).toHaveLength(1);
    const opener = payloads.slice(
      payloads.indexOf("export const openFirstReleaseKaigiCallEventStream"),
      payloads.indexOf("export const deliverFirstReleaseKaigiCallEvents"),
    );
    expect(opener.indexOf("await buildCanonicalJsonRequest({")).toBeLessThan(
      opener.indexOf("streamFirstReleaseSseJson({"),
    );
    expect(opener).toContain("    headers,\n  });");

    const bridgeTypes = readFileSync(resolve("src/types/iroha.d.ts"), "utf8");
    for (const kind of [
      "roster_updated",
      "ended",
      "relay_manifest_updated",
      "usage_updated",
      "stream_closed",
    ]) {
      expect(bridgeTypes).toContain(`kind: "${kind}";`);
    }
  });
});
