import type {
  SoraCloudHfLeaseAuditEventView,
  SoraCloudHfLeaseMemberView,
  SoraCloudHfLeasePoolView,
  SoraCloudHfLeaseStatusResponseView,
  SoraCloudHfQueuedWindowView,
  SoraCloudHfSourceView,
  SoraCloudStorageClassView,
} from "@/types/iroha";

export const SORACLOUD_STORAGE_KEY = "iroha-demo:soracloud";

export const SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES = Object.freeze({
  status: true,
  join: true,
  leave: false,
  renew: false,
  unavailableReason:
    "The installed @iroha/iroha-js release has no typed HF lease leave/renew provenance and instruction codecs.",
});

export interface SoraCloudHfLeaseSelectorInput {
  repoId: string;
  revision: string;
  storageClass: SoraCloudStorageClassView;
  leaseTermMs: number;
  accountId?: string;
}

export interface NormalizedSoraCloudHfLeaseSelector {
  repoId: string;
  revision: string;
  storageClass: SoraCloudStorageClassView;
  leaseTermMs: number;
  accountId?: string;
}

const HF_REPO_ID_RE =
  /^(?!.*(?:--|\.\.))[A-Za-z0-9](?:[A-Za-z0-9._-]{0,94}[A-Za-z0-9])?\/[A-Za-z0-9](?:[A-Za-z0-9._-]{0,94}[A-Za-z0-9])?$/u;
const HF_COMMIT_OID_RE = /^[0-9a-f]{40}$/u;
const CANONICAL_HASH_RE = /^hash:[0-9A-F]{64}#[0-9A-F]{4}$/u;
const CANONICAL_QUANTITY_RE = /^(?:0|[1-9]\d*)(?:\.(?:\d{0,27}[1-9]))?$/u;
const CANONICAL_ASSET_DEFINITION_RE = /^[1-9A-HJ-NP-Za-km-z]+$/u;
const CANONICAL_IROHA_NAME_RE = /^[^\p{Cc}\p{White_Space}@#$]+$/u;

const canonicalHashChecksum = (body: string): string => {
  let crc = 0xffff;
  const consume = (byte: number) => {
    crc ^= (byte & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        (crc & 0x8000) !== 0
          ? ((crc << 1) ^ 0x1021) & 0xffff
          : (crc << 1) & 0xffff;
    }
  };
  for (const byte of new TextEncoder().encode(`hash:${body}`)) consume(byte);
  return crc.toString(16).toUpperCase().padStart(4, "0");
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hasOwn = (value: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

const requireRecord = (
  value: unknown,
  label: string,
): Record<string, unknown> => {
  if (!isRecord(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value;
};

const requireExactKeys = (
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
  label: string,
): void => {
  const allowed = new Set([...required, ...optional]);
  const missing = required.filter((key) => !hasOwn(value, key));
  const unexpected = Object.keys(value).filter((key) => !allowed.has(key));
  if (missing.length || unexpected.length) {
    const details = [
      missing.length ? `missing ${missing.join(", ")}` : "",
      unexpected.length ? `unexpected ${unexpected.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("; ");
    throw new Error(`${label} has invalid fields (${details}).`);
  }
};

const requireCanonicalText = (value: unknown, label: string): string => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.trim() !== value ||
    [...value].some((character) => {
      const codePoint = character.codePointAt(0);
      return (
        codePoint !== undefined && (codePoint <= 0x1f || codePoint === 0x7f)
      );
    })
  ) {
    throw new Error(`${label} must be canonical non-empty text.`);
  }
  return value;
};

const requireNullableText = (value: unknown, label: string): string | null =>
  value === null ? null : requireCanonicalText(value, label);

const requireSafeInteger = (
  value: unknown,
  label: string,
  options: { positive?: boolean; u32?: boolean } = {},
): number => {
  if (
    !Number.isSafeInteger(value) ||
    (value as number) < (options.positive ? 1 : 0) ||
    (options.u32 && (value as number) > 0xffff_ffff)
  ) {
    throw new Error(
      `${label} must be a ${options.positive ? "positive" : "non-negative"} safe integer.`,
    );
  }
  return value as number;
};

const requireSchemaV1 = (value: unknown, label: string): 1 => {
  if (value !== 1) {
    throw new Error(`${label} must be 1.`);
  }
  return 1;
};

const requireHash = (value: unknown, label: string): string => {
  const literal = requireCanonicalText(value, label);
  if (!CANONICAL_HASH_RE.test(literal)) {
    throw new Error(`${label} must be a canonical Norito hash literal.`);
  }
  const [body, checksum] = literal.slice("hash:".length).split("#");
  if (
    (Number.parseInt(body.slice(-2), 16) & 1) !== 1 ||
    checksum !== canonicalHashChecksum(body)
  ) {
    throw new Error(`${label} must be a canonical Norito hash literal.`);
  }
  return literal;
};

const requireQuantity = (
  value: unknown,
  label: string,
  options: { positive?: boolean } = {},
): string => {
  const literal = requireCanonicalText(value, label);
  if (
    !CANONICAL_QUANTITY_RE.test(literal) ||
    (options.positive && literal === "0")
  ) {
    throw new Error(
      `${label} must be a canonical ${options.positive ? "positive " : ""}Quantity string.`,
    );
  }
  return literal;
};

const requireAssetDefinition = (value: unknown, label: string): string => {
  const literal = requireCanonicalText(value, label);
  if (
    literal.length > 64 ||
    !CANONICAL_ASSET_DEFINITION_RE.test(literal) ||
    literal.includes("#")
  ) {
    throw new Error(`${label} must be a canonical Base58 asset definition ID.`);
  }
  return literal;
};

const requireIrohaName = (value: unknown, label: string): string => {
  const literal = requireCanonicalText(value, label);
  if (
    new TextEncoder().encode(literal).length > 255 ||
    literal.normalize("NFC") !== literal ||
    !CANONICAL_IROHA_NAME_RE.test(literal)
  ) {
    throw new Error(`${label} must use exact canonical Iroha Name spelling.`);
  }
  return literal;
};

const requireNullableIrohaName = (
  value: unknown,
  label: string,
): string | null => (value === null ? null : requireIrohaName(value, label));

const requireUniqueNames = (value: unknown, label: string): string[] => {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array.`);
  }
  const names = value.map((entry, index) =>
    requireIrohaName(entry, `${label}[${index}]`),
  );
  if (new Set(names).size !== names.length) {
    throw new Error(`${label} must not contain duplicates.`);
  }
  return names;
};

const requireTaggedUnit = <T extends string>(
  value: unknown,
  tag: "status" | "action",
  allowed: readonly T[],
  label: string,
): { [K in typeof tag]: T } & { value: null } => {
  const record = requireRecord(value, label);
  requireExactKeys(record, [tag, "value"], [], label);
  const literal = requireCanonicalText(record[tag], `${label}.${tag}`) as T;
  if (!allowed.includes(literal) || record.value !== null) {
    throw new Error(`${label} is not a supported first-release ${tag}.`);
  }
  return { [tag]: literal, value: null } as {
    [K in typeof tag]: T;
  } & { value: null };
};

export const normalizeSoraCloudHfLeaseSelector = (
  input: SoraCloudHfLeaseSelectorInput,
): NormalizedSoraCloudHfLeaseSelector => {
  const repoId = requireCanonicalText(input.repoId, "Hugging Face repo");
  if (
    new TextEncoder().encode(repoId).length > 96 ||
    repoId.toLowerCase().endsWith(".git") ||
    !HF_REPO_ID_RE.test(repoId)
  ) {
    throw new Error(
      "Hugging Face repo must be one exact namespace/repository identifier.",
    );
  }
  const revision = requireCanonicalText(
    input.revision,
    "Hugging Face revision",
  );
  if (!HF_COMMIT_OID_RE.test(revision)) {
    throw new Error(
      "Hugging Face revision must be a full 40-character lowercase commit OID.",
    );
  }
  if (!(["hot", "warm", "cold"] as const).includes(input.storageClass)) {
    throw new Error("SoraCloud storage class must be hot, warm, or cold.");
  }
  const leaseTermMs = requireSafeInteger(input.leaseTermMs, "Lease term", {
    positive: true,
  });
  const accountId = input.accountId?.trim();
  return {
    repoId,
    revision,
    storageClass: input.storageClass,
    leaseTermMs,
    ...(accountId ? { accountId } : {}),
  };
};

export const buildSoraCloudHfLeaseStatusQuery = (
  input: SoraCloudHfLeaseSelectorInput,
): URLSearchParams => {
  const normalized = normalizeSoraCloudHfLeaseSelector(input);
  const query = new URLSearchParams({
    repo_id: normalized.repoId,
    revision: normalized.revision,
    storage_class: normalized.storageClass,
    lease_term_ms: String(normalized.leaseTermMs),
  });
  if (normalized.accountId) {
    query.set("account_id", normalized.accountId);
  }
  return query;
};

const normalizeSource = (
  value: unknown,
  label: string,
): SoraCloudHfSourceView => {
  const source = requireRecord(value, label);
  requireExactKeys(
    source,
    [
      "schema_version",
      "source_id",
      "repo_id",
      "resolved_revision",
      "created_at_ms",
      "updated_at_ms",
    ],
    [],
    label,
  );
  const createdAtMs = requireSafeInteger(
    source.created_at_ms,
    `${label}.created_at_ms`,
    { positive: true },
  );
  const updatedAtMs = requireSafeInteger(
    source.updated_at_ms,
    `${label}.updated_at_ms`,
    { positive: true },
  );
  if (updatedAtMs < createdAtMs) {
    throw new Error(`${label}.updated_at_ms must not precede created_at_ms.`);
  }
  const selector = normalizeSoraCloudHfLeaseSelector({
    repoId: source.repo_id as string,
    revision: source.resolved_revision as string,
    storageClass: "warm",
    leaseTermMs: 1,
  });
  return {
    schema_version: requireSchemaV1(
      source.schema_version,
      `${label}.schema_version`,
    ),
    source_id: requireHash(source.source_id, `${label}.source_id`),
    repo_id: selector.repoId,
    resolved_revision: selector.revision,
    created_at_ms: createdAtMs,
    updated_at_ms: updatedAtMs,
  };
};

const normalizeQueuedWindow = (
  value: unknown,
  label: string,
): SoraCloudHfQueuedWindowView => {
  const window = requireRecord(value, label);
  requireExactKeys(
    window,
    [
      "sponsor_account_id",
      "lease_asset_definition_id",
      "base_fee",
      "sponsored_at_ms",
      "window_started_at_ms",
      "window_expires_at_ms",
      "service_name",
      "apartment_name",
    ],
    [],
    label,
  );
  const sponsoredAtMs = requireSafeInteger(
    window.sponsored_at_ms,
    `${label}.sponsored_at_ms`,
    { positive: true },
  );
  const startedAtMs = requireSafeInteger(
    window.window_started_at_ms,
    `${label}.window_started_at_ms`,
    { positive: true },
  );
  const expiresAtMs = requireSafeInteger(
    window.window_expires_at_ms,
    `${label}.window_expires_at_ms`,
    { positive: true },
  );
  if (startedAtMs < sponsoredAtMs || expiresAtMs <= startedAtMs) {
    throw new Error(`${label} contains an invalid queued lease window.`);
  }
  return {
    sponsor_account_id: requireCanonicalText(
      window.sponsor_account_id,
      `${label}.sponsor_account_id`,
    ),
    lease_asset_definition_id: requireAssetDefinition(
      window.lease_asset_definition_id,
      `${label}.lease_asset_definition_id`,
    ),
    base_fee: requireQuantity(window.base_fee, `${label}.base_fee`, {
      positive: true,
    }),
    sponsored_at_ms: sponsoredAtMs,
    window_started_at_ms: startedAtMs,
    window_expires_at_ms: expiresAtMs,
    service_name: requireIrohaName(
      window.service_name,
      `${label}.service_name`,
    ),
    apartment_name: requireNullableIrohaName(
      window.apartment_name,
      `${label}.apartment_name`,
    ),
  };
};

const normalizePool = (
  value: unknown,
  label: string,
): SoraCloudHfLeasePoolView => {
  const pool = requireRecord(value, label);
  requireExactKeys(
    pool,
    [
      "schema_version",
      "pool_id",
      "source_id",
      "storage_class",
      "lease_asset_definition_id",
      "base_fee",
      "lease_term_ms",
      "window_started_at_ms",
      "window_expires_at_ms",
      "active_member_count",
      "status",
      "queued_next_window",
    ],
    [],
    label,
  );
  const storageClass = pool.storage_class;
  if (
    storageClass !== "hot" &&
    storageClass !== "warm" &&
    storageClass !== "cold"
  ) {
    throw new Error(`${label}.storage_class is invalid.`);
  }
  const startedAtMs = requireSafeInteger(
    pool.window_started_at_ms,
    `${label}.window_started_at_ms`,
    { positive: true },
  );
  const expiresAtMs = requireSafeInteger(
    pool.window_expires_at_ms,
    `${label}.window_expires_at_ms`,
    { positive: true },
  );
  if (expiresAtMs <= startedAtMs) {
    throw new Error(`${label}.window_expires_at_ms must follow its start.`);
  }
  return {
    schema_version: requireSchemaV1(
      pool.schema_version,
      `${label}.schema_version`,
    ),
    pool_id: requireHash(pool.pool_id, `${label}.pool_id`),
    source_id: requireHash(pool.source_id, `${label}.source_id`),
    storage_class: storageClass as SoraCloudStorageClassView,
    lease_asset_definition_id: requireAssetDefinition(
      pool.lease_asset_definition_id,
      `${label}.lease_asset_definition_id`,
    ),
    base_fee: requireQuantity(pool.base_fee, `${label}.base_fee`, {
      positive: true,
    }),
    lease_term_ms: requireSafeInteger(
      pool.lease_term_ms,
      `${label}.lease_term_ms`,
      { positive: true },
    ),
    window_started_at_ms: startedAtMs,
    window_expires_at_ms: expiresAtMs,
    active_member_count: requireSafeInteger(
      pool.active_member_count,
      `${label}.active_member_count`,
      { u32: true },
    ),
    status: requireTaggedUnit(
      pool.status,
      "status",
      ["Active", "Draining", "Expired", "Retired"],
      `${label}.status`,
    ),
    queued_next_window:
      pool.queued_next_window === null
        ? null
        : normalizeQueuedWindow(
            pool.queued_next_window,
            `${label}.queued_next_window`,
          ),
  };
};

const normalizeMember = (
  value: unknown,
  label: string,
): SoraCloudHfLeaseMemberView => {
  const member = requireRecord(value, label);
  requireExactKeys(
    member,
    [
      "schema_version",
      "pool_id",
      "source_id",
      "account_id",
      "status",
      "joined_at_ms",
      "updated_at_ms",
      "total_paid",
      "total_refunded",
      "last_charge",
      "service_bindings",
      "apartment_bindings",
    ],
    [],
    label,
  );
  const joinedAtMs = requireSafeInteger(
    member.joined_at_ms,
    `${label}.joined_at_ms`,
    { positive: true },
  );
  const updatedAtMs = requireSafeInteger(
    member.updated_at_ms,
    `${label}.updated_at_ms`,
    { positive: true },
  );
  if (updatedAtMs < joinedAtMs) {
    throw new Error(`${label}.updated_at_ms must not precede joined_at_ms.`);
  }
  return {
    schema_version: requireSchemaV1(
      member.schema_version,
      `${label}.schema_version`,
    ),
    pool_id: requireHash(member.pool_id, `${label}.pool_id`),
    source_id: requireHash(member.source_id, `${label}.source_id`),
    account_id: requireCanonicalText(member.account_id, `${label}.account_id`),
    status: requireTaggedUnit(
      member.status,
      "status",
      ["Active", "Left"],
      `${label}.status`,
    ),
    joined_at_ms: joinedAtMs,
    updated_at_ms: updatedAtMs,
    total_paid: requireQuantity(member.total_paid, `${label}.total_paid`),
    total_refunded: requireQuantity(
      member.total_refunded,
      `${label}.total_refunded`,
    ),
    last_charge: requireQuantity(member.last_charge, `${label}.last_charge`),
    service_bindings: requireUniqueNames(
      member.service_bindings,
      `${label}.service_bindings`,
    ),
    apartment_bindings: requireUniqueNames(
      member.apartment_bindings,
      `${label}.apartment_bindings`,
    ),
  };
};

const normalizeAuditEvent = (
  value: unknown,
  label: string,
): SoraCloudHfLeaseAuditEventView => {
  const event = requireRecord(value, label);
  requireExactKeys(
    event,
    [
      "schema_version",
      "sequence",
      "action",
      "pool_id",
      "source_id",
      "account_id",
      "occurred_at_ms",
      "active_member_count",
      "charged",
      "refunded",
      "lease_expires_at_ms",
      "service_name",
      "apartment_name",
    ],
    ["failure_reason"],
    label,
  );
  const action = requireTaggedUnit(
    event.action,
    "action",
    [
      "CreateWindow",
      "Join",
      "Leave",
      "Renew",
      "Activate",
      "ActivationFailed",
      "Retire",
    ],
    `${label}.action`,
  );
  const failureReason = hasOwn(event, "failure_reason")
    ? requireNullableText(event.failure_reason, `${label}.failure_reason`)
    : null;
  if (action.action === "ActivationFailed" && !failureReason) {
    throw new Error(
      `${label}.failure_reason is required for ActivationFailed.`,
    );
  }
  if (action.action !== "ActivationFailed" && failureReason !== null) {
    throw new Error(
      `${label}.failure_reason is only valid for ActivationFailed.`,
    );
  }
  return {
    schema_version: requireSchemaV1(
      event.schema_version,
      `${label}.schema_version`,
    ),
    sequence: requireSafeInteger(event.sequence, `${label}.sequence`, {
      positive: true,
    }),
    action,
    pool_id: requireHash(event.pool_id, `${label}.pool_id`),
    source_id: requireHash(event.source_id, `${label}.source_id`),
    account_id: requireCanonicalText(event.account_id, `${label}.account_id`),
    occurred_at_ms: requireSafeInteger(
      event.occurred_at_ms,
      `${label}.occurred_at_ms`,
      { positive: true },
    ),
    active_member_count: requireSafeInteger(
      event.active_member_count,
      `${label}.active_member_count`,
      { u32: true },
    ),
    charged: requireQuantity(event.charged, `${label}.charged`),
    refunded: requireQuantity(event.refunded, `${label}.refunded`),
    lease_expires_at_ms: requireSafeInteger(
      event.lease_expires_at_ms,
      `${label}.lease_expires_at_ms`,
      { positive: true },
    ),
    ...(failureReason ? { failure_reason: failureReason } : {}),
    service_name: requireNullableIrohaName(
      event.service_name,
      `${label}.service_name`,
    ),
    apartment_name: requireNullableIrohaName(
      event.apartment_name,
      `${label}.apartment_name`,
    ),
  };
};

export const normalizeSoraCloudHfLeaseStatusPayload = (
  value: unknown,
  expected?: SoraCloudHfLeaseSelectorInput,
): SoraCloudHfLeaseStatusResponseView => {
  const label = "SoraCloud HF lease status response";
  const response = requireRecord(value, label);
  requireExactKeys(
    response,
    [
      "schema_version",
      "source",
      "pool",
      "member",
      "latest_audit_event",
      "audit_event_count",
      "storage_base_fee",
    ],
    [],
    label,
  );
  const source = normalizeSource(response.source, `${label}.source`);
  const pool =
    response.pool === null
      ? null
      : normalizePool(response.pool, `${label}.pool`);
  const member =
    response.member === null
      ? null
      : normalizeMember(response.member, `${label}.member`);
  const latestAuditEvent =
    response.latest_audit_event === null
      ? null
      : normalizeAuditEvent(
          response.latest_audit_event,
          `${label}.latest_audit_event`,
        );
  if (pool && pool.source_id !== source.source_id) {
    throw new Error(`${label}.pool source identity does not match source.`);
  }
  if (
    member &&
    (!pool ||
      member.pool_id !== pool.pool_id ||
      member.source_id !== source.source_id)
  ) {
    throw new Error(`${label}.member identity does not match its pool.`);
  }
  if (
    latestAuditEvent &&
    (!pool ||
      latestAuditEvent.pool_id !== pool.pool_id ||
      latestAuditEvent.source_id !== source.source_id)
  ) {
    throw new Error(
      `${label}.latest_audit_event identity does not match pool.`,
    );
  }
  if (expected) {
    const selector = normalizeSoraCloudHfLeaseSelector(expected);
    if (
      source.repo_id !== selector.repoId ||
      source.resolved_revision !== selector.revision ||
      (pool !== null &&
        (pool.storage_class !== selector.storageClass ||
          pool.lease_term_ms !== selector.leaseTermMs)) ||
      (selector.accountId && member && member.account_id !== selector.accountId)
    ) {
      throw new Error(`${label} does not match the exact requested lease.`);
    }
  }
  return {
    schema_version: requireSchemaV1(
      response.schema_version,
      `${label}.schema_version`,
    ),
    source,
    pool,
    member,
    latest_audit_event: latestAuditEvent,
    audit_event_count: requireSafeInteger(
      response.audit_event_count,
      `${label}.audit_event_count`,
      { u32: true },
    ),
    storage_base_fee: requireQuantity(
      response.storage_base_fee,
      `${label}.storage_base_fee`,
    ),
  };
};

export const validateSoraCloudServiceName = (value: string): boolean => {
  try {
    requireIrohaName(value, "Service name");
    return true;
  } catch {
    return false;
  }
};

export const validateSoraCloudLeaseAssetDefinitionId = (
  value: string,
): boolean => {
  try {
    requireAssetDefinition(value, "Lease asset definition");
    return true;
  } catch {
    return false;
  }
};

export const validateSoraCloudBaseFee = (value: string): boolean => {
  try {
    requireQuantity(value, "Base fee", { positive: true });
    return true;
  } catch {
    return false;
  }
};

export const isActiveSoraCloudHfLeaseMember = (
  status: SoraCloudHfLeaseStatusResponseView | null,
): boolean => status?.member?.status.status === "Active";
