import type { TransactionSubmissionResult } from "./iroha";

export interface AssetTransferContext {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
}

export interface PrepareAssetTransferInput extends AssetTransferContext {
  assetDefinitionId: string;
  destinationAccountId: string;
  quantity: string;
  memo?: string;
}

export interface AssetTransferAmount {
  assetDefinitionId: string;
  maximumAmount: string;
}

export interface PreparedAssetTransfer {
  reviewToken: string;
  context: AssetTransferContext;
  transfer: {
    destinationAccountId: string;
    assetDefinitionId: string;
    quantity: string;
    memo: string | null;
  };
  feeLines: Array<AssetTransferAmount & { kind: "nexus" | "pipeline_gas" }>;
  maximumDebits: AssetTransferAmount[];
  observation: {
    ledgerTimeMs: number;
    nextBlockHeight: number;
    routeDataspaceId: number;
  };
  /** Local wallet review deadline. Torii supplies no quote expiry. */
  reviewExpiresAtMs: number;
}

export interface ConfirmAssetTransferInput {
  reviewToken: string;
  expectedContext: AssetTransferContext;
}

export type AssetTransferConfirmation =
  | { kind: "finalized"; result: TransactionSubmissionResult }
  | { kind: "review_changed"; review: PreparedAssetTransfer }
  | { kind: "pending"; transactionHash: string }
  | { kind: "rejected"; transactionHash: string; message: string };

export interface CancelAssetTransferInput {
  /** Omit to cancel the current unsigned preparation, including a pending quote. */
  reviewToken?: string;
}

export interface PendingAssetTransfer {
  review: PreparedAssetTransfer;
  transactionHash: string;
}
