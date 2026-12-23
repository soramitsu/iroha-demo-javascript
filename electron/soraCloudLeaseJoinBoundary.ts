import type { buildSoracloudHfSharedLeaseJoinDraft } from "@iroha/iroha-js";

export const SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL =
  "soracloud:confirm-hf-lease-join";

export type SoraCloudLeaseJoinConfirmation = Readonly<{
  accountId: string;
  toriiUrl: string;
  networkId: string;
  repoId: string;
  revision: string;
  serviceName: string;
  apartmentName: string | null;
  storageClass: "hot" | "warm" | "cold";
  leaseTermMs: number;
  leaseAssetDefinitionId: string;
  baseFee: string;
}>;

const CANONICAL_QUANTITY = /^(?:0|[1-9]\d*)(?:\.(?:\d{0,27}[1-9]))?$/u;
const EXPECTED_KEYS = new Set([
  "accountId",
  "toriiUrl",
  "networkId",
  "repoId",
  "revision",
  "serviceName",
  "apartmentName",
  "storageClass",
  "leaseTermMs",
  "leaseAssetDefinitionId",
  "baseFee",
]);

const isCanonicalText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.trim() === value;

export const isSoraCloudLeaseJoinConfirmation = (
  value: unknown,
): value is SoraCloudLeaseJoinConfirmation => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  if (
    Object.keys(record).length !== EXPECTED_KEYS.size ||
    Object.keys(record).some((key) => !EXPECTED_KEYS.has(key))
  ) {
    return false;
  }
  return (
    isCanonicalText(record.accountId) &&
    isCanonicalText(record.toriiUrl) &&
    isCanonicalText(record.networkId) &&
    isCanonicalText(record.repoId) &&
    isCanonicalText(record.revision) &&
    isCanonicalText(record.serviceName) &&
    (record.apartmentName === null || isCanonicalText(record.apartmentName)) &&
    (record.storageClass === "hot" ||
      record.storageClass === "warm" ||
      record.storageClass === "cold") &&
    Number.isSafeInteger(record.leaseTermMs) &&
    (record.leaseTermMs as number) > 0 &&
    isCanonicalText(record.leaseAssetDefinitionId) &&
    isCanonicalText(record.baseFee) &&
    CANONICAL_QUANTITY.test(record.baseFee)
  );
};

type SoraCloudLeaseJoinPayload = ReturnType<
  typeof buildSoracloudHfSharedLeaseJoinDraft
>["payload"];

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Requires Torii's decoded draft to be exactly the join the wallet signed. */
export const requireExactSoraCloudJoinInstruction = (
  decoded: unknown,
  expected: {
    payload: SoraCloudLeaseJoinPayload;
    signer: string;
    signature: string;
  },
): Record<string, unknown> => {
  if (!isPlainRecord(decoded)) {
    throw new Error("SoraCloud lease draft instruction must be an object.");
  }
  const variants = Object.keys(decoded);
  if (
    variants.length !== 1 ||
    variants[0] !== "JoinSoracloudHfSharedLease" ||
    !isPlainRecord(decoded.JoinSoracloudHfSharedLease)
  ) {
    throw new Error(
      "SoraCloud lease draft must decode as exactly JoinSoracloudHfSharedLease.",
    );
  }
  const instruction = decoded.JoinSoracloudHfSharedLease;
  const expectedKeys = [
    "repo_id",
    "resolved_revision",
    "service_name",
    "apartment_name",
    "storage_class",
    "lease_term_ms",
    "lease_asset_definition_id",
    "base_fee",
    "provenance",
  ];
  if (
    expectedKeys.some(
      (field) => !Object.prototype.hasOwnProperty.call(instruction, field),
    ) ||
    Object.keys(instruction).some((field) => !expectedKeys.includes(field))
  ) {
    throw new Error("SoraCloud lease draft instruction has invalid fields.");
  }
  const storageClass = instruction.storage_class;
  const expectedStorageClass =
    expected.payload.storage_class[0].toUpperCase() +
    expected.payload.storage_class.slice(1);
  if (
    !isPlainRecord(storageClass) ||
    Object.keys(storageClass).length !== 2 ||
    storageClass.type !== expectedStorageClass ||
    storageClass.value !== null
  ) {
    throw new Error("SoraCloud lease draft storage class does not match.");
  }
  const provenance = instruction.provenance;
  if (
    !isPlainRecord(provenance) ||
    Object.keys(provenance).length !== 2 ||
    provenance.signer !== expected.signer ||
    provenance.signature !== expected.signature
  ) {
    throw new Error("SoraCloud lease draft provenance does not match.");
  }
  const comparisons: Array<[unknown, unknown, string]> = [
    [instruction.repo_id, expected.payload.repo_id, "repo_id"],
    [
      instruction.resolved_revision,
      expected.payload.revision,
      "resolved_revision",
    ],
    [instruction.service_name, expected.payload.service_name, "service_name"],
    [
      instruction.apartment_name,
      expected.payload.apartment_name,
      "apartment_name",
    ],
    [
      instruction.lease_term_ms,
      expected.payload.lease_term_ms,
      "lease_term_ms",
    ],
    [
      instruction.lease_asset_definition_id,
      expected.payload.lease_asset_definition_id,
      "lease_asset_definition_id",
    ],
    [instruction.base_fee, expected.payload.base_fee, "base_fee"],
  ];
  const mismatch = comparisons.find(([actual, wanted]) => actual !== wanted);
  if (mismatch) {
    throw new Error(
      `SoraCloud lease draft ${mismatch[2]} does not match the reviewed join.`,
    );
  }
  return decoded;
};
