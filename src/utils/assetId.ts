import {
  assetReferencesMatch,
  composeAssetHoldingId,
  extractAssetDefinitionId as extractSdkAssetDefinitionId,
  normalizeAssetDefinitionId,
  normalizeAssetHoldingId,
} from "@iroha/iroha-js/browser";

export type ParsedAssetReference = {
  definitionId: string;
  accountId: string;
};

const SORA_XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";

const trimString = (value: unknown): string => String(value ?? "").trim();

export const splitAssetReference = (
  value: string | null | undefined,
): ParsedAssetReference => {
  const literal = trimString(value);
  if (!literal) {
    return { definitionId: "", accountId: "" };
  }
  try {
    if (!literal.includes("#")) {
      return {
        definitionId: normalizeAssetDefinitionId(literal),
        accountId: "",
      };
    }
    const normalized = normalizeAssetHoldingId(literal, "assetId");
    const [definitionId = "", accountId = "", scope] = normalized.split("#");
    return {
      definitionId,
      accountId: scope ? `${accountId}#${scope}` : accountId,
    };
  } catch {
    return { definitionId: "", accountId: "" };
  }
};

export const extractAssetDefinitionId = (
  value: string | null | undefined,
): string => {
  const literal = trimString(value);
  if (!literal) {
    return "";
  }
  try {
    return extractSdkAssetDefinitionId(literal);
  } catch {
    return "";
  }
};

export const extractAssetHoldingDataspaceSuffix = (
  value: string | null | undefined,
): string => {
  const literal = trimString(value);
  if (!literal.includes("#")) {
    return "";
  }
  try {
    const normalized = normalizeAssetHoldingId(literal, "assetId");
    const scope = normalized.split("#")[2];
    return scope ? `#${scope}` : "";
  } catch {
    return "";
  }
};

export const buildAssetHoldingIdLiteral = (input: {
  assetDefinitionId: string | null | undefined;
  accountId: string | null | undefined;
  dataspaceSuffix?: string | null | undefined;
}): string => {
  const definitionId = extractAssetDefinitionId(input.assetDefinitionId);
  const accountId = trimString(input.accountId);
  if (!definitionId || !accountId) {
    return "";
  }
  const suffix = trimString(
    input.dataspaceSuffix ??
      extractAssetHoldingDataspaceSuffix(input.assetDefinitionId),
  );
  const match = /^#?dataspace:(0|[1-9][0-9]*)$/u.exec(suffix);
  if (suffix && !match) {
    throw new Error(
      "dataspaceSuffix must use canonical dataspace:<u64> syntax.",
    );
  }
  return composeAssetHoldingId(definitionId, accountId, match?.[1] ?? null);
};

export const areAssetDefinitionIdsEquivalent = (
  left: string | null | undefined,
  right: string | null | undefined,
) => assetReferencesMatch(left, right);

export const deriveAssetSymbol = (
  value: string | null | undefined,
  fallback = "ASSET",
) =>
  extractAssetDefinitionId(value) === SORA_XOR_ASSET_DEFINITION_ID
    ? "XOR"
    : fallback;

export const formatAssetDefinitionLabel = (
  value: string | null | undefined,
  fallback = "—",
) => {
  const definition = extractAssetDefinitionId(value);
  return definition === SORA_XOR_ASSET_DEFINITION_ID
    ? "XOR"
    : definition || fallback;
};

export const compactIdentifier = (value: string, edge = 8): string => {
  const characters = Array.from(value);
  return characters.length > edge * 2 + 1
    ? `${characters.slice(0, edge).join("")}…${characters.slice(-edge).join("")}`
    : value;
};

export const formatAssetDisplayLabel = (value: string): string =>
  compactIdentifier(formatAssetDefinitionLabel(value));

/** One preferred holding for both balance and transfer views. */
export const resolveWalletAsset = <
  TAsset extends { asset: string; scope: string; quantity: string },
>(
  assets: TAsset[],
  configuredDefinitionId: string | null | undefined,
): TAsset | null =>
  resolveToriiXorAsset(assets, [
    configuredDefinitionId,
    SORA_XOR_ASSET_DEFINITION_ID,
  ]);

export const formatAssetReferenceLabel = (
  value: string | null | undefined,
  fallback = "—",
) => {
  const literal = trimString(value);
  if (!literal) {
    return fallback;
  }
  const { definitionId, accountId } = splitAssetReference(literal);
  if (!definitionId) {
    return fallback;
  }
  return accountId ? `${definitionId} | ${accountId}` : definitionId;
};

export const resolveToriiXorAsset = <
  TAsset extends { asset: string; scope: string; quantity: string },
>(
  assets: TAsset[],
  preferredAssetDefinitionIds: Array<string | null | undefined> = [],
) => {
  const preferredDefinitionIds = preferredAssetDefinitionIds
    .map(extractAssetDefinitionId)
    .filter(Boolean);
  const candidates = assets
    .filter((asset) => asset.scope === "global")
    .map((asset) => {
      const definitionId = extractAssetDefinitionId(asset.asset);
      if (!definitionId) {
        return null;
      }
      const quantity = Number(trimString(asset.quantity));
      return {
        asset,
        definitionId,
        isPositive: Number.isFinite(quantity) && quantity > 0,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));

  for (const preferredDefinitionId of preferredDefinitionIds) {
    const matches = candidates.filter((candidate) =>
      assetReferencesMatch(candidate.definitionId, preferredDefinitionId),
    );
    const selected =
      matches.find((candidate) => candidate.isPositive) ?? matches[0];
    if (selected) {
      return selected.asset;
    }
  }
  return null;
};

export const formatOpaqueAssetLiteralsInText = (
  value: string | null | undefined,
) => trimString(value);
