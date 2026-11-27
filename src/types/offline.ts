import type {
  KagemushaWalletLoadSelectionV1,
  KagemushaWalletLedgerSelectionV1,
  KagemushaWalletEpochSelectionV1,
} from "@iroha/iroha-js";
import type { WalletSigningContext } from "./iroha";

export type OfflineWalletSelection =
  | {
      kind: "load-issuance" | "load-finality";
      selection: KagemushaWalletLoadSelectionV1;
    }
  | {
      kind: "load-epoch";
      selection: KagemushaWalletEpochSelectionV1<KagemushaWalletLoadSelectionV1>;
    }
  | { kind: "ledger-finality"; selection: KagemushaWalletLedgerSelectionV1 }
  | {
      kind: "ledger-epoch";
      selection: KagemushaWalletEpochSelectionV1<KagemushaWalletLedgerSelectionV1>;
    };

export type OfflineWalletReadInput = WalletSigningContext & {
  accountId: string;
} & OfflineWalletSelection;

/** Original bytes for independent verification; never an offline balance or settlement verdict. */
export interface OfflineWalletOriginal {
  kind: OfflineWalletSelection["kind"];
  accountId: string;
  networkId: string;
  canonicalResponseOriginal: Uint8Array;
}

export interface OfflineBridge {
  getOfflineWalletOriginal(
    input: OfflineWalletReadInput,
  ): Promise<OfflineWalletOriginal>;
}
