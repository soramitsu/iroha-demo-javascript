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
