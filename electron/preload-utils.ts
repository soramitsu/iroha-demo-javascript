import type { ToriiClient } from "@iroha/iroha-js";
import {
  NumericV1,
  decodeI105AccountAddress,
  normalizeAssetDefinitionId,
  normalizeAssetHoldingId,
} from "@iroha/iroha-js/browser";
import { sanitizeErrorMessage } from "../src/utils/errorMessage";

export type ExplorerAccountQrResponse = Awaited<
  ReturnType<ToriiClient["getExplorerAccountQr"]>
>;

export interface PublicLaneValidatorStatusView {
  type: string;
  activates_at_epoch: number | null;
  reason: string | null;
  releases_at_ms: number | null;
  slash_id: string | null;
}

export interface PublicLaneValidatorRecordView {
  lane_id: number;
  validator: string;
  peer_id: string;
  stake_account: string;
  total_stake: string;
  self_stake: string;
  status: PublicLaneValidatorStatusView;
  activation_epoch: number | null;
  activation_height: number | null;
  last_reward_epoch: number | null;
  authority_source: "staking" | "manifest";
  metadata: Record<string, unknown>;
}

export interface PublicLaneValidatorsResponseView {
  lane_id: number;
  total: number;
  items: PublicLaneValidatorRecordView[];
}

export interface PublicLaneUnbondingView {
  request_id: string;
  amount: string;
  release_at_ms: number;
}

export interface PublicLaneStakeShareView {
  lane_id: number;
  validator: string;
  staker: string;
  bonded: string;
  metadata: Record<string, unknown>;
  pending_unbonds: PublicLaneUnbondingView[];
}

export interface PublicLaneStakeResponseView {
  lane_id: number;
  total: number;
  items: PublicLaneStakeShareView[];
}

export interface PublicLanePendingRewardView {
  lane_id: number;
  account: string;
  asset: string;
  last_claimed_epoch: number;
  pending_through_epoch: number;
  amount: string;
}

export interface PublicLaneRewardsResponseView {
  lane_id: number;
  total: number;
  items: PublicLanePendingRewardView[];
}

export interface NexusLifecycleLaneView {
  id: number;
  shard_id: number | null;
  dataspace_id: string;
  alias: string;
  description: string | null;
  visibility: "public" | "restricted";
  lane_type: string | null;
  governance: string | null;
  settlement: string | null;
  storage: "full_replica" | "commitment_only" | "split_replica";
  proof_scheme: "merkle_sha256";
  manifest_policy: "strict" | "audit";
  confidential_compute: {
    mechanism: "encryption" | "secret_sharing";
    key_version: number;
    allowed_audiences: string[];
  } | null;
  scheduler: {
    teu_capacity: number | null;
    starvation_bound_slots: number | null;
  } | null;
  settlement_buffer: {
    account_id: string;
    asset_definition_id: string;
    capacity: string;
  } | null;
  metadata: Record<string, string>;
}

export interface NexusLifecycleIncarnationView {
  lane_id: number;
  incarnation: string;
}

export interface NexusLifecycleView {
  version: number;
  lane_count: number;
  lanes: NexusLifecycleLaneView[];
  catalog_hash: string;
  incarnations: NexusLifecycleIncarnationView[];
  incarnation_root: string;
}

const toRecord = (value: unknown, label: string): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
};

const assertExactObjectKeys = (
  record: Record<string, unknown>,
  expectedKeys: readonly string[],
  label: string,
): void => {
  const actual = Object.keys(record).sort();
  const expected = [...expectedKeys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    throw new Error(`${label} must contain exactly ${expected.join(", ")}.`);
  }
};

const toCanonicalNonNegativeDecimalString = (
  value: unknown,
  label: string,
): string => {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(
        `${label} must be a canonical non-negative decimal integer.`,
      );
    }
    return String(value);
  }
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)$/u.test(value)) {
    throw new Error(
      `${label} must be a canonical non-negative decimal integer.`,
    );
  }
  const numeric = BigInt(value);
  if (
    numeric <= BigInt(Number.MAX_SAFE_INTEGER) ||
    numeric > 0xffff_ffff_ffff_ffffn
  ) {
    throw new Error(
      `${label} string form is reserved for exact unsafe u64 JSON tokens.`,
    );
  }
  return value;
};

const toStringValue = (value: unknown, label: string) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
};

const toNullableExactString = (
  value: unknown,
  label: string,
): string | null => {
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`${label} must be a string or null.`);
  }
  return value;
};

const CANONICAL_HASH_LITERAL_PATTERN = /^hash:[0-9A-F]{64}#[0-9A-F]{4}$/u;
const toCanonicalHashLiteral = (value: unknown, label: string): string => {
  const literal = toStringValue(value, label);
  if (!CANONICAL_HASH_LITERAL_PATTERN.test(literal)) {
    throw new Error(`${label} must be a canonical hash literal.`);
  }
  return literal;
};

const toStringMetadataRecord = (
  value: unknown,
  label: string,
): Record<string, string> => {
  const record = toRecord(value, label);
  for (const [key, entry] of Object.entries(record)) {
    if (typeof entry !== "string") {
      throw new Error(`${label}.${key} must be a string.`);
    }
  }
  return record as Record<string, string>;
};

const toArray = (value: unknown, label: string): unknown[] => {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array.`);
  }
  return value;
};

const requireExactNonEmptyString = (value: unknown, label: string): string => {
  if (typeof value !== "string" || !value.trim() || value !== value.trim()) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
};

const rethrowNativeBindingError = (error: unknown) => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ERR_IROHA_NATIVE_BINDING"
  ) {
    throw error;
  }
};

const requireExactCanonicalI105Account = (
  value: unknown,
  label: string,
  expectedNetworkPrefix?: number,
): string => {
  const literal = requireExactNonEmptyString(value, label);
  try {
    decodeI105AccountAddress(
      literal,
      expectedNetworkPrefix === undefined
        ? undefined
        : { expectDiscriminant: expectedNetworkPrefix },
    );
  } catch (error) {
    rethrowNativeBindingError(error);
    throw new Error(`${label} must be an exact canonical I105 account.`);
  }
  return literal;
};

const requireExactCanonicalAssetDefinitionId = (
  value: unknown,
  label: string,
): string => {
  const literal = requireExactNonEmptyString(value, label);
  try {
    if (normalizeAssetDefinitionId(literal, label) !== literal) {
      throw new Error("non-canonical asset definition ID");
    }
  } catch {
    throw new Error(
      `${label} must be an exact canonical Base58 asset definition ID.`,
    );
  }
  return literal;
};

const requireExactCanonicalAssetHoldingId = (
  value: unknown,
  label: string,
): string => {
  const literal = requireExactNonEmptyString(value, label);
  try {
    if (normalizeAssetHoldingId(literal, label) !== literal) {
      throw new Error("non-canonical asset holding ID");
    }
    const [assetDefinitionId, accountId, scope] = literal.split("#");
    requireExactCanonicalAssetDefinitionId(
      assetDefinitionId,
      `${label}.assetDefinitionId`,
    );
    requireExactCanonicalI105Account(accountId, `${label}.accountId`);
    if (scope !== undefined) {
      const match = /^dataspace:(0|[1-9]\d*)$/u.exec(scope);
      if (!match || BigInt(match[1]) > 0xffff_ffff_ffff_ffffn) {
        throw new Error("non-canonical dataspace scope");
      }
    }
  } catch (error) {
    rethrowNativeBindingError(error);
    throw new Error(
      `${label} must be an exact canonical internal AssetId literal.`,
    );
  }
  return literal;
};

const requireExactCanonicalQuantity = (
  value: unknown,
  label: string,
): string => {
  const literal = requireExactNonEmptyString(value, label);
  try {
    if (NumericV1.decodeQuantityJson(literal).toString() !== literal) {
      throw new Error("non-canonical quantity");
    }
  } catch {
    throw new Error(`${label} must be an exact canonical Quantity.`);
  }
  return literal;
};

const requireExactNonNegativeInteger = (
  value: unknown,
  label: string,
): number => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer number.`);
  }
  return value;
};

const requireExactU32 = (value: unknown, label: string): number => {
  const normalized = requireExactNonNegativeInteger(value, label);
  if (normalized > 0xffff_ffff) {
    throw new Error(`${label} must fit the current u32 contract.`);
  }
  return normalized;
};

const requireExactPositiveU32 = (value: unknown, label: string): number => {
  const normalized = requireExactU32(value, label);
  if (normalized === 0) {
    throw new Error(`${label} must be a positive u32 integer.`);
  }
  return normalized;
};

const requireExactPositiveInteger = (value: unknown, label: string): number => {
  const normalized = requireExactNonNegativeInteger(value, label);
  if (normalized === 0) {
    throw new Error(`${label} must be a positive integer number.`);
  }
  return normalized;
};

const requireExactNullableInteger = (
  value: unknown,
  label: string,
): number | null =>
  value === null ? null : requireExactNonNegativeInteger(value, label);

const requireExactMetadata = (
  value: unknown,
  label: string,
): Record<string, unknown> => toRecord(value, label);

const requireExactEnum = <T extends string>(
  value: unknown,
  label: string,
  allowed: readonly T[],
): T => {
  const literal = requireExactNonEmptyString(value, label);
  if (!allowed.includes(literal as T)) {
    throw new Error(`${label} must be one of ${allowed.join(", ")}.`);
  }
  return literal as T;
};

const requireExactNullablePositiveInteger = (
  value: unknown,
  label: string,
): number | null =>
  value === null ? null : requireExactPositiveInteger(value, label);

const normalizeLifecycleConfidentialCompute = (
  value: unknown,
  label: string,
): NexusLifecycleLaneView["confidential_compute"] => {
  if (value === null) return null;
  const record = toRecord(value, label);
  assertExactObjectKeys(
    record,
    ["mechanism", "key_version", "allowed_audiences"],
    label,
  );
  return {
    mechanism: requireExactEnum(record.mechanism, `${label}.mechanism`, [
      "encryption",
      "secret_sharing",
    ] as const),
    key_version: requireExactPositiveU32(
      record.key_version,
      `${label}.key_version`,
    ),
    allowed_audiences: toArray(
      record.allowed_audiences,
      `${label}.allowed_audiences`,
    ).map((entry, index) =>
      requireExactNonEmptyString(entry, `${label}.allowed_audiences[${index}]`),
    ),
  };
};

const normalizeLifecycleScheduler = (
  value: unknown,
  label: string,
): NexusLifecycleLaneView["scheduler"] => {
  if (value === null) return null;
  const record = toRecord(value, label);
  assertExactObjectKeys(
    record,
    ["teu_capacity", "starvation_bound_slots"],
    label,
  );
  return {
    teu_capacity: requireExactNullablePositiveInteger(
      record.teu_capacity,
      `${label}.teu_capacity`,
    ),
    starvation_bound_slots: requireExactNullablePositiveInteger(
      record.starvation_bound_slots,
      `${label}.starvation_bound_slots`,
    ),
  };
};

const normalizeLifecycleSettlementBuffer = (
  value: unknown,
  label: string,
): NexusLifecycleLaneView["settlement_buffer"] => {
  if (value === null) return null;
  const record = toRecord(value, label);
  assertExactObjectKeys(
    record,
    ["account_id", "asset_definition_id", "capacity"],
    label,
  );
  return {
    account_id: requireExactCanonicalI105Account(
      record.account_id,
      `${label}.account_id`,
    ),
    asset_definition_id: requireExactCanonicalAssetDefinitionId(
      record.asset_definition_id,
      `${label}.asset_definition_id`,
    ),
    capacity: requireExactCanonicalQuantity(
      record.capacity,
      `${label}.capacity`,
    ),
  };
};

export const normalizeBaseUrl = (url: string) => {
  const trimmed = url.trim().replace(/\/$/, "");
  if (!trimmed.startsWith("http")) {
    throw new Error("Torii URL must include http or https scheme");
  }
  return trimmed;
};

const BINARY_API_ERROR_CONTENT_TYPES = ["application/x-norito"];
const BINARY_API_ERROR_DETAIL_KEYWORDS =
  /\b(account|invalid|missing|unsupported|expected|forbidden|bad request|internal server error|too many requests|not found|already|failed|failure|timed out|timeout|unavailable|disabled|denied|required|must|rejected|malformed|unknown|ERR_[A-Z0-9_]+)\b/i;

const readResponseHeader = (
  response: Pick<Response, "headers">,
  name: string,
): string => {
  if (!response.headers || typeof response.headers.get !== "function") {
    return "";
  }
  return response.headers.get(name)?.trim() ?? "";
};

const isBinaryApiErrorContentType = (contentType: string) => {
  const normalized = contentType.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  return BINARY_API_ERROR_CONTENT_TYPES.some((candidate) =>
    normalized.includes(candidate),
  );
};

const isBinaryApiErrorSegmentSeparator = (character: string): boolean => {
  const code = character.charCodeAt(0);
  return (
    character === "\ufffd" ||
    (code >= 0 && code <= 8) ||
    (code >= 14 && code <= 31) ||
    (code >= 127 && code <= 159)
  );
};

const splitBinaryApiErrorSegments = (text: string): string[] => {
  const segments: string[] = [];
  let current = "";
  for (const character of text) {
    if (isBinaryApiErrorSegmentSeparator(character)) {
      if (current) {
        segments.push(current);
        current = "";
      }
      continue;
    }
    current += character;
  }
  if (current) {
    segments.push(current);
  }
  return segments;
};

const extractBinaryApiErrorDetail = (text: string): string => {
  const candidates = splitBinaryApiErrorSegments(text)
    .map((segment) => sanitizeErrorMessage(segment))
    .filter(
      (segment) =>
        segment.length >= 4 && BINARY_API_ERROR_DETAIL_KEYWORDS.test(segment),
    );
  return candidates.sort((left, right) => right.length - left.length)[0] ?? "";
};

const GENERIC_API_ERROR_DETAILS = new Set([
  "request failed",
  "forbidden",
  "bad request",
  "internal server error",
  "too many requests",
]);

const normalizeApiErrorDetail = (value: string): string =>
  value.trim().replace(/\.+$/, "").toLowerCase();

const isGenericApiErrorDetail = (value: string): boolean =>
  GENERIC_API_ERROR_DETAILS.has(normalizeApiErrorDetail(value));

const collectApiErrorDetails = (payload: unknown): string[] => {
  if (typeof payload === "string") {
    const detail = payload.trim();
    return detail ? [detail] : [];
  }
  if (typeof payload === "number" || typeof payload === "boolean") {
    return [String(payload)];
  }
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => collectApiErrorDetails(item));
  }
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const record = payload as Record<string, unknown>;
  const priorityKeys = [
    "detail",
    "details",
    "message",
    "error",
    "errors",
    "reason",
    "cause",
  ];
  const details: string[] = [];

  for (const key of priorityKeys) {
    details.push(...collectApiErrorDetails(record[key]));
  }

  for (const [key, value] of Object.entries(record)) {
    if (priorityKeys.includes(key)) {
      continue;
    }
    details.push(...collectApiErrorDetails(value));
  }

  return details;
};

export const extractApiErrorDetail = (payload: unknown): string => {
  const details = collectApiErrorDetails(payload)
    .map((detail) => sanitizeErrorMessage(detail))
    .filter(Boolean);
  return (
    details.find((detail) => !isGenericApiErrorDetail(detail)) ??
    details[0] ??
    ""
  );
};

export const readApiErrorDetail = async (
  response: Pick<Response, "headers" | "text">,
): Promise<string> => {
  const rejectCode = sanitizeErrorMessage(
    readResponseHeader(response, "x-iroha-reject-code"),
  );
  if (rejectCode) {
    return rejectCode;
  }

  const contentType = readResponseHeader(response, "content-type");
  if (isBinaryApiErrorContentType(contentType)) {
    return extractBinaryApiErrorDetail(await response.text().catch(() => ""));
  }

  const text = (await response.text().catch(() => "")).trim();
  if (!text) {
    return "";
  }

  try {
    return sanitizeErrorMessage(
      extractApiErrorDetail(JSON.parse(text)) || text,
    );
  } catch {
    return sanitizeErrorMessage(text);
  }
};

export const formatOnboardingError = (input: {
  status: number;
  statusText: string;
  detail?: string;
}) => {
  const detail = String(input.detail ?? "").trim();
  if (input.status === 403) {
    const guidance =
      "UAID alias registration is disabled on this Torii endpoint. Save the wallet locally instead, or use authority registration if you need the account on-chain.";
    return detail
      ? `Alias registration failed with status ${input.status} (${input.statusText}): ${guidance} Detail: ${detail}`
      : `Alias registration failed with status ${input.status} (${input.statusText}): ${guidance}`;
  }
  return detail
    ? `Alias registration failed with status ${input.status} (${input.statusText}): ${detail}`
    : `Alias registration failed with status ${input.status} (${input.statusText})`;
};

export const normalizeExplorerAccountQrPayload = (
  payload: Record<string, unknown>,
): ExplorerAccountQrResponse => {
  assertExactObjectKeys(
    payload,
    [
      "canonicalId",
      "literal",
      "networkPrefix",
      "errorCorrection",
      "modules",
      "qrVersion",
      "svg",
    ],
    "explorer account QR response",
  );
  const networkPrefix = requireExactPositiveInteger(
    payload.networkPrefix,
    "explorer account QR networkPrefix",
  );
  if (networkPrefix > 0xffff) {
    throw new Error(
      "explorer account QR networkPrefix must fit the current u16 contract.",
    );
  }
  const canonicalId = requireExactCanonicalI105Account(
    payload.canonicalId,
    "explorer account QR canonicalId",
    networkPrefix,
  );
  const literal = requireExactCanonicalI105Account(
    payload.literal,
    "explorer account QR literal",
    networkPrefix,
  );
  if (canonicalId !== literal) {
    throw new Error(
      "explorer account QR canonicalId and literal must be identical.",
    );
  }
  if (payload.errorCorrection !== "M") {
    throw new Error("explorer account QR errorCorrection must be M.");
  }
  if (payload.modules !== 192) {
    throw new Error("explorer account QR modules must be 192.");
  }

  return {
    canonicalId,
    literal,
    networkPrefix,
    errorCorrection: "M",
    modules: 192,
    qrVersion: requireExactPositiveInteger(
      payload.qrVersion,
      "explorer account QR qrVersion",
    ),
    svg: requireExactNonEmptyString(payload.svg, "explorer account QR svg"),
  };
};

export const assertExplorerAccountQrMatchesRequestedAccount = (
  payload: Record<string, unknown>,
  expectedAccountId: string,
): ExplorerAccountQrResponse => {
  const normalized = normalizeExplorerAccountQrPayload(payload);
  if (normalized.literal !== expectedAccountId) {
    throw new Error(
      "Explorer QR response account did not match the requested account.",
    );
  }
  return normalized;
};

export const normalizePublicLaneValidatorsPayload = (
  payload: Record<string, unknown>,
): PublicLaneValidatorsResponseView => {
  assertExactObjectKeys(
    payload,
    ["lane_id", "total", "items"],
    "validators response",
  );
  const laneId = requireExactNonNegativeInteger(
    payload.lane_id,
    "validators.lane_id",
  );
  const total = requireExactNonNegativeInteger(
    payload.total,
    "validators.total",
  );
  const rawItems = toArray(payload.items, "validators.items");

  const items: PublicLaneValidatorRecordView[] = rawItems.map(
    (raw, index): PublicLaneValidatorRecordView => {
      const item = toRecord(raw, `validators.items[${index}]`);
      assertExactObjectKeys(
        item,
        [
          "lane_id",
          "validator",
          "peer_id",
          "stake_account",
          "total_stake",
          "self_stake",
          "status",
          "activation_epoch",
          "activation_height",
          "metadata",
          "last_reward_epoch",
          "authority_source",
        ],
        `validators.items[${index}]`,
      );
      const itemLaneId = requireExactNonNegativeInteger(
        item.lane_id,
        `validators.items[${index}].lane_id`,
      );
      if (itemLaneId !== laneId) {
        throw new Error(
          `validators.items[${index}].lane_id must match validators.lane_id.`,
        );
      }
      const statusRecord = toRecord(
        item.status,
        `validators.items[${index}].status`,
      );
      const statusLabel = `validators.items[${index}].status`;
      const statusType = requireExactNonEmptyString(
        statusRecord.type,
        `${statusLabel}.type`,
      );
      const status: PublicLaneValidatorStatusView = {
        type: statusType,
        activates_at_epoch: null,
        reason: null,
        releases_at_ms: null,
        slash_id: null,
      };
      switch (statusType) {
        case "PendingActivation":
          assertExactObjectKeys(
            statusRecord,
            ["type", "activates_at_epoch"],
            statusLabel,
          );
          status.activates_at_epoch = requireExactNonNegativeInteger(
            statusRecord.activates_at_epoch,
            `${statusLabel}.activates_at_epoch`,
          );
          break;
        case "Active":
        case "Exited":
          assertExactObjectKeys(statusRecord, ["type"], statusLabel);
          break;
        case "Jailed":
          assertExactObjectKeys(statusRecord, ["type", "reason"], statusLabel);
          status.reason = requireExactNonEmptyString(
            statusRecord.reason,
            `${statusLabel}.reason`,
          );
          break;
        case "Exiting":
          assertExactObjectKeys(
            statusRecord,
            ["type", "releases_at_ms"],
            statusLabel,
          );
          status.releases_at_ms = requireExactNonNegativeInteger(
            statusRecord.releases_at_ms,
            `${statusLabel}.releases_at_ms`,
          );
          break;
        case "Slashed":
          assertExactObjectKeys(
            statusRecord,
            ["type", "slash_id"],
            statusLabel,
          );
          status.slash_id = requireExactNonEmptyString(
            statusRecord.slash_id,
            `${statusLabel}.slash_id`,
          );
          break;
        default:
          throw new Error(
            `${statusLabel}.type is not a current status variant.`,
          );
      }
      const authoritySource = requireExactNonEmptyString(
        item.authority_source,
        `validators.items[${index}].authority_source`,
      );
      if (authoritySource !== "staking" && authoritySource !== "manifest") {
        throw new Error(
          `validators.items[${index}].authority_source must be staking or manifest.`,
        );
      }
      return {
        lane_id: itemLaneId,
        validator: requireExactCanonicalI105Account(
          item.validator,
          `validators.items[${index}].validator`,
        ),
        peer_id: requireExactNonEmptyString(
          item.peer_id,
          `validators.items[${index}].peer_id`,
        ),
        stake_account: requireExactCanonicalI105Account(
          item.stake_account,
          `validators.items[${index}].stake_account`,
        ),
        total_stake: requireExactCanonicalQuantity(
          item.total_stake,
          `validators.items[${index}].total_stake`,
        ),
        self_stake: requireExactCanonicalQuantity(
          item.self_stake,
          `validators.items[${index}].self_stake`,
        ),
        status,
        activation_epoch: requireExactNullableInteger(
          item.activation_epoch,
          `validators.items[${index}].activation_epoch`,
        ),
        activation_height: requireExactNullableInteger(
          item.activation_height,
          `validators.items[${index}].activation_height`,
        ),
        last_reward_epoch: requireExactNullableInteger(
          item.last_reward_epoch,
          `validators.items[${index}].last_reward_epoch`,
        ),
        authority_source: authoritySource,
        metadata: requireExactMetadata(
          item.metadata,
          `validators.items[${index}].metadata`,
        ),
      };
    },
  );
  if (total !== items.length) {
    throw new Error("validators.total must equal validators.items.length.");
  }

  return {
    lane_id: laneId,
    total,
    items,
  };
};

export const normalizePublicLaneStakePayload = (
  payload: Record<string, unknown>,
): PublicLaneStakeResponseView => {
  assertExactObjectKeys(
    payload,
    ["lane_id", "total", "items"],
    "stake response",
  );
  const laneId = requireExactNonNegativeInteger(
    payload.lane_id,
    "stake.lane_id",
  );
  const total = requireExactNonNegativeInteger(payload.total, "stake.total");
  const rawItems = toArray(payload.items, "stake.items");

  const items: PublicLaneStakeShareView[] = rawItems.map((raw, index) => {
    const item = toRecord(raw, `stake.items[${index}]`);
    assertExactObjectKeys(
      item,
      [
        "lane_id",
        "validator",
        "staker",
        "bonded",
        "metadata",
        "pending_unbonds",
      ],
      `stake.items[${index}]`,
    );
    const itemLaneId = requireExactNonNegativeInteger(
      item.lane_id,
      `stake.items[${index}].lane_id`,
    );
    if (itemLaneId !== laneId) {
      throw new Error(
        `stake.items[${index}].lane_id must match stake.lane_id.`,
      );
    }
    const rawUnbonds = toArray(
      item.pending_unbonds,
      `stake.items[${index}].pending_unbonds`,
    );
    const pending_unbonds: PublicLaneUnbondingView[] = rawUnbonds.map(
      (unbondRaw, unbondIndex) => {
        const unbond = toRecord(
          unbondRaw,
          `stake.items[${index}].pending_unbonds[${unbondIndex}]`,
        );
        const unbondLabel = `stake.items[${index}].pending_unbonds[${unbondIndex}]`;
        assertExactObjectKeys(
          unbond,
          ["request_id", "amount", "release_at_ms"],
          unbondLabel,
        );
        return {
          request_id: requireExactNonEmptyString(
            unbond.request_id,
            `${unbondLabel}.request_id`,
          ),
          amount: requireExactCanonicalQuantity(
            unbond.amount,
            `${unbondLabel}.amount`,
          ),
          release_at_ms: requireExactNonNegativeInteger(
            unbond.release_at_ms,
            `${unbondLabel}.release_at_ms`,
          ),
        };
      },
    );

    return {
      lane_id: itemLaneId,
      validator: requireExactCanonicalI105Account(
        item.validator,
        `stake.items[${index}].validator`,
      ),
      staker: requireExactCanonicalI105Account(
        item.staker,
        `stake.items[${index}].staker`,
      ),
      bonded: requireExactCanonicalQuantity(
        item.bonded,
        `stake.items[${index}].bonded`,
      ),
      metadata: requireExactMetadata(
        item.metadata,
        `stake.items[${index}].metadata`,
      ),
      pending_unbonds,
    };
  });
  if (total !== items.length) {
    throw new Error("stake.total must equal stake.items.length.");
  }

  return {
    lane_id: laneId,
    total,
    items,
  };
};

export const normalizePublicLaneRewardsPayload = (
  payload: Record<string, unknown>,
): PublicLaneRewardsResponseView => {
  assertExactObjectKeys(
    payload,
    ["lane_id", "total", "items"],
    "rewards response",
  );
  const laneId = requireExactNonNegativeInteger(
    payload.lane_id,
    "rewards.lane_id",
  );
  const total = requireExactNonNegativeInteger(payload.total, "rewards.total");
  const rawItems = toArray(payload.items, "rewards.items");

  const items: PublicLanePendingRewardView[] = rawItems.map((raw, index) => {
    const item = toRecord(raw, `rewards.items[${index}]`);
    assertExactObjectKeys(
      item,
      [
        "lane_id",
        "account",
        "asset",
        "last_claimed_epoch",
        "pending_through_epoch",
        "amount",
      ],
      `rewards.items[${index}]`,
    );
    const itemLaneId = requireExactNonNegativeInteger(
      item.lane_id,
      `rewards.items[${index}].lane_id`,
    );
    if (itemLaneId !== laneId) {
      throw new Error(
        `rewards.items[${index}].lane_id must match rewards.lane_id.`,
      );
    }
    return {
      lane_id: itemLaneId,
      account: requireExactCanonicalI105Account(
        item.account,
        `rewards.items[${index}].account`,
      ),
      asset: requireExactCanonicalAssetHoldingId(
        item.asset,
        `rewards.items[${index}].asset`,
      ),
      last_claimed_epoch: requireExactNonNegativeInteger(
        item.last_claimed_epoch,
        `rewards.items[${index}].last_claimed_epoch`,
      ),
      pending_through_epoch: requireExactNonNegativeInteger(
        item.pending_through_epoch,
        `rewards.items[${index}].pending_through_epoch`,
      ),
      amount: requireExactCanonicalQuantity(
        item.amount,
        `rewards.items[${index}].amount`,
      ),
    };
  });
  if (total !== items.length) {
    throw new Error("rewards.total must equal rewards.items.length.");
  }

  return {
    lane_id: laneId,
    total,
    items,
  };
};

export const normalizeNexusLifecyclePayload = (
  payload: Record<string, unknown>,
): NexusLifecycleView => {
  assertExactObjectKeys(
    payload,
    [
      "version",
      "lane_count",
      "lanes",
      "catalog_hash",
      "incarnations",
      "incarnation_root",
    ],
    "nexus lifecycle",
  );
  const rawLanes = toArray(payload.lanes, "nexus lifecycle.lanes");
  const lanes = rawLanes.map((rawLane, index): NexusLifecycleLaneView => {
    const lane = toRecord(rawLane, `nexus lifecycle.lanes[${index}]`);
    assertExactObjectKeys(
      lane,
      [
        "id",
        "shard_id",
        "dataspace_id",
        "alias",
        "description",
        "visibility",
        "lane_type",
        "governance",
        "settlement",
        "storage",
        "proof_scheme",
        "manifest_policy",
        "confidential_compute",
        "scheduler",
        "settlement_buffer",
        "metadata",
      ],
      `nexus lifecycle.lanes[${index}]`,
    );
    return {
      id: requireExactU32(lane.id, `nexus lifecycle.lanes[${index}].id`),
      shard_id:
        lane.shard_id === null
          ? null
          : requireExactU32(
              lane.shard_id,
              `nexus lifecycle.lanes[${index}].shard_id`,
            ),
      dataspace_id: toCanonicalNonNegativeDecimalString(
        lane.dataspace_id,
        `nexus lifecycle.lanes[${index}].dataspace_id`,
      ),
      alias: toStringValue(lane.alias, `nexus lifecycle.lanes[${index}].alias`),
      description: toNullableExactString(
        lane.description,
        `nexus lifecycle.lanes[${index}].description`,
      ),
      visibility: requireExactEnum(
        lane.visibility,
        `nexus lifecycle.lanes[${index}].visibility`,
        ["public", "restricted"] as const,
      ),
      lane_type: toNullableExactString(
        lane.lane_type,
        `nexus lifecycle.lanes[${index}].lane_type`,
      ),
      governance: toNullableExactString(
        lane.governance,
        `nexus lifecycle.lanes[${index}].governance`,
      ),
      settlement: toNullableExactString(
        lane.settlement,
        `nexus lifecycle.lanes[${index}].settlement`,
      ),
      storage: requireExactEnum(
        lane.storage,
        `nexus lifecycle.lanes[${index}].storage`,
        ["full_replica", "commitment_only", "split_replica"] as const,
      ),
      proof_scheme: requireExactEnum(
        lane.proof_scheme,
        `nexus lifecycle.lanes[${index}].proof_scheme`,
        ["merkle_sha256"] as const,
      ),
      manifest_policy: requireExactEnum(
        lane.manifest_policy,
        `nexus lifecycle.lanes[${index}].manifest_policy`,
        ["strict", "audit"] as const,
      ),
      confidential_compute: normalizeLifecycleConfidentialCompute(
        lane.confidential_compute,
        `nexus lifecycle.lanes[${index}].confidential_compute`,
      ),
      scheduler: normalizeLifecycleScheduler(
        lane.scheduler,
        `nexus lifecycle.lanes[${index}].scheduler`,
      ),
      settlement_buffer: normalizeLifecycleSettlementBuffer(
        lane.settlement_buffer,
        `nexus lifecycle.lanes[${index}].settlement_buffer`,
      ),
      metadata: toStringMetadataRecord(
        lane.metadata,
        `nexus lifecycle.lanes[${index}].metadata`,
      ),
    };
  });
  const laneCount = requireExactU32(
    payload.lane_count,
    "nexus lifecycle.lane_count",
  );
  if (laneCount < 1) {
    throw new Error("nexus lifecycle.lane_count must be greater than zero.");
  }
  if (lanes.length < 1) {
    throw new Error("nexus lifecycle.lanes must not be empty.");
  }
  for (let index = 0; index < lanes.length; index += 1) {
    const lane = lanes[index];
    if (lane.id >= laneCount) {
      throw new Error("nexus lifecycle lane id must be below lane_count.");
    }
    if (index > 0 && lanes[index - 1].id >= lane.id) {
      throw new Error(
        "nexus lifecycle lanes must be ordered by unique lane id.",
      );
    }
  }
  const incarnations = toArray(
    payload.incarnations,
    "nexus lifecycle.incarnations",
  ).map((raw, index): NexusLifecycleIncarnationView => {
    const record = toRecord(raw, `nexus lifecycle.incarnations[${index}]`);
    assertExactObjectKeys(
      record,
      ["lane_id", "incarnation"],
      `nexus lifecycle.incarnations[${index}]`,
    );
    return {
      lane_id: requireExactU32(
        record.lane_id,
        `nexus lifecycle.incarnations[${index}].lane_id`,
      ),
      incarnation: toCanonicalHashLiteral(
        record.incarnation,
        `nexus lifecycle.incarnations[${index}].incarnation`,
      ),
    };
  });
  if (
    incarnations.length !== lanes.length ||
    incarnations.some((entry, index) => entry.lane_id !== lanes[index].id)
  ) {
    throw new Error(
      "nexus lifecycle incarnations must exactly cover the ordered active lanes.",
    );
  }
  const version = requireExactNonNegativeInteger(
    payload.version,
    "nexus lifecycle.version",
  );
  if (version !== 1) {
    throw new Error("nexus lifecycle.version must be 1.");
  }
  return {
    version,
    lane_count: laneCount,
    lanes,
    catalog_hash: toCanonicalHashLiteral(
      payload.catalog_hash,
      "nexus lifecycle.catalog_hash",
    ),
    incarnations,
    incarnation_root: toCanonicalHashLiteral(
      payload.incarnation_root,
      "nexus lifecycle.incarnation_root",
    ),
  };
};

type JsonParseSourceContext = {
  source?: string;
};

type JsonParseWithSource = (
  text: string,
  reviver: (
    this: unknown,
    key: string,
    value: unknown,
    context?: JsonParseSourceContext,
  ) => unknown,
) => unknown;

export const parseNexusLifecycleJson = (text: string): NexusLifecycleView => {
  const payload = (JSON.parse as JsonParseWithSource)(
    text,
    (key, value, context) => {
      if (key !== "dataspace_id" || typeof value !== "number") {
        return value;
      }
      // JSON.parse has already rounded an unsafe integer by the time the
      // reviver receives `value`. Modern Electron/Node supplies the original
      // numeric token as context.source, so retain that exact decimal lexeme.
      // On an older runtime, leaving `value` intact makes normalization reject
      // unsafe numbers instead of silently selecting the wrong dataspace.
      return context?.source ?? value;
    },
  );
  return normalizeNexusLifecyclePayload(toRecord(payload, "nexus lifecycle"));
};

export const sanitizeFetchHeaders = (
  headers: unknown,
): HeadersInit | undefined => {
  if (!headers) return undefined;

  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return Array.from(headers.entries());
  }

  if (Array.isArray(headers)) {
    return headers
      .filter(
        (entry): entry is [unknown, unknown] =>
          Array.isArray(entry) && entry.length >= 2,
      )
      .map<[string, string]>(([key, value]) => [String(key), String(value)]);
  }

  if (typeof headers === "object") {
    const normalized: Record<string, string> = {};
    for (const [key, value] of Object.entries(
      headers as Record<string, unknown>,
    )) {
      if (value === undefined || value === null) continue;
      normalized[key] = String(value);
    }
    return normalized;
  }

  return undefined;
};

export const sanitizeFetchInit = (
  init?: Parameters<typeof fetch>[1],
): Parameters<typeof fetch>[1] | undefined => {
  if (!init) return init;
  const headers = sanitizeFetchHeaders((init as { headers?: unknown }).headers);
  if (!headers) return init;
  return {
    ...init,
    headers,
  };
};
