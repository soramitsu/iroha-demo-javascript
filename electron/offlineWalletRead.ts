import {
  ToriiClient,
  LocalSigningContext,
  NetworkId,
  type CanonicalRequestAuth,
} from "@iroha/iroha-js";
import { nodeFetch } from "./nodeFetch";
import type { WalletSigningContext } from "../src/types/iroha";
import type {
  OfflineWalletSelection,
  OfflineWalletOriginal,
} from "../src/types/offline";

/** Dispatch only the five current private, read-only original-evidence routes. */
export const readOfflineWalletOriginal = async (
  client: ToriiClient,
  canonicalAuth: CanonicalRequestAuth,
  input: OfflineWalletSelection,
): Promise<OfflineWalletOriginal> => {
  const options = { canonicalAuth };
  const result = await (() => {
    switch (input.kind) {
      case "load-issuance":
        return client.getKagemushaWalletLoadIssuanceOriginalV1(
          input.selection,
          options,
        );
      case "load-finality":
        return client.getKagemushaWalletLoadFinalityOriginalV1(
          input.selection,
          options,
        );
      case "load-epoch":
        return client.getKagemushaWalletLoadEpochOriginalV1(
          input.selection,
          options,
        );
      case "ledger-finality":
        return client.getKagemushaWalletLedgerFinalityOriginalV1(
          input.selection,
          options,
        );
      case "ledger-epoch":
        return client.getKagemushaWalletLedgerEpochOriginalV1(
          input.selection,
          options,
        );
      default:
        throw new TypeError("Unsupported offline wallet evidence kind.");
    }
  })();
  return {
    kind: input.kind,
    accountId: result.accountId,
    networkId: result.networkId.literal,
    canonicalResponseOriginal: Uint8Array.from(
      result.canonicalResponseOriginal,
    ),
  };
};

/** Bound the buffering Node transport before the SDK applies its per-route bound. */
export const createOfflineWalletReadClient = (
  context: WalletSigningContext,
): ToriiClient =>
  new ToriiClient(context.toriiUrl, {
    localSigningContext: new LocalSigningContext(
      NetworkId.parse(context.networkId),
      context.networkPrefix,
    ),
    timeoutMs: 8_000,
    maxRetries: 0,
    fetchImpl: (url, init) =>
      nodeFetch(url, init, { maxResponseBytes: 1_327_104 }),
  });
