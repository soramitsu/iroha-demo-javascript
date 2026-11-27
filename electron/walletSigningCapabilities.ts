import type { AccountCapabilitiesV1 } from "@iroha/iroha-js";
import type {
  SigningAlgorithmOption,
  WalletSigningContext,
} from "../src/types/iroha";
import { normalizeNetworkIdLiteral } from "../src/utils/networkId";
import {
  signingAlgorithmLabel,
  walletSigningAlgorithms,
} from "../src/utils/signingAlgorithms";

/**
 * Intersect the endpoint's admitted algorithms with usable wallet and native
 * operations. Account capabilities V1 carry no order or signer preference, so
 * the default is the wallet's own most preferred admitted algorithm.
 */
export const resolveWalletSigningCapabilities = (
  context: WalletSigningContext,
  capabilities: AccountCapabilitiesV1,
  runtimeAlgorithms: readonly string[],
): SigningAlgorithmOption[] => {
  const expectedNetwork = normalizeNetworkIdLiteral(context.networkId);
  if (
    expectedNetwork !== context.networkId ||
    capabilities.network_id !== expectedNetwork ||
    capabilities.network_prefix !== context.networkPrefix
  ) {
    throw new Error("The endpoint does not match the selected wallet network.");
  }
  const admitted = new Set<string>(capabilities.allowed_signing);
  // Wallet preference order; the endpoint's advertised order is not a ranking.
  const available = walletSigningAlgorithms(runtimeAlgorithms).filter(
    (algorithm) => admitted.has(algorithm),
  );
  if (available.length === 0) {
    throw new Error(
      "The endpoint admits no signing algorithm this wallet supports.",
    );
  }
  return available.map((id, index) => ({
    id,
    label: signingAlgorithmLabel(id),
    isDefault: index === 0,
  }));
};
