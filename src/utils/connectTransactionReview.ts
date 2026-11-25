import { sha256 } from "@noble/hashes/sha256";
import type {
  ConnectTransactionInstructionKind,
  ConnectTransactionInstructionReview,
  ConnectTransactionReview,
  ConnectTransactionReviewField,
} from "../types/connectTransactionReview";

const MAX_INSTRUCTIONS = 64;
// A registered bond may contain up to 400 cash flows, each shown separately.
const MAX_FIELDS_PER_INSTRUCTION = 512;
const MAX_TEXT = 4_096;
/** The SDK execution-proof transaction bound; ordinary payloads are smaller. */
export const CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;
export const GAME_SETTLEMENT_WIRE_ID =
  "iroha.instruction.v1::game::SettleGameSessionV1";
const INSTRUCTION_KINDS = new Set<ConnectTransactionInstructionKind>([
  "transfer",
  "mint",
  "burn",
  "grant_permission",
  "grant",
  "settlement_atomic",
  "settlement",
  "escrow",
  "repo",
  "bond",
  "game_settlement",
  "unknown",
  "undecoded",
]);

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const hasExactKeys = (
  value: Record<string, unknown>,
  keys: readonly string[],
): boolean => {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return (
    actual.length === expected.length &&
    actual.every((key, index) => key === expected[index])
  );
};

const isBoundedText = (value: unknown, maximum = MAX_TEXT): value is string =>
  typeof value === "string" && value.length <= maximum;

const isDecimal = (value: unknown): value is string =>
  typeof value === "string" && /^(?:0|[1-9]\d{0,19})$/u.test(value);

const isReviewField = (
  value: unknown,
): value is ConnectTransactionReviewField =>
  isPlainRecord(value) &&
  hasExactKeys(value, ["label", "value"]) &&
  isBoundedText(value.label, 256) &&
  isBoundedText(value.value);

const isInstructionReview = (
  value: unknown,
): value is ConnectTransactionInstructionReview =>
  isPlainRecord(value) &&
  hasExactKeys(value, [
    "index",
    "wireId",
    "kind",
    "title",
    "fields",
    "json",
    "warning",
  ]) &&
  Number.isSafeInteger(value.index) &&
  (value.index as number) >= 1 &&
  isBoundedText(value.wireId, 256) &&
  INSTRUCTION_KINDS.has(value.kind as ConnectTransactionInstructionKind) &&
  isBoundedText(value.title, 256) &&
  Array.isArray(value.fields) &&
  value.fields.length <= MAX_FIELDS_PER_INSTRUCTION &&
  value.fields.every(isReviewField) &&
  (value.json === null || isBoundedText(value.json)) &&
  (value.warning === null || isBoundedText(value.warning, 1_024));

/** Exact structural validation for reviews crossing a process boundary. */
export const isConnectTransactionReview = (
  value: unknown,
): value is ConnectTransactionReview =>
  isPlainRecord(value) &&
  hasExactKeys(value, [
    "schema",
    "networkId",
    "authority",
    "payloadHashHex",
    "payloadByteLength",
    "creationTimeMs",
    "ttlMs",
    "executable",
    "instructions",
    "warnings",
  ]) &&
  value.schema === "iroha.wallet.connect-transaction-review.v1" &&
  isBoundedText(value.networkId, 128) &&
  isBoundedText(value.authority, 1_024) &&
  typeof value.payloadHashHex === "string" &&
  /^[0-9a-f]{64}$/u.test(value.payloadHashHex) &&
  Number.isSafeInteger(value.payloadByteLength) &&
  (value.payloadByteLength as number) >= 1 &&
  (value.payloadByteLength as number) <=
    CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES &&
  isDecimal(value.creationTimeMs) &&
  (value.ttlMs === null || isDecimal(value.ttlMs)) &&
  (value.executable === "instructions" || value.executable === "batch") &&
  Array.isArray(value.instructions) &&
  value.instructions.length >= 1 &&
  value.instructions.length <= MAX_INSTRUCTIONS &&
  value.instructions.every(isInstructionReview) &&
  Array.isArray(value.warnings) &&
  value.warnings.length <= MAX_INSTRUCTIONS &&
  value.warnings.every((warning) => isBoundedText(warning, 1_200));

/**
 * The only review admitted through the execution-request frame corridor: one
 * dedicated native game settlement, decoded and bound by the SDK inspector.
 */
export const isExecutionRequestTransactionReview = (
  review: ConnectTransactionReview,
): boolean =>
  review.executable === "instructions" &&
  review.instructions.length === 1 &&
  review.instructions[0]!.kind === "game_settlement" &&
  review.instructions[0]!.wireId === GAME_SETTLEMENT_WIRE_ID &&
  review.instructions[0]!.warning === null;

const canonicalJson = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
};

/**
 * SHA-256 over the canonical JSON of a complete review. The wallet re-derives
 * the review from the exact payload bytes at approval and signs only if this
 * digest is unchanged, so every displayed field, the network, the signer and
 * the payload hash are bound together.
 */
export const connectTransactionReviewDigestHex = (
  review: ConnectTransactionReview,
): string =>
  Array.from(sha256(new TextEncoder().encode(canonicalJson(review))), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/**
 * Plain-text lines for an approval surface. Every instruction is listed; no
 * instruction is summarized away.
 */
export const formatConnectTransactionReviewLines = (
  review: ConnectTransactionReview,
): string[] => {
  const lines = [
    `Network: ${review.networkId}`,
    `Signer: ${review.authority}`,
    `Payload hash to sign: ${review.payloadHashHex}`,
    `Payload: ${review.payloadByteLength} bytes, ${review.executable}, TTL ${review.ttlMs ?? "none"} ms`,
    `Review digest: ${connectTransactionReviewDigestHex(review)}`,
    `Instructions (${review.instructions.length}):`,
  ];
  for (const instruction of review.instructions) {
    lines.push(
      `${instruction.index}. ${instruction.title} [${instruction.wireId}]`,
    );
    for (const entry of instruction.fields) {
      lines.push(`   ${entry.label}: ${entry.value}`);
    }
    if (instruction.kind === "unknown" && instruction.json) {
      lines.push(`   JSON: ${instruction.json}`);
    }
    if (instruction.warning) {
      lines.push(`   WARNING: ${instruction.warning}`);
    }
  }
  return lines;
};

export interface ConnectTransactionReviewRow {
  label: string;
  value: string;
  monospace?: boolean;
  warning?: boolean;
}

/** Modal rows: one per instruction, listing every rendered field. */
export const connectTransactionReviewRows = (
  review: ConnectTransactionReview,
): ConnectTransactionReviewRow[] => [
  {
    label: "Payload hash to sign",
    value: review.payloadHashHex,
    monospace: true,
  },
  {
    label: "Payload",
    value: `${review.payloadByteLength} bytes · ${review.executable} · TTL ${review.ttlMs ?? "none"} ms`,
  },
  ...review.instructions.flatMap((instruction) =>
    instruction.kind === "game_settlement"
      ? gameSettlementRows(instruction)
      : [instructionRow(instruction)],
  ),
  ...review.warnings.map((warning) => ({
    label: "Warning",
    value: warning,
    warning: true,
  })),
];

const MONOSPACE_GAME_SETTLEMENT_FIELDS = new Set([
  "Game session",
  "Execution profile",
  "Outcome commitment",
  "Manifest commitment",
  "Admission commitment",
  "Fee payer",
  "Fee asset",
]);

/** A game settlement shows each bound field on its own row. */
const gameSettlementRows = (
  instruction: ConnectTransactionInstructionReview,
): ConnectTransactionReviewRow[] => [
  {
    label: `${instruction.index}. ${instruction.title}`,
    value: `Wire ID: ${instruction.wireId}`,
    monospace: true,
  },
  ...instruction.fields.map((entry) => ({
    label: entry.label,
    value: entry.value,
    monospace: MONOSPACE_GAME_SETTLEMENT_FIELDS.has(entry.label),
  })),
];

const instructionRow = (
  instruction: ConnectTransactionInstructionReview,
): ConnectTransactionReviewRow => ({
  label: `${instruction.index}. ${instruction.title}`,
  value: [
    ...instruction.fields.map((entry) => `${entry.label}: ${entry.value}`),
    `Wire ID: ${instruction.wireId}`,
    ...(instruction.kind === "unknown" && instruction.json
      ? [`JSON: ${instruction.json}`]
      : []),
  ].join("\n"),
  monospace: true,
});
