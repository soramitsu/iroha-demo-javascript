import { AccountAddress, normalizeCryptoAlgorithm } from "@iroha/iroha-js";
import { DEFAULT_SIGNING_ALGORITHM } from "../src/utils/signingAlgorithms";

const DEFAULT_NETWORK_PREFIX = 753;
const HEX_RE = /^[0-9a-fA-F]+$/;

const trimString = (value: unknown): string => String(value ?? "").trim();

const normalizeNetworkPrefix = (value?: number): number => {
  const normalized = value ?? DEFAULT_NETWORK_PREFIX;
  if (!Number.isInteger(normalized) || normalized < 0 || normalized > 0xffff) {
    throw new Error("networkPrefix must be an integer between 0 and 65535.");
  }
  return normalized;
};

const hexToBuffer = (value: string, label: string): Buffer => {
  const trimmed = trimString(value);
  if (!trimmed || trimmed.length % 2 !== 0 || !HEX_RE.test(trimmed)) {
    throw new Error(`${label} must be an even-length hex string.`);
  }
  return Buffer.from(trimmed, "hex");
};

const requireAccountLiteral = (value: string, label: string): string => {
  if (typeof value !== "string" || !value || value !== value.trim()) {
    throw new Error(
      `${label} must be an exact canonical I105 account literal.`,
    );
  }
  return value;
};

export const normalizeCanonicalAccountIdLiteral = (
  value: string,
  label: string,
  networkPrefix?: number,
): string => {
  const literal = requireAccountLiteral(value, label);
  if (networkPrefix === undefined) {
    const parsed = AccountAddress.parseEncoded(literal);
    if (
      parsed.chainDiscriminant === undefined ||
      parsed.chainDiscriminant === null
    ) {
      throw new Error(`${label} has no I105 network prefix.`);
    }
    return parsed.address.toI105(parsed.chainDiscriminant);
  }
  const prefix = normalizeNetworkPrefix(networkPrefix);
  return AccountAddress.parseEncoded(literal, prefix).address.toI105(prefix);
};

export const parseAccountAddressLiteral = (
  value: string,
  label: string,
  networkPrefix = DEFAULT_NETWORK_PREFIX,
) =>
  AccountAddress.parseEncoded(
    requireAccountLiteral(value, label),
    normalizeNetworkPrefix(networkPrefix),
  ).address;

export const deriveAccountAddressView = (input: {
  publicKeyHex: string;
  networkPrefix?: number;
  signingAlgorithm?: string;
}) => {
  const networkPrefix = normalizeNetworkPrefix(input.networkPrefix);
  const publicKey = hexToBuffer(input.publicKeyHex, "publicKeyHex");
  const signingAlgorithm =
    trimString(input.signingAlgorithm) || DEFAULT_SIGNING_ALGORITHM;
  const address = AccountAddress.fromAccount({
    publicKey,
    algorithm: normalizeCryptoAlgorithm(signingAlgorithm),
  });

  return {
    accountId: address.toI105(networkPrefix),
    publicKeyHex: publicKey.toString("hex").toUpperCase(),
    signingAlgorithm,
  };
};
