import { Buffer } from "node:buffer";
import { NetworkId, reviewTransactionPayload } from "@iroha/iroha-js";
import type { ConnectTransactionReview } from "../src/types/connectTransactionReview";
import {
  boundConnectTransactionReviewError,
  CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
  parseConnectTransactionReviewWorkerRequest,
  type ConnectTransactionReviewOutcome,
  type ConnectTransactionReviewRequest,
  type ConnectTransactionReviewWorkerResponse,
} from "./connectTransactionReviewProtocol";

export type ConnectTransactionReviewFunction = (
  input: ConnectTransactionReviewRequest,
) => { review: ConnectTransactionReview; payloadHash: Uint8Array };

export type ConnectTransactionReviewWorkerClock = {
  now(): number;
  /** Microseconds of CPU used by the current thread, or null. */
  threadCpuMicros(): number | null;
};

const defaultClock: ConnectTransactionReviewWorkerClock = {
  now: () => performance.now(),
  threadCpuMicros: () => {
    const threadCpuUsage = (
      process as unknown as {
        threadCpuUsage?: () => { user: number; system: number };
      }
    ).threadCpuUsage;
    if (typeof threadCpuUsage !== "function") return null;
    const usage = threadCpuUsage.call(process);
    return usage.user + usage.system;
  },
};

const roundMs = (value: number) => Math.round(value * 10) / 10;

/**
 * The production reviewer: the SDK decodes the exact payload bytes and fails
 * closed unless its authority and NetworkId are the session's.
 */
export const reviewConnectTransactionWithSdk: ConnectTransactionReviewFunction =
  (input) => {
    const review = reviewTransactionPayload(input.payloadBytes, {
      authority: input.expectedAuthority,
      networkId: NetworkId.parse(input.expectedNetworkId),
    });
    return { review, payloadHash: Buffer.from(review.payloadHashHex, "hex") };
  };

/**
 * Review one worker request with the production reviewer. A refusal is an
 * ordinary outcome; only a malformed request throws (the host then discards
 * the worker).
 */
export const handleConnectTransactionReviewWorkerMessage = (
  message: unknown,
  review: ConnectTransactionReviewFunction = reviewConnectTransactionWithSdk,
  clock: ConnectTransactionReviewWorkerClock = defaultClock,
): ConnectTransactionReviewWorkerResponse => {
  const { id, request } = parseConnectTransactionReviewWorkerRequest(message);
  const cpuBefore = clock.threadCpuMicros();
  const started = clock.now();
  let outcome: ConnectTransactionReviewOutcome;
  try {
    const reviewed = review(request);
    outcome = {
      ok: true,
      review: reviewed.review,
      payloadHashHex: Buffer.from(reviewed.payloadHash).toString("hex"),
    };
  } catch (error) {
    outcome = { ok: false, error: boundConnectTransactionReviewError(error) };
  } finally {
    request.payloadBytes.fill(0);
  }
  const cpuAfter = clock.threadCpuMicros();
  return {
    protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
    id,
    outcome,
    timing: {
      wallMs: roundMs(clock.now() - started),
      threadCpuMs:
        cpuBefore === null || cpuAfter === null
          ? null
          : roundMs((cpuAfter - cpuBefore) / 1000),
    },
  };
};

export type ConnectTransactionReviewWorkerPort = {
  on(event: "message", listener: (message: unknown) => void): unknown;
  postMessage(message: unknown): void;
};

/** Serve review requests on a worker's parent port, one at a time. */
export const runConnectTransactionReviewWorker = (
  port: ConnectTransactionReviewWorkerPort | null,
  review?: ConnectTransactionReviewFunction,
) => {
  if (!port) {
    throw new Error(
      "The transaction review worker must run in a worker thread.",
    );
  }
  port.on("message", (message) => {
    // A malformed request throws here, which terminates the worker with an
    // error event; the host rejects the pending review.
    port.postMessage(
      handleConnectTransactionReviewWorkerMessage(message, review),
    );
  });
};
