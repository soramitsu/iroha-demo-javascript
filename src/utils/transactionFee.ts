import {
  areAssetDefinitionIdsEquivalent,
  deriveAssetSymbol,
  formatAssetDefinitionLabel,
} from "@/utils/assetId";

const SORA_XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";

type Translate = (
  key: string,
  params?: Record<string, string | number>,
) => string;

/** Current bridge representation of one finalized Nexus fee receipt. */
export type TransactionFeeLike = {
  amount: string;
  assetId: string;
};

const trim = (value: unknown) => String(value ?? "").trim();
const CANONICAL_FEE_AMOUNT = /^(0|[1-9][0-9]*)(?:\.[0-9]+)?$/u;

export const transactionFeeHintForEndpoint = (
  toriiUrl: unknown,
): TransactionFeeLike | null => {
  void toriiUrl;
  return null;
};

const toCurrentFee = (value: unknown): TransactionFeeLike | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  if (
    Object.keys(record).length !== 2 ||
    !Object.prototype.hasOwnProperty.call(record, "amount") ||
    !Object.prototype.hasOwnProperty.call(record, "assetId") ||
    typeof record.amount !== "string" ||
    !CANONICAL_FEE_AMOUNT.test(record.amount) ||
    typeof record.assetId !== "string" ||
    record.assetId.length === 0 ||
    record.assetId.trim() !== record.assetId
  ) {
    return null;
  }
  return { amount: record.amount, assetId: record.assetId };
};

export const readTransactionFee = (
  value: unknown,
): TransactionFeeLike | null => {
  const direct = toCurrentFee(value);
  if (direct) return direct;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  return toCurrentFee(record.fee);
};

const formatFeeAsset = (fee: TransactionFeeLike, t: Translate): string => {
  if (
    areAssetDefinitionIdsEquivalent(fee.assetId, SORA_XOR_ASSET_DEFINITION_ID)
  ) {
    return "XOR";
  }
  const symbol = deriveAssetSymbol(fee.assetId, "");
  return (
    symbol || formatAssetDefinitionLabel(fee.assetId, fee.assetId) || t("asset")
  );
};

export const formatTransactionFeeInline = (
  value: unknown,
  t: Translate,
): string => {
  const fee = readTransactionFee(value);
  return fee
    ? t("{amount} {asset}", {
        amount: String(fee.amount),
        asset: formatFeeAsset(fee, t),
      })
    : t("Charged on-chain");
};

export const formatTransactionFee = (
  value: unknown,
  t: Translate,
  fallbackFee?: unknown,
): string => {
  const fee = readTransactionFee(value) ?? readTransactionFee(fallbackFee);
  if (!fee) {
    return t("Network fee: charged on-chain (amount unavailable).");
  }
  return t("Network fee: {amount} {asset}.", {
    amount: String(fee.amount),
    asset: formatFeeAsset(fee, t),
  });
};

export const appendTransactionFee = (
  message: string,
  transactionResult: unknown,
  t: Translate,
  fallbackFee?: unknown,
): string => {
  const base = trim(message);
  const fee = formatTransactionFee(transactionResult, t, fallbackFee);
  return base ? `${base} ${fee}` : fee;
};
