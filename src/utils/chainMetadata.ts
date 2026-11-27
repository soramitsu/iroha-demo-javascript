export type ChainMetadata = {
  chainId: string;
  networkPrefix: number;
};

export type ChainMetadataDraft = {
  chainId?: unknown;
  networkPrefix?: unknown;
};

const MAX_NETWORK_PREFIX = 0xffff;
const trimString = (value: unknown): string => String(value ?? "").trim();

export const normalizeChainIdValue = (value: unknown): string | null => {
  const normalized = trimString(value);
  return normalized || null;
};

export const normalizeNetworkPrefixValue = (value: unknown): number | null => {
  const candidate = typeof value === "string" ? value.trim() : value;
  if (candidate === null || candidate === undefined || candidate === "") {
    return null;
  }
  const normalized = Number(candidate);
  if (
    !Number.isInteger(normalized) ||
    normalized < 0 ||
    normalized > MAX_NETWORK_PREFIX
  ) {
    return null;
  }
  return normalized;
};

export const normalizeChainMetadata = (
  draft: ChainMetadataDraft,
): ChainMetadata => {
  const chainId = normalizeChainIdValue(draft.chainId);
  const networkPrefix = normalizeNetworkPrefixValue(draft.networkPrefix);

  if (!chainId) {
    throw new Error("Torii endpoint did not expose a chain ID.");
  }
  if (networkPrefix === null) {
    throw new Error("Torii endpoint did not expose a valid network prefix.");
  }

  return { chainId, networkPrefix };
};
