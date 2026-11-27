import { Buffer } from "node:buffer";
import { EventEmitter } from "node:events";
import { Worker } from "node:worker_threads";
import { afterEach, describe, expect, it, vi } from "vitest";

import { irohaTransactionPayloadHash } from "../electron/connectTransactionReview";
import { createOffThreadConnectTransactionReviewer } from "../electron/connectTransactionReviewClient";
import {
  boundConnectTransactionReviewError,
  CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS,
  CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES,
  CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
  IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL,
  parseConnectTransactionReviewOutcome,
  parseConnectTransactionReviewRequest,
  parseConnectTransactionReviewWorkerResponse,
  type ConnectTransactionReviewRequest,
} from "../electron/connectTransactionReviewProtocol";
import {
  ConnectTransactionReviewRunner,
  reviewConnectTransactionForIpc,
  type ConnectTransactionReviewWorkerHandle,
} from "../electron/connectTransactionReviewRunner";
import {
  handleConnectTransactionReviewWorkerMessage,
  runConnectTransactionReviewWorker,
} from "../electron/connectTransactionReviewWorkerCore";
import type { ConnectTransactionReview } from "../src/types/connectTransactionReview";

const AUTHORITY = "testu-paired-account";
const NETWORK_ID = "hash:97104D6D-fixture";
const PREFIX = 369;

const requestFor = (
  payload: Uint8Array = Uint8Array.of(1, 2, 3, 4),
): ConnectTransactionReviewRequest => ({
  payloadBytes: payload,
  expectedAuthority: AUTHORITY,
  expectedNetworkId: NETWORK_ID,
  networkPrefix: PREFIX,
});

const reviewFor = (
  payload: Uint8Array,
  overrides: Partial<ConnectTransactionReview> = {},
): ConnectTransactionReview => ({
  schema: "iroha.wallet.connect-transaction-review.v1",
  networkId: NETWORK_ID,
  authority: AUTHORITY,
  payloadHashHex: Buffer.from(irohaTransactionPayloadHash(payload)).toString(
    "hex",
  ),
  payloadByteLength: payload.length,
  creationTimeMs: "1",
  ttlMs: "120000",
  executable: "instructions",
  instructions: [
    {
      index: 1,
      wireId: "iroha.instruction.v1::game::SettleGameSessionV1",
      kind: "game_settlement",
      title: "Settle game session",
      fields: [{ label: "Winning slots", value: "0, 1" }],
      json: null,
      warning: null,
    },
  ],
  warnings: [],
  ...overrides,
});

const okOutcome = (payload: Uint8Array) => {
  const review = reviewFor(payload);
  return { ok: true as const, review, payloadHashHex: review.payloadHashHex };
};

describe("off-thread review protocol", () => {
  it("copies an exact request into a fresh, exactly sized buffer", () => {
    const backing = new Uint8Array(16).fill(9);
    const payload = backing.subarray(4, 8);
    const parsed = parseConnectTransactionReviewRequest(requestFor(payload));
    expect(Array.from(parsed.payloadBytes)).toEqual([9, 9, 9, 9]);
    expect(parsed.payloadBytes.buffer).not.toBe(backing.buffer);
    expect(parsed.payloadBytes.byteLength).toBe(
      parsed.payloadBytes.buffer.byteLength,
    );
  });

  it.each([
    ["an extra field", { ...requestFor(), privateKeyHex: "00" }],
    ["a missing field", { payloadBytes: Uint8Array.of(1) }],
    ["an empty payload", requestFor(new Uint8Array(0))],
    [
      "an oversized payload",
      requestFor(
        new Uint8Array(CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES + 1),
      ),
    ],
    ["a base64 payload", { ...requestFor(), payloadBytes: "AQID" }],
    ["a control character", { ...requestFor(), expectedAuthority: "a‮b" }],
    ["a negative prefix", { ...requestFor(), networkPrefix: -1 }],
    ["a fractional prefix", { ...requestFor(), networkPrefix: 1.5 }],
    ["an array", [requestFor()]],
  ])("refuses a request with %s", (_name, value) => {
    expect(() => parseConnectTransactionReviewRequest(value)).toThrow(
      /IrohaConnect transaction review input/u,
    );
  });

  it("accepts only a review bound to the requested account, network and length", () => {
    const payload = Uint8Array.of(5, 6, 7);
    const bindings = {
      expectedAuthority: AUTHORITY,
      expectedNetworkId: NETWORK_ID,
      payloadByteLength: payload.length,
    };
    expect(
      parseConnectTransactionReviewOutcome(okOutcome(payload), bindings),
    ).toEqual(okOutcome(payload));
    for (const override of [
      { authority: "testu-someone-else" },
      { networkId: "hash:other" },
      { payloadByteLength: 4 },
    ]) {
      const review = reviewFor(payload, override);
      expect(() =>
        parseConnectTransactionReviewOutcome(
          { ok: true, review, payloadHashHex: review.payloadHashHex },
          bindings,
        ),
      ).toThrow(/not bound to the requested account, network and payload/u);
    }
    expect(() =>
      parseConnectTransactionReviewOutcome(
        { ...okOutcome(payload), payloadHashHex: "00".repeat(32) },
        bindings,
      ),
    ).toThrow(/not bound/u);
    expect(() =>
      parseConnectTransactionReviewOutcome(
        { ...okOutcome(payload), extra: true },
        bindings,
      ),
    ).toThrow(/malformed review/u);
    expect(() =>
      parseConnectTransactionReviewOutcome(
        { ok: true, review: { schema: "other" }, payloadHashHex: "00" },
        bindings,
      ),
    ).toThrow(/malformed review/u);
  });

  it("passes refusals through and rejects malformed ones", () => {
    const bindings = {
      expectedAuthority: AUTHORITY,
      expectedNetworkId: NETWORK_ID,
      payloadByteLength: 1,
    };
    expect(
      parseConnectTransactionReviewOutcome(
        { ok: false, error: "authority is not the paired account" },
        bindings,
      ),
    ).toEqual({ ok: false, error: "authority is not the paired account" });
    for (const value of [
      { ok: false, error: "" },
      { ok: false, error: 7 },
      { ok: false, error: "x", stack: "y" },
      {
        ok: false,
        error: "x".repeat(CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS + 1),
      },
    ]) {
      expect(() =>
        parseConnectTransactionReviewOutcome(value, bindings),
      ).toThrow(/malformed refusal/u);
    }
  });

  it("bounds refusal reasons without changing reasons that fit", () => {
    expect(boundConnectTransactionReviewError(new Error("short"))).toBe(
      "short",
    );
    const long = boundConnectTransactionReviewError(
      "y".repeat(CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS * 2),
    );
    expect(long).toHaveLength(CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS);
    expect(long.endsWith("…")).toBe(true);
    expect(boundConnectTransactionReviewError(new Error(""))).toBe(
      "Unknown error.",
    );
  });

  it("requires worker replies to answer the outstanding request id", () => {
    const payload = Uint8Array.of(8);
    const expected = { id: 3, request: requestFor(payload) };
    const reply = {
      protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
      id: 3,
      outcome: okOutcome(payload),
      timing: { wallMs: 1.5, threadCpuMs: null },
    };
    expect(
      parseConnectTransactionReviewWorkerResponse(reply, expected).outcome,
    ).toEqual(okOutcome(payload));
    for (const value of [
      { ...reply, id: 4 },
      { ...reply, protocol: "other" },
      { ...reply, timing: { wallMs: -1, threadCpuMs: null } },
      { ...reply, timing: { wallMs: 1 } },
    ]) {
      expect(() =>
        parseConnectTransactionReviewWorkerResponse(value, expected),
      ).toThrow(/unexpected message/u);
    }
  });
});

describe("off-thread review worker core", () => {
  const message = (payload: Uint8Array, id = 1) => ({
    protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
    id,
    request: requestFor(payload),
  });
  const clock = () => {
    let now = 100;
    let cpu = 1_000;
    return {
      now: () => (now += 25),
      threadCpuMicros: () => (cpu += 20_000),
    };
  };

  it("reviews with the given reviewer and reports thread CPU", () => {
    const payload = Uint8Array.of(1, 2);
    const review = vi.fn((input: ConnectTransactionReviewRequest) => ({
      review: reviewFor(input.payloadBytes),
      payloadHash: irohaTransactionPayloadHash(input.payloadBytes),
    }));
    const response = handleConnectTransactionReviewWorkerMessage(
      message(payload, 9),
      review,
      clock(),
    );
    expect(review).toHaveBeenCalledWith({
      payloadBytes: expect.any(Uint8Array),
      expectedAuthority: AUTHORITY,
      expectedNetworkId: NETWORK_ID,
      networkPrefix: PREFIX,
    });
    expect(response).toEqual({
      protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
      id: 9,
      outcome: okOutcome(payload),
      timing: { wallMs: 25, threadCpuMs: 20 },
    });
    // The worker's copy is zeroed after the review.
    expect(Array.from(review.mock.calls[0]![0].payloadBytes)).toEqual([0, 0]);
  });

  it("returns the reviewer's refusal reason unchanged", () => {
    const response = handleConnectTransactionReviewWorkerMessage(
      message(Uint8Array.of(3)),
      () => {
        throw new Error(
          "The transaction NetworkId is not this session's hash:x: mismatch",
        );
      },
      { now: () => 0, threadCpuMicros: () => null },
    );
    expect(response.outcome).toEqual({
      ok: false,
      error: "The transaction NetworkId is not this session's hash:x: mismatch",
    });
    expect(response.timing).toEqual({ wallMs: 0, threadCpuMs: null });
  });

  it("throws for a malformed request so the host discards the worker", () => {
    expect(() =>
      handleConnectTransactionReviewWorkerMessage({ id: 1 }, vi.fn()),
    ).toThrow(/Unsupported transaction review worker request/u);
  });

  it("serves each port message and refuses to run outside a worker", () => {
    const postMessage = vi.fn<(message: unknown) => void>();
    const port = Object.assign(new EventEmitter(), { postMessage });
    const payload = Uint8Array.of(4);
    runConnectTransactionReviewWorker(port, (input) => ({
      review: reviewFor(input.payloadBytes),
      payloadHash: irohaTransactionPayloadHash(input.payloadBytes),
    }));
    port.emit("message", message(payload, 2));
    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage.mock.calls[0]![0]).toMatchObject({
      id: 2,
      outcome: okOutcome(payload),
    });
    expect(() => runConnectTransactionReviewWorker(null)).toThrow(
      /must run in a worker thread/u,
    );
  });
});

class FakeWorker extends EventEmitter {
  readonly posted: Array<{
    message: unknown;
    transfer?: readonly ArrayBuffer[];
  }> = [];
  terminated = false;
  postMessage(message: unknown, transfer?: readonly ArrayBuffer[]) {
    this.posted.push({ message, transfer });
  }
  terminate() {
    this.terminated = true;
    return Promise.resolve(1);
  }
  reply(outcome: unknown, index = this.posted.length - 1) {
    const { id } = this.posted[index]!.message as { id: number };
    this.emit("message", {
      protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
      id,
      outcome,
      timing: { wallMs: 1, threadCpuMs: 1 },
    });
  }
}

const fakeTimers = () => {
  const timers = new Map<number, { callback: () => void; ms: number }>();
  let next = 1;
  return {
    timers,
    setTimer: (callback: () => void, ms: number) => {
      const id = next++;
      timers.set(id, { callback, ms });
      return id;
    },
    clearTimer: (id: unknown) => {
      timers.delete(id as number);
    },
    fire: (ms: number) => {
      for (const [id, timer] of [...timers]) {
        if (timer.ms === ms) {
          timers.delete(id);
          timer.callback();
        }
      }
    },
  };
};

describe("off-thread review runner", () => {
  const createRunner = (options: { maxQueued?: number } = {}) => {
    const workers: FakeWorker[] = [];
    const timers = fakeTimers();
    const runner = new ConnectTransactionReviewRunner({
      createWorker: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as ConnectTransactionReviewWorkerHandle;
      },
      timeoutMs: 1_000,
      idleMs: 5_000,
      maxQueued: options.maxQueued,
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
    });
    return { runner, workers, timers };
  };

  it("transfers a private copy of the payload and resolves with the reply", async () => {
    const { runner, workers } = createRunner();
    const payload = Uint8Array.of(1, 2, 3);
    const pending = runner.review(requestFor(payload));
    expect(workers).toHaveLength(1);
    const [{ message, transfer }] = workers[0]!.posted;
    const posted = (message as { request: ConnectTransactionReviewRequest })
      .request;
    expect(Object.keys(posted).sort()).toEqual(
      [
        "expectedAuthority",
        "expectedNetworkId",
        "networkPrefix",
        "payloadBytes",
      ].sort(),
    );
    expect(transfer).toEqual([posted.payloadBytes.buffer]);
    expect(posted.payloadBytes.buffer).not.toBe(payload.buffer);
    workers[0]!.reply(okOutcome(payload));
    await expect(pending).resolves.toMatchObject({
      outcome: okOutcome(payload),
    });
    // The caller's buffer is untouched.
    expect(Array.from(payload)).toEqual([1, 2, 3]);
  });

  it("runs one review at a time on one worker and bounds the queue", async () => {
    const { runner, workers } = createRunner({ maxQueued: 1 });
    const first = runner.review(requestFor(Uint8Array.of(1)));
    const second = runner.review(requestFor(Uint8Array.of(2)));
    await expect(runner.review(requestFor(Uint8Array.of(3)))).rejects.toThrow(
      /Too many/u,
    );
    expect(workers[0]!.posted).toHaveLength(1);
    workers[0]!.reply(okOutcome(Uint8Array.of(1)));
    await expect(first).resolves.toMatchObject({ id: 1 });
    expect(workers).toHaveLength(1);
    expect(workers[0]!.posted).toHaveLength(2);
    workers[0]!.reply({ ok: false, error: "refused" });
    await expect(second).resolves.toMatchObject({
      id: 2,
      outcome: { ok: false, error: "refused" },
    });
  });

  it("rejects and replaces a worker that errors, exits or breaks protocol", async () => {
    const { runner, workers } = createRunner();
    const crashed = runner.review(requestFor());
    workers[0]!.emit("error", new Error("ERR_WORKER_OUT_OF_MEMORY"));
    await expect(crashed).rejects.toThrow(
      "The transaction review worker failed: ERR_WORKER_OUT_OF_MEMORY",
    );
    expect(workers[0]!.terminated).toBe(true);

    const exited = runner.review(requestFor());
    expect(workers).toHaveLength(2);
    workers[1]!.emit("exit", 1);
    await expect(exited).rejects.toThrow(/stopped \(exit code 1\)/u);

    const confused = runner.review(requestFor());
    workers[2]!.emit("message", { protocol: "other" });
    await expect(confused).rejects.toThrow(/unexpected message/u);
    expect(workers[2]!.terminated).toBe(true);

    const misbound = runner.review(requestFor(Uint8Array.of(1)));
    workers[3]!.reply(okOutcome(Uint8Array.of(1, 2)));
    await expect(misbound).rejects.toThrow(/not bound/u);
  });

  it("terminates a review that exceeds the timeout", async () => {
    const { runner, workers, timers } = createRunner();
    const pending = runner.review(requestFor());
    timers.fire(1_000);
    await expect(pending).rejects.toThrow(/did not finish within 1 s/u);
    expect(workers[0]!.terminated).toBe(true);
    // A late reply from the discarded worker changes nothing.
    workers[0]!.reply(okOutcome(requestFor().payloadBytes), 0);
  });

  it("stops an idle worker and starts a fresh one for the next review", async () => {
    const { runner, workers, timers } = createRunner();
    const first = runner.review(requestFor());
    workers[0]!.reply(okOutcome(requestFor().payloadBytes));
    await first;
    expect(workers[0]!.terminated).toBe(false);
    timers.fire(5_000);
    expect(workers[0]!.terminated).toBe(true);
    const second = runner.review(requestFor());
    expect(workers).toHaveLength(2);
    workers[1]!.reply(okOutcome(requestFor().payloadBytes));
    await expect(second).resolves.toMatchObject({ id: 2 });
  });

  it("rejects pending and later reviews after dispose", async () => {
    const { runner, workers } = createRunner();
    const running = runner.review(requestFor());
    const queued = runner.review(requestFor());
    runner.dispose();
    await expect(running).rejects.toThrow(/shut down/u);
    await expect(queued).rejects.toThrow(/shut down/u);
    expect(workers[0]!.terminated).toBe(true);
    await expect(runner.review(requestFor())).rejects.toThrow(/shut down/u);
  });

  it("refuses malformed input before starting a worker", async () => {
    const { runner, workers } = createRunner();
    await expect(
      runner.review({ ...requestFor(), signingKey: "secret" }),
    ).rejects.toThrow(/exact object/u);
    expect(workers).toHaveLength(0);
  });

  it("reports a worker that cannot start", async () => {
    const runner = new ConnectTransactionReviewRunner({
      createWorker: () => {
        throw new Error("missing entry");
      },
    });
    await expect(runner.review(requestFor())).rejects.toThrow(
      "The transaction review worker could not start: missing entry",
    );
    runner.dispose();
  });
});

describe("main-process review answer", () => {
  it("returns the worker's outcome and reports its timing", async () => {
    const payload = Uint8Array.of(1);
    const response = {
      protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
      id: 1,
      outcome: okOutcome(payload),
      timing: { wallMs: 9_500, threadCpuMs: 9_400 },
    } as const;
    const onResponse = vi.fn();
    await expect(
      reviewConnectTransactionForIpc(
        { review: async () => response },
        requestFor(payload),
        onResponse,
      ),
    ).resolves.toEqual(okOutcome(payload));
    expect(onResponse).toHaveBeenCalledWith(response);
  });

  it("turns a worker failure into a refusal", async () => {
    await expect(
      reviewConnectTransactionForIpc(
        {
          review: async () => {
            throw new Error(
              "The transaction review did not finish within 300 s.",
            );
          },
        },
        requestFor(),
      ),
    ).resolves.toEqual({
      ok: false,
      error: "The transaction review did not finish within 300 s.",
    });
  });
});

describe("off-thread review runner with a real worker thread", () => {
  let runner: ConnectTransactionReviewRunner | null = null;
  afterEach(() => {
    runner?.dispose();
    runner = null;
  });

  // A stand-in worker that speaks the protocol; it reports which thread it ran
  // on and echoes the review the test hands it for the transferred bytes.
  const WORKER_SOURCE = `
    const { parentPort, workerData, threadId } = require("node:worker_threads");
    parentPort.on("message", (message) => {
      const bytes = message.request.payloadBytes;
      const review = workerData.reviews[Buffer.from(bytes).toString("hex")];
      parentPort.postMessage({
        protocol: message.protocol,
        id: message.id,
        outcome: review
          ? { ok: true, review, payloadHashHex: review.payloadHashHex }
          : { ok: false, error: "thread " + threadId + " refused " + bytes.length + " bytes" },
        timing: { wallMs: 0, threadCpuMs: null },
      });
    });
  `;

  it("reviews through worker_threads without blocking the caller", async () => {
    const payload = new Uint8Array(2_720_000).fill(7);
    payload[0] = 1;
    const known = Uint8Array.of(9, 9);
    runner = new ConnectTransactionReviewRunner({
      createWorker: () =>
        new Worker(WORKER_SOURCE, {
          eval: true,
          workerData: {
            reviews: {
              [Buffer.from(known).toString("hex")]: reviewFor(known),
            },
          },
        }),
      timeoutMs: 60_000,
    });
    let ticks = 0;
    const ticker = setInterval(() => {
      ticks += 1;
    }, 1);
    try {
      const refused = await runner.review(requestFor(payload));
      expect(refused.outcome).toEqual({
        ok: false,
        error: expect.stringMatching(
          /^thread [1-9]\d* refused 2720000 bytes$/u,
        ),
      });
      const reviewed = await runner.review(requestFor(known));
      expect(reviewed.outcome).toEqual(okOutcome(known));
    } finally {
      clearInterval(ticker);
    }
    expect(ticks).toBeGreaterThan(0);
  });
});

describe("preload off-thread reviewer", () => {
  const context = {
    toriiUrl: "http://127.0.0.1:8080/",
    chainId: "5ca25ca2-0000-4000-8000-000000000753",
    networkPrefix: PREFIX,
    networkId: NETWORK_ID,
    accountId: AUTHORITY,
  };

  it("sends only the payload copy and public constraints, and signs the local hash", async () => {
    const payload = Uint8Array.of(10, 11, 12);
    const invoke = vi.fn(async () => okOutcome(payload));
    const reviewer = createOffThreadConnectTransactionReviewer(invoke);
    const result = await reviewer(context, payload);
    expect(invoke).toHaveBeenCalledTimes(1);
    const [channel, input] = invoke.mock.calls[0]! as unknown as [
      string,
      Record<string, unknown>,
    ];
    expect(channel).toBe(IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL);
    expect(Object.keys(input).sort()).toEqual(
      [
        "expectedAuthority",
        "expectedNetworkId",
        "networkPrefix",
        "payloadBytes",
      ].sort(),
    );
    expect(input).toMatchObject({
      expectedAuthority: AUTHORITY,
      expectedNetworkId: NETWORK_ID,
      networkPrefix: PREFIX,
    });
    expect(input.payloadBytes).not.toBe(payload);
    expect(Array.from(result.payloadHash)).toEqual(
      Array.from(irohaTransactionPayloadHash(payload)),
    );
    expect(result.review).toEqual(reviewFor(payload));
    expect(Array.from(payload)).toEqual([10, 11, 12]);
  });

  it("raises the worker's refusal reason exactly", async () => {
    const reviewer = createOffThreadConnectTransactionReviewer(async () => ({
      ok: false,
      error:
        "The transaction payload is not a reviewable game settlement: settlement outcome differs from its statement commitment",
    }));
    await expect(reviewer(context, Uint8Array.of(1))).rejects.toThrow(
      /^The transaction payload is not a reviewable game settlement: settlement outcome differs from its statement commitment$/u,
    );
  });

  it("refuses a review whose hash is not the hash of these bytes", async () => {
    const payload = Uint8Array.of(1, 2);
    const forged = reviewFor(payload, { payloadHashHex: "ab".repeat(32) });
    const reviewer = createOffThreadConnectTransactionReviewer(async () => ({
      ok: true,
      review: forged,
      payloadHashHex: forged.payloadHashHex,
    }));
    await expect(reviewer(context, payload)).rejects.toThrow(
      "The transaction review does not match these payload bytes.",
    );
  });

  it("refuses a review bound to another session or a malformed reply", async () => {
    const payload = Uint8Array.of(3);
    const other = reviewFor(payload, { authority: "testu-other" });
    await expect(
      createOffThreadConnectTransactionReviewer(async () => ({
        ok: true,
        review: other,
        payloadHashHex: other.payloadHashHex,
      }))(context, payload),
    ).rejects.toThrow(/not bound/u);
    await expect(
      createOffThreadConnectTransactionReviewer(async () => undefined)(
        context,
        payload,
      ),
    ).rejects.toThrow(/malformed review/u);
  });
});
