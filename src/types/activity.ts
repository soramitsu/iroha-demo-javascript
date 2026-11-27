import type { Page, ToriiAccountHistoryItem } from "@iroha/iroha-js";
import type { TransactionFeeView } from "./iroha";

export type AccountActivityItem = ToriiAccountHistoryItem;
export interface AccountActivityInput {
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  limit: number;
  cursor?: string;
}
export type AccountActivityPage = Page<AccountActivityItem>;
export interface AccountTransactionDetail {
  hash: string;
  authority: string;
  createdAt: string;
  blockHeight: number;
  blockHash: string | null;
  status: string;
  rejectionReason: string | null;
  fee: TransactionFeeView | null;
}
export interface ActivityBridge {
  fetchAccountActivity(
    input: AccountActivityInput,
  ): Promise<AccountActivityPage>;
  getAccountTransactionDetail(
    input: Omit<AccountActivityInput, "limit" | "cursor"> & { hash: string },
  ): Promise<AccountTransactionDetail>;
}
