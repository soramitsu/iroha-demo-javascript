import { IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES } from "../src/utils/soraswapConnectWire";
import { isConnectTransactionReview } from "../src/utils/connectTransactionReview";
import type { ConnectTransactionReview } from "../src/types/connectTransactionReview";

/**
 * Off-thread IrohaConnect transaction review.
 *
 * Electron's renderer cannot start Node workers, so preload sends the exact
 * unsigned payload bytes and the session's binding constraints to the main
 * process over {@link IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL}; main runs
 * `reviewConnectTransactionPayload` in a worker thread. Only payload bytes and
 * public constraints cross either hop: no session key, approval token or
 * signing key. Preload re-derives the payload hash from its own bytes and the
 * boundary re-checks every binding before a request can be approved.
 */
export const IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL =
  "iroha-connect:review-transaction-v1";
export const CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL =
  "iroha.wallet.connect-transaction-review-worker.v1";
/** No `SignRequestTx` payload can exceed the execution-request frame. */
export const CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES =
  IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES;
/** Refusal reasons are relayed to the app; keep them bounded. */
export const CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS = 16_384;

export type ConnectTransactionReviewRequest = {
  payloadBytes: Uint8Array;
  expectedAuthority: string;
  expectedNetworkId: string;
  networkPrefix: number;
};

export type ConnectTransactionReviewOutcome =
  | { ok: true; review: ConnectTransactionReview; payloadHashHex: string }
  | { ok: false; error: string };

export type ConnectTransactionReviewTiming = {
  wallMs: number;
  /** CPU time of the reviewing thread, when the runtime can measure it. */
  threadCpuMs: number | null;
};

export type ConnectTransactionReviewWorkerRequest = {
  protocol: typeof CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL;
  id: number;
  request: ConnectTransactionReviewRequest;
};

export type ConnectTransactionReviewWorkerResponse = {
  protocol: typeof CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL;
  id: number;
  outcome: ConnectTransactionReviewOutcome;
  timing: ConnectTransactionReviewTiming;
};

const PAYLOAD_HASH_HEX = /^[0-9a-f]{64}$/u;
const UNSAFE_TEXT = /[\p{Cc}؜‎‏‪-‮⁦-⁩]/u;

const ownDataFields = (
  value: unknown,
  expected: readonly string[],
): Readonly<Record<string, unknown>> | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Object.keys(value);
    if (
      keys.length !== expected.length ||
      Object.getOwnPropertySymbols(value).length !== 0 ||
      !expected.every((key) => keys.includes(key))
    ) {
      return null;
    }
    const snapshot: Record<string, unknown> = {};
    for (const key of expected) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor?.enumerable || !("value" in descriptor)) return null;
      snapshot[key] = descriptor.value;
    }
    return snapshot;
  } catch {
    return null;
  }
};

const isBoundedText = (value: unknown, maximumBytes: number) =>
  typeof value === "string" &&
  value.length > 0 &&
  Buffer.byteLength(value, "utf8") <= maximumBytes &&
  value.trim() === value &&
  value.normalize("NFC") === value &&
  !UNSAFE_TEXT.test(value);

const isRequestId = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 1;

/**
 * Validate and copy one review request. The copy owns a fresh, exactly sized
 * buffer, so callers may transfer it.
 */
export const parseConnectTransactionReviewRequest = (
  value: unknown,
  label = "IrohaConnect transaction review input",
): ConnectTransactionReviewRequest => {
  const fields = ownDataFields(value, [
    "payloadBytes",
    "expectedAuthority",
    "expectedNetworkId",
    "networkPrefix",
  ]);
  if (!fields) {
    throw new Error(`${label} must be an exact object.`);
  }
  const { payloadBytes, expectedAuthority, expectedNetworkId, networkPrefix } =
    fields;
  if (
    !(payloadBytes instanceof Uint8Array) ||
    payloadBytes.length < 1 ||
    payloadBytes.length > CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES
  ) {
    throw new Error(
      `${label} payloadBytes must contain 1..${CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES} bytes.`,
    );
  }
  if (!isBoundedText(expectedAuthority, 1_024)) {
    throw new Error(`${label} expectedAuthority must be bounded text.`);
  }
  if (!isBoundedText(expectedNetworkId, 128)) {
    throw new Error(`${label} expectedNetworkId must be bounded text.`);
  }
  if (
    !Number.isSafeInteger(networkPrefix) ||
    Object.is(networkPrefix, -0) ||
    (networkPrefix as number) < 0 ||
    (networkPrefix as number) > 16_383
  ) {
    throw new Error(
      `${label} networkPrefix must be an integer between 0 and 16383.`,
    );
  }
  return {
    payloadBytes: Uint8Array.from(payloadBytes),
    expectedAuthority: expectedAuthority as string,
    expectedNetworkId: expectedNetworkId as string,
    networkPrefix: networkPrefix as number,
  };
};

/** Bound a refusal reason without changing a reason that already fits. */
export const boundConnectTransactionReviewError = (error: unknown): string => {
  const text =
    error instanceof Error ? error.message : String(error ?? "Unknown error.");
  const message = text.length > 0 ? text : "Unknown error.";
  return message.length > CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS
    ? `${message.slice(0, CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS - 1)}…`
    : message;
};

/**
 * Validate a review outcome against the request it answers: a successful
 * review must be a well-formed review bound to the requested account,
 * network, payload length and hash.
 */
export const parseConnectTransactionReviewOutcome = (
  value: unknown,
  request: Pick<
    ConnectTransactionReviewRequest,
    "expectedAuthority" | "expectedNetworkId"
  > & { payloadByteLength: number },
): ConnectTransactionReviewOutcome => {
  if (
    value &&
    typeof value === "object" &&
    (value as { ok?: unknown }).ok === false
  ) {
    const fields = ownDataFields(value, ["ok", "error"]);
    if (
      !fields ||
      typeof fields.error !== "string" ||
      fields.error.length < 1 ||
      fields.error.length > CONNECT_TRANSACTION_REVIEW_MAX_ERROR_CHARACTERS
    ) {
      throw new Error("The transaction review returned a malformed refusal.");
    }
    return { ok: false, error: fields.error };
  }
  const fields = ownDataFields(value, ["ok", "review", "payloadHashHex"]);
  if (
    !fields ||
    fields.ok !== true ||
    typeof fields.payloadHashHex !== "string" ||
    !PAYLOAD_HASH_HEX.test(fields.payloadHashHex) ||
    !isConnectTransactionReview(fields.review)
  ) {
    throw new Error("The transaction review returned a malformed review.");
  }
  const review = fields.review;
  if (
    review.payloadHashHex !== fields.payloadHashHex ||
    review.authority !== request.expectedAuthority ||
    review.networkId !== request.expectedNetworkId ||
    review.payloadByteLength !== request.payloadByteLength
  ) {
    throw new Error(
      "The transaction review is not bound to the requested account, network and payload.",
    );
  }
  return { ok: true, review, payloadHashHex: fields.payloadHashHex };
};

export const parseConnectTransactionReviewWorkerRequest = (
  value: unknown,
): ConnectTransactionReviewWorkerRequest => {
  const fields = ownDataFields(value, ["protocol", "id", "request"]);
  if (
    !fields ||
    fields.protocol !== CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL ||
    !isRequestId(fields.id)
  ) {
    throw new Error("Unsupported transaction review worker request.");
  }
  return {
    protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
    id: fields.id,
    request: parseConnectTransactionReviewRequest(fields.request),
  };
};

const isTiming = (value: unknown): value is ConnectTransactionReviewTiming => {
  const fields = ownDataFields(value, ["wallMs", "threadCpuMs"]);
  return Boolean(
    fields &&
      typeof fields.wallMs === "number" &&
      Number.isFinite(fields.wallMs) &&
      fields.wallMs >= 0 &&
      (fields.threadCpuMs === null ||
        (typeof fields.threadCpuMs === "number" &&
          Number.isFinite(fields.threadCpuMs) &&
          fields.threadCpuMs >= 0)),
  );
};

/** Validate one worker reply to the request it must answer. */
export const parseConnectTransactionReviewWorkerResponse = (
  value: unknown,
  expected: { id: number; request: ConnectTransactionReviewRequest },
): ConnectTransactionReviewWorkerResponse => {
  const fields = ownDataFields(value, ["protocol", "id", "outcome", "timing"]);
  if (
    !fields ||
    fields.protocol !== CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL ||
    fields.id !== expected.id ||
    !isTiming(fields.timing)
  ) {
    throw new Error(
      "The transaction review worker sent an unexpected message.",
    );
  }
  return {
    protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
    id: expected.id,
    outcome: parseConnectTransactionReviewOutcome(fields.outcome, {
      expectedAuthority: expected.request.expectedAuthority,
      expectedNetworkId: expected.request.expectedNetworkId,
      payloadByteLength: expected.request.payloadBytes.length,
    }),
    timing: {
      wallMs: fields.timing.wallMs,
      threadCpuMs: fields.timing.threadCpuMs,
    },
  };
};
