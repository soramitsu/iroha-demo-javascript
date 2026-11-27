const CANONICAL_HASH_HEX = /^[0-9a-f]{64}$/u;
const PIPELINE_STATUS_KINDS = new Set([
  "Queued",
  "Approved",
  "Committed",
  "Applied",
  "Rejected",
  "Expired",
]);
const TERMINAL_FAILURE_KINDS = new Set(["Rejected", "Expired"]);

type JsonRecord = Record<string, unknown>;

const hasOwn = (value: JsonRecord, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

export type TransactionFinalityProof = {
  status: "finalized";
  transactionHash: string;
  blockHeight: number;
  blockHash: string;
  finalizedBlockHeight: number;
};

export type ParsedPipelineStatus = {
  kind: string;
  resolvedFrom: string;
  blockHeight: number | null;
  payload: JsonRecord;
};

export type FinalizedTransactionEvidence = {
  proof: TransactionFinalityProof;
  statusPayload: JsonRecord;
  transactionPayload: JsonRecord;
};

export class TransactionFinalityIntegrityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransactionFinalityIntegrityError";
  }
}

export class TransactionFinalityTerminalError extends Error {
  readonly statusKind: string;
  readonly payload: unknown;

  constructor(hashHex: string, statusKind: string, payload: unknown) {
    super(
      `Transaction ${hashHex} reached terminal ${statusKind} before finalized success.`,
    );
    this.name = "TransactionFinalityTerminalError";
    this.statusKind = statusKind;
    this.payload = payload;
  }
}

class TransactionFinalityPendingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransactionFinalityPendingError";
  }
}

const requireRecord = (value: unknown, label: string): JsonRecord => {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (Object.getPrototypeOf(value) !== Object.prototype &&
      Object.getPrototypeOf(value) !== null)
  ) {
    throw new TransactionFinalityIntegrityError(`${label} must be an object.`);
  }
  return value as JsonRecord;
};

const requireExactKeys = (
  value: JsonRecord,
  expectedKeys: readonly string[],
  label: string,
): void => {
  const actualKeys = Object.keys(value);
  if (
    actualKeys.length !== expectedKeys.length ||
    expectedKeys.some((key) => !hasOwn(value, key))
  ) {
    throw new TransactionFinalityIntegrityError(
      `${label} must contain exactly: ${expectedKeys.join(", ")}.`,
    );
  }
};

const requireString = (value: unknown, label: string): string => {
  if (typeof value !== "string") {
    throw new TransactionFinalityIntegrityError(`${label} must be a string.`);
  }
  return value;
};

const requireJsonValue = (value: unknown, label: string): void => {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new TransactionFinalityIntegrityError(
        `${label} must be a finite JSON number.`,
      );
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      requireJsonValue(entry, `${label}[${index}]`),
    );
    return;
  }
  const record = requireRecord(value, label);
  for (const [key, entry] of Object.entries(record)) {
    requireJsonValue(entry, `${label}.${key}`);
  }
};

const requireCanonicalHash = (value: unknown, label: string): string => {
  if (
    typeof value !== "string" ||
    value.length !== 64 ||
    !CANONICAL_HASH_HEX.test(value)
  ) {
    throw new TransactionFinalityIntegrityError(
      `${label} must be a canonical lowercase 32-byte hash.`,
    );
  }
  return value;
};

const requirePositiveSafeInteger = (value: unknown, label: string): number => {
  if (!Number.isSafeInteger(value) || (value as number) < 1) {
    throw new TransactionFinalityIntegrityError(
      `${label} must be a positive safe integer.`,
    );
  }
  return value as number;
};

const requireNonNegativeSafeInteger = (
  value: unknown,
  label: string,
): number => {
  if (!Number.isSafeInteger(value) || (value as number) < 0) {
    throw new TransactionFinalityIntegrityError(
      `${label} must be a non-negative safe integer.`,
    );
  }
  return value as number;
};

const normalizeExpectedHash = (value: string): string => {
  if (value.length !== 64 || !CANONICAL_HASH_HEX.test(value)) {
    throw new TransactionFinalityIntegrityError(
      "Expected transaction hash must be a canonical lowercase 32-byte hash.",
    );
  }
  return value;
};

/** Decode only the current typed Hash JSON wire literal into its explicit digest projection. */
export const explorerHashHex = (value: unknown, label: string): string => {
  const match =
    typeof value === "string"
      ? /^hash:([0-9A-F]{64})#([0-9A-F]{4})$/u.exec(value)
      : null;
  if (
    !match ||
    match[0] !== value ||
    (Number.parseInt(match[1].slice(-2), 16) & 1) !== 1
  ) {
    throw new TransactionFinalityIntegrityError(
      `${label} must be a canonical marked Iroha Hash literal.`,
    );
  }
  // Native Hash::FastJsonWrite uses CRC16-CCITT-FALSE over this exact tag/body.
  let crc = 0xffff;
  for (const byte of Buffer.from(`hash:${match[1]}`, "ascii")) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        (crc & 0x8000) !== 0
          ? ((crc << 1) ^ 0x1021) & 0xffff
          : (crc << 1) & 0xffff;
    }
  }
  if (crc.toString(16).toUpperCase().padStart(4, "0") !== match[2]) {
    throw new TransactionFinalityIntegrityError(
      `${label} has an invalid Hash checksum.`,
    );
  }
  return match[1].toLowerCase();
};

const requireNullableExplorerHash = (value: unknown, label: string): void => {
  if (value !== null) explorerHashHex(value, label);
};

const requireExplorerDuration = (value: unknown, label: string): void => {
  const duration = requireRecord(value, label);
  requireExactKeys(duration, ["ms"], label);
  requireNonNegativeSafeInteger(duration.ms, `${label}.ms`);
};

const requireNullableExplorerDuration = (
  value: unknown,
  label: string,
): void => {
  if (value !== null) {
    requireExplorerDuration(value, label);
  }
};

export const assertExplorerTransactionDetail = (value: unknown): JsonRecord => {
  const transaction = requireRecord(value, "Explorer transaction");
  requireExactKeys(
    transaction,
    [
      "authority",
      "hash",
      "block",
      "created_at",
      "executable",
      "status",
      "rejection_reason",
      "executable_payload",
      "metadata",
      "nonce",
      "signature",
      "time_to_live",
    ],
    "Explorer transaction",
  );
  requireString(transaction.authority, "Explorer transaction.authority");
  explorerHashHex(transaction.hash, "Explorer transaction.hash");
  requirePositiveSafeInteger(transaction.block, "Explorer transaction.block");
  requireString(transaction.created_at, "Explorer transaction.created_at");
  requireString(transaction.executable, "Explorer transaction.executable");
  requireString(transaction.status, "Explorer transaction.status");
  if (transaction.rejection_reason !== null) {
    const rejection = requireRecord(
      transaction.rejection_reason,
      "Explorer transaction.rejection_reason",
    );
    requireExactKeys(
      rejection,
      ["reason", "message"],
      "Explorer transaction.rejection_reason",
    );
    requireString(
      rejection.reason,
      "Explorer transaction.rejection_reason.reason",
    );
    requireString(
      rejection.message,
      "Explorer transaction.rejection_reason.message",
    );
  }
  requireJsonValue(
    transaction.executable_payload,
    "Explorer transaction.executable_payload",
  );
  requireJsonValue(transaction.metadata, "Explorer transaction.metadata");
  if (transaction.nonce !== null) {
    requireNonNegativeSafeInteger(
      transaction.nonce,
      "Explorer transaction.nonce",
    );
  }
  requireString(transaction.signature, "Explorer transaction.signature");
  requireNullableExplorerDuration(
    transaction.time_to_live,
    "Explorer transaction.time_to_live",
  );
  return transaction;
};

export const extractExplorerTransactionRejectionReason = (
  value: unknown,
): string | null => {
  const transaction = assertExplorerTransactionDetail(value);
  if (transaction.rejection_reason === null) {
    return null;
  }
  return requireString(
    requireRecord(
      transaction.rejection_reason,
      "Explorer transaction.rejection_reason",
    ).message,
    "Explorer transaction.rejection_reason.message",
  );
};

const assertExplorerBlock = (value: unknown): JsonRecord => {
  const block = requireRecord(value, "Explorer block");
  requireExactKeys(
    block,
    [
      "hash",
      "height",
      "created_at",
      "prev_block_hash",
      "transactions_hash",
      "transactions_rejected",
      "transactions_total",
    ],
    "Explorer block",
  );
  explorerHashHex(block.hash, "Explorer block.hash");
  requirePositiveSafeInteger(block.height, "Explorer block.height");
  requireString(block.created_at, "Explorer block.created_at");
  requireNullableExplorerHash(
    block.prev_block_hash,
    "Explorer block.prev_block_hash",
  );
  requireNullableExplorerHash(
    block.transactions_hash,
    "Explorer block.transactions_hash",
  );
  requireNonNegativeSafeInteger(
    block.transactions_rejected,
    "Explorer block.transactions_rejected",
  );
  requireNonNegativeSafeInteger(
    block.transactions_total,
    "Explorer block.transactions_total",
  );
  return block;
};

export const assertTransactionFinalityProof = (
  value: unknown,
  expectedHashHex: string,
): TransactionFinalityProof => {
  const expectedHash = normalizeExpectedHash(expectedHashHex);
  const proof = requireRecord(value, "Transaction finality proof");
  requireExactKeys(
    proof,
    [
      "status",
      "transactionHash",
      "blockHeight",
      "blockHash",
      "finalizedBlockHeight",
    ],
    "Transaction finality proof",
  );
  if (proof.status !== "finalized") {
    throw new TransactionFinalityIntegrityError(
      "Transaction finality proof.status must be finalized.",
    );
  }
  const transactionHash = requireCanonicalHash(
    proof.transactionHash,
    "Transaction finality proof.transactionHash",
  );
  if (transactionHash !== expectedHash) {
    throw new TransactionFinalityIntegrityError(
      "Transaction finality proof hash does not match the submitted transaction.",
    );
  }
  const blockHeight = requirePositiveSafeInteger(
    proof.blockHeight,
    "Transaction finality proof.blockHeight",
  );
  const blockHash = requireCanonicalHash(
    proof.blockHash,
    "Transaction finality proof.blockHash",
  );
  const finalizedBlockHeight = requireNonNegativeSafeInteger(
    proof.finalizedBlockHeight,
    "Transaction finality proof.finalizedBlockHeight",
  );
  if (finalizedBlockHeight < blockHeight) {
    throw new TransactionFinalityIntegrityError(
      "Transaction finality proof does not cover its transaction block.",
    );
  }
  return {
    status: "finalized",
    transactionHash,
    blockHeight,
    blockHash,
    finalizedBlockHeight,
  };
};

export const parseGlobalPipelineStatus = (
  payload: unknown,
  expectedHashHex: string,
): ParsedPipelineStatus => {
  const expectedHash = normalizeExpectedHash(expectedHashHex);
  const record = requireRecord(payload, "Global pipeline status");
  requireExactKeys(
    record,
    ["hash", "status", "scope", "resolved_from"],
    "Global pipeline status",
  );
  const hash = requireCanonicalHash(record.hash, "Global pipeline status.hash");
  if (hash !== expectedHash) {
    throw new TransactionFinalityIntegrityError(
      "Global pipeline status hash does not match the submitted transaction.",
    );
  }
  if (record.scope !== "global") {
    throw new TransactionFinalityIntegrityError(
      "Transaction finality requires an exact global pipeline status response.",
    );
  }
  if (
    record.resolved_from !== "queue" &&
    record.resolved_from !== "cache" &&
    record.resolved_from !== "state"
  ) {
    throw new TransactionFinalityIntegrityError(
      "Global pipeline status.resolved_from is not a first-release source.",
    );
  }
  const status = requireRecord(record.status, "Global pipeline status.status");
  requireExactKeys(
    status,
    hasOwn(status, "block_height") ? ["kind", "block_height"] : ["kind"],
    "Global pipeline status.status",
  );
  if (
    typeof status.kind !== "string" ||
    !PIPELINE_STATUS_KINDS.has(status.kind)
  ) {
    throw new TransactionFinalityIntegrityError(
      "Global pipeline status kind is not a first-release status.",
    );
  }
  const blockHeight = hasOwn(status, "block_height")
    ? requirePositiveSafeInteger(
        status.block_height,
        "Global pipeline status.status.block_height",
      )
    : null;
  if (status.kind === "Applied") {
    if (record.resolved_from !== "state") {
      throw new TransactionFinalityIntegrityError(
        "Applied transaction status must be resolved from authoritative global state.",
      );
    }
    if (blockHeight === null) {
      throw new TransactionFinalityIntegrityError(
        "Applied transaction status must identify its containing block height.",
      );
    }
  }
  return {
    kind: status.kind,
    resolvedFrom: record.resolved_from,
    blockHeight,
    payload: record,
  };
};

export const assertFinalizedTransactionEvidence = (input: {
  expectedHashHex: string;
  appliedStatus: ParsedPipelineStatus;
  confirmationStatus: ParsedPipelineStatus;
  transactionPayload: unknown;
  blockPayload: unknown;
  confirmationBlockPayload: unknown;
}): TransactionFinalityProof => {
  const expectedHash = normalizeExpectedHash(input.expectedHashHex);
  if (
    input.appliedStatus.kind !== "Applied" ||
    input.appliedStatus.resolvedFrom !== "state" ||
    input.appliedStatus.blockHeight === null
  ) {
    throw new TransactionFinalityIntegrityError(
      "Initial status does not prove authoritative Applied state.",
    );
  }
  if (
    input.confirmationStatus.kind !== "Applied" ||
    input.confirmationStatus.resolvedFrom !== "state" ||
    input.confirmationStatus.blockHeight === null
  ) {
    throw new TransactionFinalityPendingError(
      "Authoritative Applied status was not stable across the finality evidence read.",
    );
  }
  if (
    input.confirmationStatus.blockHeight !== input.appliedStatus.blockHeight
  ) {
    throw new TransactionFinalityIntegrityError(
      "The transaction block height changed across authoritative status reads.",
    );
  }
  const blockHeight = input.appliedStatus.blockHeight;

  const transaction = assertExplorerTransactionDetail(input.transactionPayload);
  const transactionHash = explorerHashHex(
    transaction.hash,
    "Explorer transaction.hash",
  );
  if (transactionHash !== expectedHash) {
    throw new TransactionFinalityIntegrityError(
      "Explorer transaction hash does not match the submitted transaction.",
    );
  }
  const transactionBlockHeight = requirePositiveSafeInteger(
    transaction.block,
    "Explorer transaction.block",
  );
  if (transactionBlockHeight !== blockHeight) {
    throw new TransactionFinalityIntegrityError(
      "Explorer transaction block does not match authoritative Applied state.",
    );
  }
  if (transaction.status !== "Committed") {
    throw new TransactionFinalityIntegrityError(
      "Explorer transaction is not a successful committed transaction.",
    );
  }
  if (transaction.rejection_reason !== null) {
    throw new TransactionFinalityIntegrityError(
      "A committed explorer transaction must not carry a rejection reason.",
    );
  }

  const block = assertExplorerBlock(input.blockPayload);
  const blockHash = explorerHashHex(block.hash, "Explorer block.hash");
  const indexedBlockHeight = requirePositiveSafeInteger(
    block.height,
    "Explorer block.height",
  );
  if (indexedBlockHeight !== blockHeight) {
    throw new TransactionFinalityIntegrityError(
      "Explorer block height does not match the transaction block.",
    );
  }
  const transactionsTotal = requireNonNegativeSafeInteger(
    block.transactions_total,
    "Explorer block.transactions_total",
  );
  if (transactionsTotal < 1) {
    throw new TransactionFinalityIntegrityError(
      "The transaction block reports no external transactions.",
    );
  }
  explorerHashHex(block.transactions_hash, "Explorer block.transactions_hash");

  const confirmationBlock = assertExplorerBlock(input.confirmationBlockPayload);
  if (Object.keys(block).some((key) => confirmationBlock[key] !== block[key])) {
    throw new TransactionFinalityIntegrityError(
      "The transaction block changed across authoritative Applied confirmations.",
    );
  }
  // The current SDK's global, state-resolved Applied contract is the finality
  // authority. Bind it to this exact transaction and an unchanged containing
  // block. Global metrics require a genesis-only ledger-reader permission and
  // are neither necessary for this contract nor an independent finality proof.
  // This result reports the peer's confirmed transaction height, not its tip or
  // a locally authenticated consensus certificate.
  const finalizedBlockHeight = blockHeight;

  return {
    status: "finalized",
    transactionHash: expectedHash,
    blockHeight,
    blockHash,
    finalizedBlockHeight,
  };
};

export const waitForFinalizedTransaction = async (input: {
  hashHex: string;
  timeoutMs: number;
  intervalMs: number;
  getGlobalStatus: () => Promise<unknown>;
  getExplorerTransaction: () => Promise<unknown>;
  getExplorerBlock: (blockHeight: number) => Promise<unknown>;
  wait: (delayMs: number) => Promise<void>;
  now?: () => number;
  buildTerminalFailure?: (
    statusKind: string,
    payload: unknown,
  ) => Promise<Error>;
}): Promise<FinalizedTransactionEvidence> => {
  const hashHex = normalizeExpectedHash(input.hashHex);
  if (!Number.isSafeInteger(input.timeoutMs) || input.timeoutMs < 1) {
    throw new Error("Transaction finality timeout must be positive.");
  }
  if (!Number.isSafeInteger(input.intervalMs) || input.intervalMs < 0) {
    throw new Error("Transaction finality interval must be non-negative.");
  }
  const now = input.now ?? Date.now;
  const deadline = now() + input.timeoutMs;
  let lastStatusKind: string | null = null;
  let lastEvidenceError: unknown = null;

  while (now() <= deadline) {
    let status: ParsedPipelineStatus | null = null;
    try {
      const statusPayload = await input.getGlobalStatus();
      if (statusPayload !== null && statusPayload !== undefined) {
        status = parseGlobalPipelineStatus(statusPayload, hashHex);
        lastStatusKind = status.kind;
      }
    } catch (error) {
      if (error instanceof TransactionFinalityIntegrityError) {
        throw error;
      }
      lastEvidenceError = error;
    }

    if (status && TERMINAL_FAILURE_KINDS.has(status.kind)) {
      if (input.buildTerminalFailure) {
        throw await input.buildTerminalFailure(status.kind, status.payload);
      }
      throw new TransactionFinalityTerminalError(
        hashHex,
        status.kind,
        status.payload,
      );
    }

    if (status?.kind === "Applied" && status.blockHeight !== null) {
      try {
        const [transactionPayload, blockPayload] = await Promise.all([
          input.getExplorerTransaction(),
          input.getExplorerBlock(status.blockHeight),
        ]);
        const confirmationPayload = await input.getGlobalStatus();
        if (confirmationPayload === null || confirmationPayload === undefined) {
          throw new TransactionFinalityPendingError(
            "Global Applied confirmation temporarily disappeared.",
          );
        }
        const confirmationStatus = parseGlobalPipelineStatus(
          confirmationPayload,
          hashHex,
        );
        if (TERMINAL_FAILURE_KINDS.has(confirmationStatus.kind)) {
          throw new TransactionFinalityTerminalError(
            hashHex,
            confirmationStatus.kind,
            confirmationStatus.payload,
          );
        }
        const confirmationBlockPayload = await input.getExplorerBlock(
          status.blockHeight,
        );
        const proof = assertFinalizedTransactionEvidence({
          expectedHashHex: hashHex,
          appliedStatus: status,
          confirmationStatus,
          transactionPayload,
          blockPayload,
          confirmationBlockPayload,
        });
        return {
          proof,
          statusPayload: confirmationStatus.payload,
          transactionPayload: requireRecord(
            transactionPayload,
            "Explorer transaction",
          ),
        };
      } catch (error) {
        if (error instanceof TransactionFinalityTerminalError) {
          if (input.buildTerminalFailure) {
            throw await input.buildTerminalFailure(
              error.statusKind,
              error.payload,
            );
          }
          throw error;
        }
        if (error instanceof TransactionFinalityIntegrityError) {
          throw error;
        }
        lastEvidenceError = error;
      }
    }

    const remainingMs = deadline - now();
    if (remainingMs <= 0) {
      break;
    }
    await input.wait(Math.min(input.intervalMs, remainingMs));
  }

  const seconds = Math.trunc(input.timeoutMs / 1000);
  const evidenceDetail =
    lastEvidenceError instanceof Error && lastEvidenceError.message
      ? ` Last evidence error: ${lastEvidenceError.message}`
      : "";
  throw new Error(
    lastStatusKind
      ? `Transaction ${hashHex} stayed in ${lastStatusKind} and was not proven in a finalized block within ${seconds} seconds.${evidenceDetail}`
      : `Transaction ${hashHex} was not proven in a finalized block within ${seconds} seconds.${evidenceDetail}`,
  );
};
