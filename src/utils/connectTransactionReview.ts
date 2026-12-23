import { sha256 } from "@noble/hashes/sha256";
import { z } from "zod";
import type { ConnectTransactionReview } from "../types/connectTransactionReview";

/**
 * The SDK execution-proof transaction bound. Ordinary payloads arrive in
 * frames under the 512 KiB relay ceiling; only a reviewed game settlement may
 * use the execution-request corridor up to this size.
 */
export const CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;

// Zod 4 compiles object schemas with `new Function` unless told not to. The
// wallet's CSP forbids that, and review validation must not generate code.
z.config({ jitless: true });

const decimal = z.string().regex(/^(?:0|[1-9]\d{0,19})$/u);
const field = z
  .object({
    label: z.string().max(512),
    value: z.string().max(512),
  })
  .strict();
const instruction = z
  .object({
    index: z.number().int().min(1).max(64),
    kind: z.enum([
      "transfer",
      "mint",
      "burn",
      "grant_permission",
      "settlement_atomic",
      "settlement",
      "escrow",
      "repo",
      "bond",
      "game_settlement",
      "unknown",
      "undecoded",
    ]),
    title: z.string().max(512),
    fields: z.array(field).max(512),
    json: z
      .string()
      .max(16 * 1024)
      .nullable(),
  })
  .strict();
const feePayment = z
  .object({
    payer: z.enum(["authority", "sponsor"]).nullable(),
    sponsorProgram: z.string().max(512).nullable(),
    gasLimit: decimal.nullable(),
    chargeLimits: z
      .array(
        z
          .object({
            kind: z.enum(["nexus", "pipeline_gas"]).nullable(),
            assetDefinitionId: z.string().max(512),
            maxAmount: z.string().max(512),
          })
          .strict(),
      )
      .max(512),
  })
  .strict();
const reviewSchema: z.ZodType<ConnectTransactionReview> = z
  .object({
    schema: z.literal("iroha.connect-transaction-review.v1"),
    networkId: z.string().max(128),
    authority: z.string().max(1024),
    payloadHashHex: z.string().regex(/^[0-9a-f]{64}$/u),
    payloadByteLength: z
      .number()
      .int()
      .positive()
      .max(CONNECT_TRANSACTION_REVIEW_MAX_PAYLOAD_BYTES),
    creationTimeMs: decimal,
    ttlMs: decimal.nullable(),
    feePayment,
    metadata: z.string().max(16 * 1024),
    instructions: z.array(instruction).min(1).max(64),
    warnings: z.array(z.string().max(1200)).max(64),
  })
  .strict();

export const isConnectTransactionReview = (
  value: unknown,
): value is ConnectTransactionReview => reviewSchema.safeParse(value).success;

/**
 * The only review admitted through the execution-request frame corridor: one
 * game settlement the SDK reviewed as such, with no review warning.
 */
export const isExecutionRequestTransactionReview = (
  review: ConnectTransactionReview,
): boolean =>
  review.instructions.length === 1 &&
  review.instructions[0]!.kind === "game_settlement" &&
  review.warnings.length === 0;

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

export interface ConnectTransactionReviewRow {
  label: string;
  value: string;
  monospace?: boolean;
  warning?: boolean;
}

type ReviewInstruction = ConnectTransactionReview["instructions"][number];

const MONOSPACE_GAME_SETTLEMENT_FIELDS = new Set([
  "Game session",
  "Execution profile",
  "Outcome commitment",
]);

/** A game settlement shows each reviewed term on its own row. */
const gameSettlementRows = (
  instruction: ReviewInstruction,
): ConnectTransactionReviewRow[] => [
  {
    label: `${instruction.index}. ${instruction.title}`,
    value: "Game settlement",
  },
  ...instruction.fields.map((entry) => ({
    label: entry.label,
    value: entry.value,
    monospace: MONOSPACE_GAME_SETTLEMENT_FIELDS.has(entry.label),
  })),
];

const instructionRow = (
  instruction: ReviewInstruction,
): ConnectTransactionReviewRow => ({
  label: `${instruction.index}. ${instruction.title}`,
  value: [
    ...instruction.fields.map((entry) => `${entry.label}: ${entry.value}`),
    ...(instruction.json &&
    (instruction.kind === "unknown" || !instruction.fields.length)
      ? [instruction.json]
      : []),
  ].join("\n"),
  monospace: true,
});

export const connectTransactionReviewRows = (
  review: ConnectTransactionReview,
): ConnectTransactionReviewRow[] => [
  {
    label: "Payload hash to sign",
    value: review.payloadHashHex,
    monospace: true,
  },
  {
    label: "Review digest",
    value: connectTransactionReviewDigestHex(review),
    monospace: true,
  },
  {
    label: "Payload",
    value: `${review.payloadByteLength} bytes · TTL ${review.ttlMs ?? "none"} ms`,
  },
  {
    label: "Fee payer",
    value:
      review.feePayment.sponsorProgram ?? review.feePayment.payer ?? "none",
  },
  ...(review.feePayment.gasLimit === null
    ? []
    : [{ label: "Gas limit", value: review.feePayment.gasLimit }]),
  ...review.feePayment.chargeLimits.map((limit) => ({
    label: "Fee limit",
    value: `${limit.maxAmount} ${limit.assetDefinitionId} (${limit.kind ?? "unspecified"})`,
  })),
  { label: "Metadata", value: review.metadata },
  ...review.instructions.flatMap((instruction) =>
    instruction.kind === "game_settlement"
      ? gameSettlementRows(instruction)
      : [instructionRow(instruction)],
  ),
  ...review.warnings.map((value) => ({
    label: "Warning",
    value,
    warning: true,
  })),
];

/**
 * Plain-text lines for the native approval dialog: the same rows the renderer
 * shows, including the review digest the wallet re-checks before signing.
 */
export const formatConnectTransactionReviewLines = (
  review: ConnectTransactionReview,
): string[] =>
  connectTransactionReviewRows(review).map(
    (row) => `${row.label}: ${row.value}`,
  );
