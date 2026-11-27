import { Buffer } from "node:buffer";
import { blake2b } from "@noble/hashes/blake2b";
import { NetworkId } from "@iroha/iroha-js/canonical-request";
import * as transactionCodec from "@iroha/iroha-js/transaction-codec";
import {
  getInstalledIrohaJsNativeBinding,
  installGlobalIrohaJsNativeBinding,
} from "./irohaJsNativeDir";
import { parseStrictJson } from "./secureBoundedJson";
import type {
  ConnectTransactionInstructionReview,
  ConnectTransactionReview,
  ConnectTransactionReviewField,
} from "../src/types/connectTransactionReview";

export type {
  ConnectTransactionInstructionReview,
  ConnectTransactionReview,
  ConnectTransactionReviewField,
} from "../src/types/connectTransactionReview";

/**
 * Human-readable review of one IrohaConnect `SignRequestTx`.
 *
 * The app sends the canonical unsigned transaction payload bytes produced by
 * the SDK's `buildTransactionPayload`. Iroha verifies transaction signatures
 * over `HashOf<TransactionPayload>` (BLAKE2b-256 of the payload bytes with the
 * least-significant bit of the last byte set), so the wallet:
 *
 * 1. decodes and validates the payload with the SDK codec, binding its
 *    authority to the paired account and its NetworkId to the session;
 * 2. decodes every instruction with the native Norito decoder and renders it;
 * 3. signs only the payload hash, after the user approves the rendered review.
 */

export const CONNECT_TRANSACTION_REVIEW_SCHEMA =
  "iroha.wallet.connect-transaction-review.v1";
export const CONNECT_TRANSACTION_MAX_INSTRUCTIONS = 64;
const MAX_JSON_PREVIEW_CHARACTERS = 4_096;
const MAX_FIELD_VALUE_CHARACTERS = 512;
const MAX_UNDECODED_PREVIEW_BYTES = 48;
const EXECUTABLE_INSTRUCTIONS = 0;
const EXECUTABLE_BATCH = 4;

type PayloadBindings = {
  networkId: Uint8Array;
  creationTimeMs: bigint;
  ttlMs: bigint | null;
  executableArchive: Uint8Array;
};

export type ConnectTransactionDecoder = {
  /** Validate the canonical outer payload and bind its authority. */
  inspectPayload(
    payloadBytes: Uint8Array,
    expectedAuthority: string,
    networkPrefix: number,
  ): PayloadBindings;
  /** Decode one compact `InstructionBox` archive into its JSON contract. */
  decodeInstructionArchive(archive: Uint8Array, networkPrefix: number): string;
  /**
   * SDK-owned typed inspection of a canonical transaction whose only
   * instruction is `SettleGameSessionV1`: payload bounds, authority, network,
   * QueuePlanSynced admission, canonical settlement round trip, the proof
   * statement's network/session/outcome-commitment bindings and the typed fee.
   */
  inspectGameSettlement?(
    payloadBytes: Uint8Array,
    constraints: {
      expectedAuthority: string;
      expectedNetworkId: string;
      networkPrefix: number;
    },
  ): unknown;
};

const GAME_SETTLEMENT_WIRE_ID =
  "iroha.instruction.v1::game::SettleGameSessionV1";
const GAME_EXECUTION_WIRE_IDS = new Set([
  GAME_SETTLEMENT_WIRE_ID,
  "iroha.instruction.v1::game::VerifyExecutionProofV1",
]);

const sdkInspectGameSettlement = (): NonNullable<
  ConnectTransactionDecoder["inspectGameSettlement"]
> => {
  const candidate = (
    transactionCodec as unknown as {
      inspectGameSettlementTransactionPayloadV1?: unknown;
    }
  ).inspectGameSettlementTransactionPayloadV1;
  if (typeof candidate !== "function") {
    throw new Error(
      "The selected @iroha/iroha-js SDK cannot review native game settlements (inspectGameSettlementTransactionPayloadV1 is unavailable).",
    );
  }
  return candidate as NonNullable<
    ConnectTransactionDecoder["inspectGameSettlement"]
  >;
};

const sdkInspectPayload = (): ConnectTransactionDecoder["inspectPayload"] => {
  const candidate = (
    transactionCodec as unknown as {
      inspectCanonicalTransactionPayloadBindings?: unknown;
    }
  ).inspectCanonicalTransactionPayloadBindings;
  if (typeof candidate !== "function") {
    throw new Error(
      "The selected @iroha/iroha-js SDK does not expose inspectCanonicalTransactionPayloadBindings.",
    );
  }
  return candidate as ConnectTransactionDecoder["inspectPayload"];
};

const nativeDecodeInstructionArchive = (
  archive: Uint8Array,
  networkPrefix: number,
): string => {
  const native =
    getInstalledIrohaJsNativeBinding() ??
    installGlobalIrohaJsNativeBinding(import.meta.url);
  const decode = native?.noritoDecodeInstructionBoxArchive;
  if (typeof decode !== "function") {
    throw new Error(
      "The Iroha native binding does not expose noritoDecodeInstructionBoxArchive.",
    );
  }
  const json = decode(Buffer.from(archive), networkPrefix);
  if (typeof json !== "string") {
    throw new Error("Native instruction decoder returned a non-string value.");
  }
  return json;
};

export const defaultConnectTransactionDecoder =
  (): ConnectTransactionDecoder => ({
    inspectPayload: (payloadBytes, expectedAuthority, networkPrefix) =>
      sdkInspectPayload()(payloadBytes, expectedAuthority, networkPrefix),
    decodeInstructionArchive: nativeDecodeInstructionArchive,
    inspectGameSettlement: (payloadBytes, constraints) =>
      sdkInspectGameSettlement()(payloadBytes, constraints),
  });

/** Iroha `HashOf<TransactionPayload>`: BLAKE2b-256 with the low bit set. */
export const irohaTransactionPayloadHash = (
  payloadBytes: Uint8Array,
): Uint8Array => {
  const digest = blake2b(new Uint8Array(payloadBytes), { dkLen: 32 });
  digest[digest.length - 1] |= 1;
  return digest;
};

class ArchiveReader {
  #offset = 0;
  constructor(
    private readonly bytes: Uint8Array,
    private readonly label: string,
  ) {}

  #take(length: number, field: string): Uint8Array {
    if (
      !Number.isSafeInteger(length) ||
      length < 0 ||
      this.#offset + length > this.bytes.length
    ) {
      throw new Error(`${this.label}.${field} is truncated.`);
    }
    const value = this.bytes.subarray(this.#offset, this.#offset + length);
    this.#offset += length;
    return value;
  }

  u32(field: string): number {
    return Buffer.from(this.#take(4, field)).readUInt32LE(0);
  }

  u64(field: string): bigint {
    return Buffer.from(this.#take(8, field)).readBigUInt64LE(0);
  }

  compactLength(field: string): number {
    let value = 0n;
    let shift = 0n;
    const start = this.#offset;
    for (let index = 0; index < 10; index += 1) {
      const byte = this.#take(1, field)[0]!;
      value |= BigInt(byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) {
        const consumed = this.#offset - start;
        let canonicalLength = 1;
        for (let rest = value >> 7n; rest > 0n; rest >>= 7n) {
          canonicalLength += 1;
        }
        if (consumed !== canonicalLength || value > 1n << 32n) {
          throw new Error(
            `${this.label}.${field} uses a noncanonical length prefix.`,
          );
        }
        return Number(value);
      }
      shift += 7n;
    }
    throw new Error(`${this.label}.${field} length prefix is invalid.`);
  }

  field(field: string): Uint8Array {
    return this.#take(this.compactLength(field), field);
  }

  assertEof() {
    if (this.#offset !== this.bytes.length) {
      throw new Error(
        `${this.label} contains ${this.bytes.length - this.#offset} trailing bytes.`,
      );
    }
  }
}

type ExecutableEntry =
  | { kind: "instruction"; archive: Uint8Array }
  | { kind: "contractCall"; archive: Uint8Array };

const readExecutableEntries = (
  executable: Uint8Array,
): {
  executable: ConnectTransactionReview["executable"];
  entries: ExecutableEntry[];
} => {
  const reader = new ArchiveReader(executable, "transaction executable");
  const variant = reader.u32("variant");
  if (variant !== EXECUTABLE_INSTRUCTIONS && variant !== EXECUTABLE_BATCH) {
    throw new Error(
      `Transaction executable variant ${variant} cannot be reviewed; only native instruction lists and batches are signable here.`,
    );
  }
  const list = new ArchiveReader(
    reader.field(
      variant === EXECUTABLE_INSTRUCTIONS ? "instructions" : "entries",
    ),
    "transaction executable list",
  );
  reader.assertEof();
  const count = list.u64("count");
  if (count === 0n || count > BigInt(CONNECT_TRANSACTION_MAX_INSTRUCTIONS)) {
    throw new Error(
      `Transaction must contain 1..=${CONNECT_TRANSACTION_MAX_INSTRUCTIONS} instructions.`,
    );
  }
  const entries: ExecutableEntry[] = [];
  for (let index = 0; index < Number(count); index += 1) {
    const item = list.field(`item[${index}]`);
    if (variant === EXECUTABLE_INSTRUCTIONS) {
      entries.push({ kind: "instruction", archive: item });
      continue;
    }
    const entry = new ArchiveReader(item, `batch entry ${index}`);
    const tag = entry.u32("variant");
    const value = entry.field("value");
    entry.assertEof();
    if (tag !== 0 && tag !== 1) {
      throw new Error(`Batch entry ${index} uses unsupported variant ${tag}.`);
    }
    entries.push({
      kind: tag === 0 ? "instruction" : "contractCall",
      archive: value,
    });
  }
  list.assertEof();
  return {
    executable: variant === EXECUTABLE_INSTRUCTIONS ? "instructions" : "batch",
    entries,
  };
};

/** The wire identifier is the first field of every compact instruction archive. */
export const readInstructionWireId = (archive: Uint8Array): string => {
  try {
    const outer = new ArchiveReader(archive, "instruction archive");
    const wire = new ArchiveReader(
      outer.field("wire_id"),
      "instruction wire id",
    );
    const text = Buffer.from(wire.field("text")).toString("utf8");
    wire.assertEof();
    return /^[\x20-\x7e]{1,256}$/u.test(text) ? text : "unknown";
  } catch {
    return "unknown";
  }
};

// Control and bidirectional-override characters could disguise what is being
// approved, so they are made visible before any value reaches a review surface.
const UNSAFE_DISPLAY_CHARACTERS =
  /[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const UNSAFE_DISPLAY_CHARACTER =
  /[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

const bounded = (value: string, maximum = MAX_FIELD_VALUE_CHARACTERS) => {
  const visible = value.replace(UNSAFE_DISPLAY_CHARACTERS, "\ufffd");
  return visible.length > maximum
    ? `${visible.slice(0, maximum - 1)}…`
    : visible;
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const displayValue = (value: unknown): string =>
  bounded(
    typeof value === "string"
      ? value
      : typeof value === "number" || typeof value === "boolean"
        ? String(value)
        : value === null
          ? "null"
          : JSON.stringify(value),
  );

const field = (
  label: string,
  value: unknown,
): ConnectTransactionReviewField => ({
  label,
  value: displayValue(value),
});

const genericFields = (
  value: unknown,
  prefix = "",
): ConnectTransactionReviewField[] => {
  const record = asRecord(value);
  if (!record) {
    return [field(prefix || "Value", value)];
  }
  return Object.entries(record).map(([key, entry]) =>
    field(prefix ? `${prefix} ${key}` : key, entry),
  );
};

/** Split `definition#owner` (and scoped variants) asset-holding literals. */
const splitAssetHolding = (
  holding: unknown,
): { definition: string; owner: string } | null => {
  if (typeof holding !== "string") return null;
  const separator = holding.indexOf("#");
  if (separator <= 0) return null;
  return {
    definition: holding.slice(0, separator),
    owner: holding.slice(separator + 1),
  };
};

const singleVariant = (value: unknown): [string, unknown] | null => {
  const record = asRecord(value);
  if (!record) return null;
  const keys = Object.keys(record);
  return keys.length === 1 ? [keys[0]!, record[keys[0]!]] : null;
};

const describeHoldingMovement = (
  label: string,
  source: unknown,
  quantity: unknown,
  recipient: unknown,
): ConnectTransactionReviewField => {
  const holding = splitAssetHolding(source);
  return {
    label,
    value: bounded(
      holding
        ? `${displayValue(quantity)} of ${holding.definition} from ${holding.owner} to ${displayValue(recipient)}`
        : `${displayValue(quantity)} from ${displayValue(source)} to ${displayValue(recipient)}`,
    ),
  };
};

const ESCROW_INSTRUCTION_TITLES: Record<string, string> = {
  OpenConditionalEscrow: "Open conditional escrow",
  AttestEscrowCondition: "Attest escrow condition",
  ExpireConditionalEscrow: "Expire conditional escrow",
  OpenAssetEscrow: "Open asset escrow",
  AcceptAssetEscrow: "Accept asset escrow",
  MarkEscrowPaymentSent: "Mark escrow payment sent",
  ReleaseAssetEscrow: "Release asset escrow",
  CancelAssetEscrow: "Cancel asset escrow",
  OpenEscrowDispute: "Open escrow dispute",
  ResolveEscrowDispute: "Resolve escrow dispute",
  OpenAssetLock: "Open asset lock",
  DrawdownAssetLock: "Draw down asset lock",
  CancelAssetLock: "Cancel asset lock",
  ExpireAssetLock: "Expire asset lock",
};

const REPO_VARIANT_TITLES: Record<string, string> = {
  Initiate: "Initiate repo",
  Reverse: "Reverse repo",
  MarginCall: "Repo margin call",
  RepoIsi: "Initiate repo",
  ReverseRepoIsi: "Reverse repo",
  RepoMarginCallIsi: "Repo margin call",
};

const BOND_VARIANT_TITLES: Record<string, string> = {
  Register: "Register bond",
  RecordCashflow: "Record bond cash flow",
  FundCashflow: "Fund bond cash flow",
  ClaimCashflow: "Claim bond cash flow",
  CloseCashflow: "Close bond cash flow",
  Call: "Call bond",
  DeclareDefault: "Declare bond default",
  ReplacePayingAgent: "Replace bond paying agent",
  RetireTreasuryUnits: "Retire bond treasury units",
};

const BOND_KERNEL_FIELD_LABELS: Record<string, string> = {
  bond: "Bond asset",
  index: "Cash-flow index (zero-based)",
  issuer: "Issuer",
  paying_agent: "Paying agent",
  payment_asset: "Payment asset",
  denomination: "Denomination per unit",
  coupon_rate_bps: "Annual coupon rate (basis points)",
  coupon_frequency: "Coupon payments per year",
  day_count: "Day-count convention",
  issue_date_ms: "Issue date (Unix milliseconds)",
  maturity_date_ms: "Maturity date (Unix milliseconds)",
  redemption_price_bps: "Redemption price (basis points)",
  payment_grace_ms: "Payment grace (milliseconds)",
  first_call_date_ms: "First call date (Unix milliseconds)",
  call_date_ms: "Call date (Unix milliseconds)",
  price_bps: "Price (basis points)",
  notice_ms: "Notice (milliseconds)",
  isin: "ISIN",
  cfi: "CFI",
  issuer_lei: "Issuer LEI",
  bdt_version: "BDT version",
  bdt_document_sha256: "BDT document SHA-256",
  terms_sha256: "Terms SHA-256",
  evidence_sha256: "Default evidence SHA-256",
  source: "Funding source",
  holder: "Holder / payment destination",
  quantity: "Units to retire",
};

/** Show all native bond fields, including every schedule entry and optional term. */
const describeBondKernelFields = (
  value: unknown,
  prefix = "",
): ConnectTransactionReviewField[] => {
  const record = asRecord(value);
  if (!record) return genericFields(value, prefix);
  return Object.entries(record).flatMap(([key, entry]) => {
    if (key === "terms" || key === "identifiers") {
      return describeBondKernelFields(entry, prefix);
    }
    if (key === "call") {
      return entry === null
        ? [field("Call provision", "None")]
        : describeBondKernelFields(entry, "Call: ");
    }
    if (key === "cashflows" && Array.isArray(entry)) {
      return [
        field("Cash flows", entry.length),
        ...entry.map((flow, index) =>
          field(`Cash flow ${index + 1} (native terms)`, flow),
        ),
      ];
    }
    return [field(`${prefix}${BOND_KERNEL_FIELD_LABELS[key] ?? key}`, entry)];
  });
};

const BOND_FIELD_LABELS: Record<string, string> = {
  agreement_id: "Agreement ID",
  escrow_id: "Escrow ID",
  asset_definition: "Asset",
  beneficiary: "Beneficiary",
  amount: "Amount",
  initiator: "Borrower / initiator",
  counterparty: "Lender / counterparty",
  custodian: "Custodian",
  rate_bps: "Interest rate (basis points)",
  maturity_timestamp_ms: "Maturity (Unix milliseconds)",
  expires_at_ms: "Expiry (Unix milliseconds)",
  haircut_bps: "Collateral haircut (basis points)",
  margin_frequency_secs: "Margin interval (seconds)",
  allow_early_repayment: "Initiator may repay early",
  condition_id: "Condition ID",
  value: "Attested value",
  evidence_hashes: "Evidence hashes",
};

/** Keep every native field visible, with explicit cash, collateral and policy terms. */
const describeBondFields = (
  value: unknown,
): ConnectTransactionReviewField[] => {
  const record = asRecord(value);
  if (!record) return genericFields(value);
  const fields: ConnectTransactionReviewField[] = [];
  for (const [key, entry] of Object.entries(record)) {
    if (key === "governance" && asRecord(entry)) {
      fields.push(...describeBondFields(entry));
    } else if (
      (key === "cash_leg" || key === "collateral_leg") &&
      asRecord(entry)
    ) {
      const leg = asRecord(entry)!;
      fields.push(
        field(
          key === "cash_leg" ? "Cash principal" : "Collateral",
          `${displayValue(leg.quantity)} of ${displayValue(leg.asset_definition_id)}`,
        ),
      );
      for (const [legKey, legValue] of Object.entries(leg)) {
        if (legKey !== "quantity" && legKey !== "asset_definition_id") {
          fields.push(
            field(
              `${key === "cash_leg" ? "Cash" : "Collateral"} ${legKey}`,
              legValue,
            ),
          );
        }
      }
    } else if (key === "conditions" && Array.isArray(entry)) {
      entry.forEach((condition, index) =>
        fields.push(field(`Condition ${index + 1}`, condition)),
      );
    } else {
      fields.push(field(BOND_FIELD_LABELS[key] ?? key, entry));
    }
  }
  return fields;
};

type InstructionDescription = Pick<
  ConnectTransactionInstructionReview,
  "kind" | "title" | "fields"
> & { warnings?: string[] };

const describeBondInstruction = (body: unknown): InstructionDescription => {
  const variant = singleVariant(body);
  if (!variant || !Object.hasOwn(BOND_VARIANT_TITLES, variant[0])) {
    return {
      kind: "unknown",
      title: "Unrecognized bond instruction",
      fields: genericFields(body),
    };
  }
  const [name, payload] = variant;
  const fields = describeBondKernelFields(payload);
  const warnings: string[] = [];
  switch (name) {
    case "RecordCashflow":
      fields.push(
        field(
          "Effect",
          "Records holder entitlements with the books closed until recording completes. Recording redemption freezes bond transfers.",
        ),
      );
      break;
    case "FundCashflow":
      fields.push(
        field(
          "Effect",
          "Moves the full recorded amount due from the funding source into the bond vault.",
        ),
      );
      warnings.push(
        "The payment amount is determined by the recorded cash flow and is not present in this instruction.",
      );
      break;
    case "ClaimCashflow":
      fields.push(
        field(
          "Effect",
          "Pays the holder from the bond vault. For a redemption cash flow, also burns the holder's entitled bond units.",
        ),
      );
      warnings.push(
        "The instruction contains no cash-flow kind or payment amount; verify the registered bond and cash-flow index before approving.",
      );
      break;
    case "CloseCashflow":
      fields.push(
        field(
          "Effect",
          "Closes the cash flow; unclaimed entitlements remain payable from the bond vault.",
        ),
      );
      break;
    case "Call":
      fields.push(
        field(
          "Effect",
          "Schedules early redemption under the registered call terms and cancels later scheduled cash flows.",
        ),
      );
      break;
    case "RetireTreasuryUnits":
      fields.push(
        field(
          "Effect",
          "Burns units from the issuer's own balance and reduces outstanding supply. Retiring the last units cancels every cash flow not yet recorded.",
        ),
      );
      break;
  }
  return { kind: "bond", title: BOND_VARIANT_TITLES[name]!, fields, warnings };
};

const describeSettlementAtomic = (
  value: unknown,
  sessionNetworkId: string,
): InstructionDescription => {
  const record = asRecord(value) ?? {};
  const fields: ConnectTransactionReviewField[] = [];
  const warnings: string[] = [];
  fields.push(field("Settlement ID", record.settlement_id));
  if (record.network_id !== undefined) {
    fields.push(field("Settlement network", record.network_id));
    if (record.network_id !== sessionNetworkId) {
      warnings.push(
        "The settlement intent names a different NetworkId than this session.",
      );
    }
  }
  if (record.expires_at_height !== undefined) {
    fields.push(field("Expires at block", record.expires_at_height));
  }
  const movements = Array.isArray(record.movements) ? record.movements : [];
  movements.forEach((movement, index) => {
    const entry = asRecord(movement) ?? {};
    fields.push(
      describeHoldingMovement(
        `Movement ${index + 1}`,
        entry.source,
        entry.quantity,
        entry.recipient,
      ),
    );
  });
  const escrows = Array.isArray(record.escrows) ? record.escrows : [];
  escrows.forEach((escrow, index) => {
    const entry = asRecord(escrow) ?? {};
    const holding = splitAssetHolding(entry.source);
    fields.push({
      label: `Escrow leg ${index + 1}`,
      value: bounded(
        `${displayValue(entry.amount)} of ${holding?.definition ?? displayValue(entry.source)} from ${holding?.owner ?? "?"} held for ${displayValue(entry.beneficiary)} (escrow ${displayValue(entry.escrow_id)}, expires ${displayValue(entry.expires_at_ms)} ms)`,
      ),
    });
    const conditions = Array.isArray(entry.conditions) ? entry.conditions : [];
    conditions.forEach((condition, conditionIndex) => {
      fields.push(
        field(
          `Escrow leg ${index + 1} condition ${conditionIndex + 1}`,
          condition,
        ),
      );
    });
  });
  const metadata = asRecord(record.metadata);
  if (metadata && Object.keys(metadata).length > 0) {
    fields.push(field("Metadata", metadata));
  }
  const known = new Set([
    "network_id",
    "settlement_id",
    "movements",
    "escrows",
    "expires_at_height",
    "metadata",
  ]);
  for (const [key, entry] of Object.entries(record)) {
    if (!known.has(key)) {
      fields.push(field(key, entry));
    }
  }
  return {
    kind: "settlement_atomic",
    title:
      escrows.length > 0
        ? `Atomic settlement (${movements.length} movements, ${escrows.length} escrow legs)`
        : `Atomic settlement (${movements.length} movements)`,
    fields,
    warnings,
  };
};

const describeGrant = (value: unknown): InstructionDescription => {
  const variant = singleVariant(value);
  if (!variant || variant[0] !== "Permission") {
    return {
      kind: "grant",
      title: `Grant ${variant?.[0] ?? "role or permission"}`,
      fields: genericFields(variant?.[1] ?? value),
    };
  }
  const record = asRecord(variant[1]) ?? {};
  const permission = asRecord(record.object) ?? {};
  const payload = asRecord(permission.payload);
  const fields: ConnectTransactionReviewField[] = [
    field("Permission", permission.name),
    field("Grantee", record.destination),
  ];
  if (permission.name === "CanExecuteSettlement" && payload) {
    fields.push(
      field("Debited asset", payload.debited_asset),
      field("Settlement ID", payload.settlement_id),
      field("Intent hash", payload.intent_hash),
    );
  } else if (payload) {
    fields.push(...genericFields(payload, "Permission"));
  }
  return {
    kind: "grant_permission",
    title:
      permission.name === "CanExecuteSettlement"
        ? "Grant settlement consent (CanExecuteSettlement)"
        : `Grant permission ${displayValue(permission.name)}`,
    fields,
  };
};

const describeInstruction = (
  json: unknown,
  sessionNetworkId: string,
): InstructionDescription => {
  const outer = singleVariant(json);
  if (!outer) {
    return { kind: "unknown", title: "Unrecognized instruction", fields: [] };
  }
  const [name, body] = outer;
  const inner = singleVariant(body);
  switch (name) {
    case "Transfer": {
      if (inner?.[0] === "Asset") {
        const record = asRecord(inner[1]) ?? {};
        const holding = splitAssetHolding(record.source);
        return {
          kind: "transfer",
          title: "Transfer asset",
          fields: [
            field("Amount", record.object),
            field("Asset", holding?.definition ?? record.source),
            field("From", holding?.owner ?? record.source),
            field("To", record.destination),
          ],
        };
      }
      return {
        kind: "transfer",
        title: `Transfer ${inner?.[0] ?? ""}`.trim(),
        fields: genericFields(inner?.[1] ?? body),
      };
    }
    case "Mint":
    case "Burn": {
      const record = asRecord(inner?.[1]) ?? {};
      const holding = splitAssetHolding(record.destination);
      return {
        kind: name === "Mint" ? "mint" : "burn",
        title:
          `${name} ${inner?.[0] === "Asset" ? "asset" : (inner?.[0] ?? "")}`.trim(),
        fields:
          inner?.[0] === "Asset"
            ? [
                field("Amount", record.object),
                field("Asset", holding?.definition ?? record.destination),
                field("Holder", holding?.owner ?? record.destination),
              ]
            : genericFields(inner?.[1] ?? body),
      };
    }
    case "Grant":
      return describeGrant(body);
    case "Bond":
      return describeBondInstruction(body);
    case "Settlement":
      if (inner?.[0] === "Atomic") {
        return describeSettlementAtomic(inner[1], sessionNetworkId);
      }
      return {
        kind: "settlement",
        title: `Settlement ${inner?.[0] ?? ""}`.trim(),
        fields: genericFields(inner?.[1] ?? body),
      };
    case "Repo":
    case "RepoInstructionBox": {
      const variant = inner?.[0] ?? "";
      return {
        kind: "repo",
        title: REPO_VARIANT_TITLES[variant] ?? `Repo ${variant}`.trim(),
        fields: describeBondFields(inner?.[1] ?? body),
      };
    }
    default:
      if (name in ESCROW_INSTRUCTION_TITLES) {
        return {
          kind: "escrow",
          title: ESCROW_INSTRUCTION_TITLES[name]!,
          fields: describeBondFields(body),
        };
      }
      if (name in REPO_VARIANT_TITLES) {
        return {
          kind: "repo",
          title: REPO_VARIANT_TITLES[name]!,
          fields: describeBondFields(body),
        };
      }
      return {
        kind: "unknown",
        title: `Unrecognized instruction ${name}`,
        fields: genericFields(body),
      };
  }
};

const titleFromWireId = (wireId: string): string => {
  const typeName = wireId.split("::").at(-1) ?? wireId;
  if (typeName in ESCROW_INSTRUCTION_TITLES) {
    return ESCROW_INSTRUCTION_TITLES[typeName]!;
  }
  if (wireId === "iroha.repo") return "Repo instruction";
  if (wireId === "iroha.bond") return "Bond instruction";
  if (wireId === "iroha.settlement") return "Settlement instruction";
  return `Instruction ${wireId}`;
};

const parseInstructionJson = (json: string): unknown => {
  parseStrictJson(json, "Decoded instruction");
  return JSON.parse(json, function reviver(
    this: unknown,
    _key: string,
    value: unknown,
    context?: { source?: string },
  ) {
    return typeof value === "number" &&
      !Number.isSafeInteger(value) &&
      typeof context?.source === "string"
      ? context.source
      : value;
  } as (key: string, value: unknown) => unknown);
};

const reviewInstruction = (
  entry: ExecutableEntry,
  index: number,
  decoder: ConnectTransactionDecoder,
  networkPrefix: number,
  sessionNetworkId: string,
): ConnectTransactionInstructionReview => {
  if (entry.kind === "contractCall") {
    return {
      index: index + 1,
      wireId: "contract-call",
      kind: "undecoded",
      title: "Smart contract call",
      fields: [
        field("Archive bytes", entry.archive.length),
        field(
          "Archive prefix",
          Buffer.from(
            entry.archive.subarray(0, MAX_UNDECODED_PREVIEW_BYTES),
          ).toString("hex"),
        ),
      ],
      json: null,
      warning:
        "This wallet cannot render contract-call arguments; approve only if you trust the requesting app.",
    };
  }
  const wireId = readInstructionWireId(entry.archive);
  let json: string;
  try {
    json = decoder.decodeInstructionArchive(entry.archive, networkPrefix);
  } catch (error) {
    return {
      index: index + 1,
      wireId,
      kind: "undecoded",
      title: titleFromWireId(wireId),
      fields: [
        field("Wire ID", wireId),
        field("Archive bytes", entry.archive.length),
        field(
          "Archive prefix",
          Buffer.from(
            entry.archive.subarray(0, MAX_UNDECODED_PREVIEW_BYTES),
          ).toString("hex"),
        ),
      ],
      json: null,
      warning: `The wallet SDK could not decode this instruction (${bounded(
        error instanceof Error ? error.message : String(error),
        200,
      )}). Approve only if you trust the requesting app.`,
    };
  }
  const description = describeInstruction(
    parseInstructionJson(json),
    sessionNetworkId,
  );
  return {
    index: index + 1,
    wireId,
    kind: description.kind,
    title: description.title,
    fields: description.fields,
    json: bounded(json, MAX_JSON_PREVIEW_CHARACTERS),
    warning: description.warnings?.length
      ? description.warnings.join(" ")
      : description.kind === "unknown"
        ? "This instruction kind has no dedicated review; check the wire ID and JSON."
        : null,
  };
};

/**
 * Structural routing only: find whether the executable names a native game
 * execution instruction. The SDK inspector performs the authoritative
 * canonical validation of every byte; a settlement that is not the sole
 * instruction is refused rather than shown through a generic review.
 */
export const peekGameExecutionInstruction = (
  payloadBytes: Uint8Array,
): "sole_settlement" | "embedded" | "none" => {
  let entries: ExecutableEntry[];
  try {
    const outer = new ArchiveReader(payloadBytes, "transaction payload");
    outer.field("domain");
    outer.field("authority");
    outer.field("creationTimeMs");
    entries = readExecutableEntries(outer.field("executable")).entries;
  } catch {
    return "none";
  }
  const wireIds = entries.map((entry) =>
    entry.kind === "instruction"
      ? readInstructionWireId(entry.archive)
      : "contract-call",
  );
  if (!wireIds.some((wireId) => GAME_EXECUTION_WIRE_IDS.has(wireId))) {
    return "none";
  }
  return wireIds.length === 1 && wireIds[0] === GAME_SETTLEMENT_WIRE_ID
    ? "sole_settlement"
    : "embedded";
};

const GAME_SETTLEMENT_REVIEW_SCHEMA =
  "iroha.game-settlement-transaction-review.v1";
const MAX_GAME_WINNER_SLOTS = 255;

const requireRecord = (
  value: unknown,
  keys: readonly string[],
  label: string,
): Record<string, unknown> => {
  const record = asRecord(value);
  if (
    !record ||
    (Object.getPrototypeOf(record) !== Object.prototype &&
      Object.getPrototypeOf(record) !== null)
  ) {
    throw new Error(`${label} is not a plain object.`);
  }
  const actual = Object.keys(record).sort();
  const expected = [...keys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    throw new Error(`${label} has an unexpected shape.`);
  }
  return record;
};

const requireText = (
  value: unknown,
  label: string,
  pattern?: RegExp,
  maximum = MAX_FIELD_VALUE_CHARACTERS,
): string => {
  if (
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > maximum ||
    UNSAFE_DISPLAY_CHARACTER.test(value) ||
    (pattern !== undefined && !pattern.test(value))
  ) {
    throw new Error(`${label} is not canonical.`);
  }
  return value;
};

const DECIMAL_U64 = /^(?:0|[1-9]\d{0,19})$/u;
const HASH_LITERAL = /^hash:[0-9A-F]{64}#[0-9A-F]{4}$/u;
const GAME384_LITERAL = /^game384:[0-9A-F]{96}$/u;
/** A canonical SDK quantity literal: up to 154 digits and scale 28. */
const DECIMAL_AMOUNT = /^(?:0|[1-9]\d{0,153})(?:\.\d{1,28})?$/u;
/** The SDK's positive quantity bound: a mantissa below 2^511. */
const MAX_QUANTITY_MANTISSA = (1n << 511n) - 1n;
/** The two fee charge kinds the SDK reports, in its own spelling and order. */
const FEE_CHARGE_KINDS = ["nexus", "pipelineGas"] as const;

const requireSafeCount = (value: unknown, label: string, maximum: number) => {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > maximum
  ) {
    throw new Error(`${label} is out of range.`);
  }
  return value;
};

type GameSettlementFeePayer =
  | { kind: "authority"; account: string }
  | {
      kind: "sponsor";
      sponsor: string;
      programName: string;
      programRevision: string;
    };

type GameSettlementInspection = {
  creationTimeMs: string;
  ttlMs: string;
  sessionId: string;
  profileId: string;
  outcomeCommitment: string;
  manifestCommitment: string;
  admissionCommitment: string;
  terminalTick: number;
  winnerSlots: number[];
  proofByteLength: number;
  payer: GameSettlementFeePayer;
  chargeLimits: {
    kind: string;
    assetDefinitionId: string;
    maxAmount: string;
  }[];
  gasLimit: string | null;
};

/** Strictly re-validate the SDK result before any value reaches a review. */
export const normalizeGameSettlementInspection = (
  value: unknown,
  expected: {
    networkId: string;
    authority: string;
    payloadHashHex: string;
    payloadByteLength: number;
  },
): GameSettlementInspection => {
  const record = requireRecord(
    value,
    [
      "schema",
      "networkId",
      "authority",
      "authorityPublicKeyHex",
      "payloadByteLength",
      "payloadHashHex",
      "creationTimeMs",
      "ttlMs",
      "admissionIntent",
      "instructionWireId",
      "settlement",
      "fee",
    ],
    "Game settlement inspection",
  );
  if (record.schema !== GAME_SETTLEMENT_REVIEW_SCHEMA) {
    throw new Error("Game settlement inspection uses an unknown schema.");
  }
  if (record.networkId !== expected.networkId) {
    throw new Error(
      "Game settlement inspection names a different NetworkId than this session.",
    );
  }
  if (record.authority !== expected.authority) {
    throw new Error(
      "Game settlement inspection names a different authority than the paired account.",
    );
  }
  requireText(
    record.authorityPublicKeyHex,
    "authorityPublicKeyHex",
    /^[0-9a-f]{64}$/u,
  );
  if (
    record.payloadHashHex !== expected.payloadHashHex ||
    record.payloadByteLength !== expected.payloadByteLength
  ) {
    throw new Error(
      "Game settlement inspection is not bound to the exact payload bytes.",
    );
  }
  if (record.admissionIntent !== "QueuePlanSynced") {
    throw new Error(
      "Game settlement must use TransactionAdmissionIntent::QueuePlanSynced.",
    );
  }
  if (record.instructionWireId !== GAME_SETTLEMENT_WIRE_ID) {
    throw new Error("Game settlement inspection names another instruction.");
  }
  const settlement = requireRecord(
    record.settlement,
    [
      "sessionId",
      "profileId",
      "outcomeCommitment",
      "manifestCommitment",
      "admissionCommitment",
      "transcriptRoot",
      "disputeCommitment",
      "terminalTick",
      "winnerSlots",
      "resultByteLength",
      "proofEnvelopeByteLength",
      "proofByteLength",
    ],
    "Game settlement",
  );
  if (
    !Array.isArray(settlement.winnerSlots) ||
    settlement.winnerSlots.length > MAX_GAME_WINNER_SLOTS
  ) {
    throw new Error("Game settlement winner slots are invalid.");
  }
  const winnerSlots = settlement.winnerSlots.map((slot, index) =>
    requireSafeCount(slot, `winner slot ${index}`, 255),
  );
  if (
    winnerSlots.some(
      (slot, index) => index > 0 && slot <= winnerSlots[index - 1]!,
    )
  ) {
    throw new Error("Game settlement winner slots must be strictly ascending.");
  }
  const fee = requireRecord(
    record.fee,
    ["payer", "chargeLimits", "gasLimit"],
    "Game settlement fee",
  );
  const payerKind = asRecord(fee.payer)?.kind;
  let payer: GameSettlementFeePayer;
  if (payerKind === "authority") {
    const payerRecord = requireRecord(
      fee.payer,
      ["kind", "account"],
      "Fee payer",
    );
    if (payerRecord.account !== expected.authority) {
      throw new Error("The authority fee payer is not the paired account.");
    }
    payer = { kind: "authority", account: expected.authority };
  } else if (payerKind === "sponsor") {
    const payerRecord = requireRecord(
      fee.payer,
      ["kind", "sponsor", "programName", "programRevision"],
      "Fee payer",
    );
    payer = {
      kind: "sponsor",
      sponsor: requireText(
        payerRecord.sponsor,
        "fee sponsor",
        undefined,
        1_024,
      ),
      programName: requireText(
        payerRecord.programName,
        "fee program name",
        undefined,
        255,
      ),
      programRevision: requireText(
        payerRecord.programRevision,
        "fee program revision",
        DECIMAL_U64,
      ),
    };
  } else {
    throw new Error("Game settlement fee payer is unknown.");
  }
  if (!Array.isArray(fee.chargeLimits) || fee.chargeLimits.length > 2) {
    throw new Error("Game settlement fee charge limits are invalid.");
  }
  const chargeLimits = fee.chargeLimits.map((limit, index) => {
    const limitRecord = requireRecord(
      limit,
      ["kind", "assetDefinitionId", "maxAmount"],
      `Fee charge limit ${index + 1}`,
    );
    return {
      kind: requireText(
        limitRecord.kind,
        "fee charge kind",
        /^(?:nexus|pipelineGas)$/u,
      ),
      assetDefinitionId: requireText(
        limitRecord.assetDefinitionId,
        "fee asset",
        /^[1-9A-HJ-NP-Za-km-z]{16,64}$/u,
      ),
      maxAmount: requireQuantity(limitRecord.maxAmount, "maximum fee"),
    };
  });
  // At most one limit per kind, nexus before pipelineGas, as the SDK encodes.
  const kindOrder = chargeLimits.map(({ kind }) =>
    FEE_CHARGE_KINDS.indexOf(kind as (typeof FEE_CHARGE_KINDS)[number]),
  );
  if (
    kindOrder.some(
      (order, index) => index > 0 && order <= kindOrder[index - 1]!,
    )
  ) {
    throw new Error(
      "Game settlement fee charge limits must be unique and ordered nexus before pipelineGas.",
    );
  }
  const gasLimit =
    fee.gasLimit === null
      ? null
      : requireText(fee.gasLimit, "gas limit", DECIMAL_U64);
  requireText(settlement.transcriptRoot, "transcript root", undefined, 256);
  requireText(
    settlement.disputeCommitment,
    "dispute commitment",
    undefined,
    256,
  );
  requireSafeCount(settlement.resultByteLength, "result length", 1 << 16);
  requireSafeCount(
    settlement.proofEnvelopeByteLength,
    "proof envelope length",
    expected.payloadByteLength,
  );
  return {
    creationTimeMs: requireText(
      record.creationTimeMs,
      "creationTimeMs",
      DECIMAL_U64,
    ),
    ttlMs: requireText(record.ttlMs, "ttlMs", DECIMAL_U64),
    sessionId: requireText(settlement.sessionId, "session", HASH_LITERAL),
    profileId: requireText(
      settlement.profileId,
      "execution profile",
      HASH_LITERAL,
    ),
    outcomeCommitment: requireText(
      settlement.outcomeCommitment,
      "outcome commitment",
      GAME384_LITERAL,
    ),
    manifestCommitment: requireText(
      settlement.manifestCommitment,
      "manifest commitment",
      undefined,
      256,
    ),
    admissionCommitment: requireText(
      settlement.admissionCommitment,
      "admission commitment",
      undefined,
      256,
    ),
    terminalTick: requireSafeCount(
      settlement.terminalTick,
      "terminal tick",
      0xffff_ffff,
    ),
    winnerSlots,
    proofByteLength: requireSafeCount(
      settlement.proofByteLength,
      "proof length",
      expected.payloadByteLength,
    ),
    payer,
    chargeLimits,
    gasLimit,
  };
};

/** `requireText` for a canonical quantity within the SDK's 511-bit bound. */
const requireQuantity = (value: unknown, label: string): string => {
  const text = requireText(value, label, DECIMAL_AMOUNT);
  if (BigInt(text.replace(".", "")) > MAX_QUANTITY_MANTISSA) {
    throw new Error(`Game settlement ${label} exceeds the quantity bound.`);
  }
  return text;
};

/**
 * The award rule for the winning slots (iroha_core `SettleGameSessionV1`,
 * `payout` and `game_items::item_recipient`). A session with no pool pays no
 * fungible award; otherwise no winner refunds each participant's stake, one
 * winner is awarded the pool and several split it, and an award the recipient
 * cannot yet receive stays as a claim. A sole winner also takes every staked
 * item; otherwise each item returns to its staker. The instruction selects
 * slots; the executor derives accounts and amounts from the session.
 */
export const describeGameSettlementPayout = (
  winnerSlots: readonly number[],
): string => {
  const scope =
    "the executor derives accounts and amounts from the session, and an award it cannot pay yet stays as a claim";
  if (winnerSlots.length === 0) {
    return `No winning slot: each participant is owed back their stake if the session holds a pool, and each staked item returns to its staker; ${scope}`;
  }
  if (winnerSlots.length === 1) {
    return `Slot ${winnerSlots[0]} is awarded the pool, if the session holds one, and every staked item; ${scope}`;
  }
  return `Slots ${winnerSlots.join(", ")} split the pool, if the session holds one, and each staked item returns to its staker; ${scope}`;
};

/** UTC instant of a u64 millisecond count, or the raw count outside Date's range. */
const describeEpochMs = (milliseconds: bigint): string => {
  if (milliseconds <= 8_640_000_000_000_000n) {
    return `${new Date(Number(milliseconds)).toISOString()} (${milliseconds} ms)`;
  }
  return `${milliseconds} ms since the Unix epoch`;
};

const describeGameSettlement = (
  inspection: GameSettlementInspection,
): InstructionDescription => {
  const warnings: string[] = [];
  const fields: ConnectTransactionReviewField[] = [
    field("Game session", inspection.sessionId),
    field("Execution profile", inspection.profileId),
    field("Outcome commitment", inspection.outcomeCommitment),
    field(
      "Winning slots",
      inspection.winnerSlots.length > 0
        ? inspection.winnerSlots.join(", ")
        : "None",
    ),
    field("Terminal tick", inspection.terminalTick),
    field(
      "Payout recipients",
      describeGameSettlementPayout(inspection.winnerSlots),
    ),
    field(
      "Fee payer",
      inspection.payer.kind === "authority"
        ? inspection.payer.account
        : `${inspection.payer.sponsor} (sponsor program ${inspection.payer.programName}, revision ${inspection.payer.programRevision})`,
    ),
  ];
  const [primary, ...others] = inspection.chargeLimits;
  if (primary) {
    // With two limits each caps only its own charge; say so on the first row.
    fields.push(
      field("Fee asset", primary.assetDefinitionId),
      field(
        "Maximum fee",
        others.length === 0
          ? primary.maxAmount
          : `${primary.maxAmount} for the ${primary.kind} charge only; Fee limit 2 caps the other charge`,
      ),
      field("Fee charge kind", primary.kind),
    );
  } else {
    fields.push(
      field("Fee asset", "None signed"),
      field("Maximum fee", "None signed"),
    );
    // Admission requires a signed limit for every fee it computes
    // (iroha_core `validate_signed_charge_limits`).
    warnings.push(
      "This settlement signs no fee limit, so the ledger admits it only if it charges no fee.",
    );
  }
  others.forEach((limit, index) =>
    fields.push(
      field(
        `Fee limit ${index + 2}`,
        `${limit.maxAmount} of ${limit.assetDefinitionId} for the ${limit.kind} charge`,
      ),
    ),
  );
  fields.push(
    field("Gas limit", inspection.gasLimit ?? "Not set"),
    field("Created", describeEpochMs(BigInt(inspection.creationTimeMs))),
    // iroha_core refuses admission only when now > creation + TTL. A
    // QueuePlanSynced transaction may execute in a later block.
    field(
      "Admission deadline",
      `${describeEpochMs(
        BigInt(inspection.creationTimeMs) + BigInt(inspection.ttlMs),
      )}, inclusive`,
    ),
    field("Admission", "QueuePlanSynced"),
    field("Manifest commitment", inspection.manifestCommitment),
    field("Admission commitment", inspection.admissionCommitment),
    field("Execution proof", `${inspection.proofByteLength} bytes`),
  );
  return {
    kind: "game_settlement",
    title: "Settle game session",
    fields,
    warnings,
  };
};

const reviewGameSettlementPayload = (
  payloadBytes: Uint8Array,
  input: {
    expectedAuthority: string;
    expectedNetworkId: string;
    networkPrefix: number;
  },
  decoder: ConnectTransactionDecoder,
): { review: ConnectTransactionReview; payloadHash: Uint8Array } => {
  let inspected: unknown;
  try {
    if (!decoder.inspectGameSettlement) {
      throw new Error(
        "this wallet decoder has no native game settlement inspector.",
      );
    }
    inspected = decoder.inspectGameSettlement(Uint8Array.from(payloadBytes), {
      expectedAuthority: input.expectedAuthority,
      expectedNetworkId: input.expectedNetworkId,
      networkPrefix: input.networkPrefix,
    });
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    const message = error instanceof Error ? error.message : String(error);
    if (code === "authority_mismatch") {
      throw new Error(
        `The transaction authority is not the paired account: ${message}`,
      );
    }
    if (code === "network_id_mismatch") {
      throw new Error(
        `The transaction NetworkId is not this session's ${input.expectedNetworkId}: ${message}`,
      );
    }
    throw new Error(
      `The transaction payload is not a reviewable game settlement: ${message}`,
    );
  }
  const payloadHash = irohaTransactionPayloadHash(payloadBytes);
  const payloadHashHex = Buffer.from(payloadHash).toString("hex");
  const inspection = normalizeGameSettlementInspection(inspected, {
    networkId: input.expectedNetworkId,
    authority: input.expectedAuthority,
    payloadHashHex,
    payloadByteLength: payloadBytes.length,
  });
  const description = describeGameSettlement(inspection);
  const warning = description.warnings?.length
    ? description.warnings.join(" ")
    : null;
  const instruction: ConnectTransactionInstructionReview = {
    index: 1,
    wireId: GAME_SETTLEMENT_WIRE_ID,
    kind: description.kind,
    title: description.title,
    fields: description.fields,
    json: null,
    warning,
  };
  return {
    payloadHash,
    review: {
      schema: CONNECT_TRANSACTION_REVIEW_SCHEMA,
      networkId: input.expectedNetworkId,
      authority: input.expectedAuthority,
      payloadHashHex,
      payloadByteLength: payloadBytes.length,
      creationTimeMs: inspection.creationTimeMs,
      ttlMs: inspection.ttlMs,
      executable: "instructions",
      instructions: [instruction],
      warnings: warning ? [`#1: ${warning}`] : [],
    },
  };
};

export const reviewConnectTransactionPayload = (input: {
  payloadBytes: Uint8Array;
  expectedAuthority: string;
  expectedNetworkId: string;
  networkPrefix: number;
  decoder?: ConnectTransactionDecoder;
}): { review: ConnectTransactionReview; payloadHash: Uint8Array } => {
  const decoder = input.decoder ?? defaultConnectTransactionDecoder();
  const payloadBytes = Uint8Array.from(input.payloadBytes);
  if (payloadBytes.length === 0) {
    throw new Error("IrohaConnect transaction payload is empty.");
  }
  const expectedNetworkId = NetworkId.parse(input.expectedNetworkId);
  const gameExecution = peekGameExecutionInstruction(payloadBytes);
  if (gameExecution === "embedded") {
    throw new Error(
      "The transaction payload is not a reviewable game settlement: a native game execution instruction must be the transaction's only instruction.",
    );
  }
  if (gameExecution === "sole_settlement") {
    return reviewGameSettlementPayload(
      payloadBytes,
      {
        expectedAuthority: input.expectedAuthority,
        expectedNetworkId: expectedNetworkId.toString(),
        networkPrefix: input.networkPrefix,
      },
      decoder,
    );
  }
  let bindings: PayloadBindings;
  try {
    bindings = decoder.inspectPayload(
      payloadBytes,
      input.expectedAuthority,
      input.networkPrefix,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      /authority/iu.test(message)
        ? `The transaction authority is not the paired account: ${message}`
        : `The transaction payload is not a canonical Iroha payload: ${message}`,
    );
  }
  const payloadNetworkId = NetworkId.fromBytes(bindings.networkId).toString();
  if (payloadNetworkId !== expectedNetworkId.toString()) {
    throw new Error(
      `The transaction is for network ${payloadNetworkId}, not this session's ${expectedNetworkId.toString()}.`,
    );
  }
  const { executable, entries } = readExecutableEntries(
    Uint8Array.from(bindings.executableArchive),
  );
  const instructions = entries.map((entry, index) =>
    reviewInstruction(
      entry,
      index,
      decoder,
      input.networkPrefix,
      expectedNetworkId.toString(),
    ),
  );
  const payloadHash = irohaTransactionPayloadHash(payloadBytes);
  const warnings = instructions
    .filter((instruction) => instruction.warning)
    .map((instruction) => `#${instruction.index}: ${instruction.warning}`);
  return {
    payloadHash,
    review: {
      schema: CONNECT_TRANSACTION_REVIEW_SCHEMA,
      networkId: expectedNetworkId.toString(),
      authority: input.expectedAuthority,
      payloadHashHex: Buffer.from(payloadHash).toString("hex"),
      payloadByteLength: payloadBytes.length,
      creationTimeMs: bindings.creationTimeMs.toString(),
      ttlMs: bindings.ttlMs === null ? null : bindings.ttlMs.toString(),
      executable,
      instructions,
      warnings,
    },
  };
};
