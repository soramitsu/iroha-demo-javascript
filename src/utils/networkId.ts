import { NetworkId } from "@iroha/iroha-js/browser";

export const normalizeNetworkIdLiteral = (
  value: unknown,
  label = "networkId",
): string => {
  const literal = String(value ?? "").trim();
  if (!literal) {
    throw new Error(`${label} is required.`);
  }
  try {
    return NetworkId.parse(literal).literal;
  } catch (error) {
    throw new Error(
      `${label} must be an exact checksummed genesis NetworkId: ${String(error)}`,
    );
  }
};

export const parseNetworkId = (
  value: unknown,
  label = "networkId",
): NetworkId => NetworkId.parse(normalizeNetworkIdLiteral(value, label));

export const normalizeOptionalNetworkIdLiteral = (
  value: unknown,
  label = "networkId",
): string => {
  const literal = String(value ?? "").trim();
  return literal ? normalizeNetworkIdLiteral(literal, label) : "";
};
