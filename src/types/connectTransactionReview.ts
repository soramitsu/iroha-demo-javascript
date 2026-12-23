import type { TransactionReview } from "@iroha/iroha-js";

type TransactionReviewInstruction = TransactionReview["instructions"][number];

/**
 * The SDK's transaction review. `game_settlement` is the only kind the
 * execution-request corridor admits. The current SDK never returns it: it
 * refuses game settlements, so the wallet does too.
 */
export type ConnectTransactionReview = Omit<
  TransactionReview,
  "instructions"
> & {
  instructions: (Omit<TransactionReviewInstruction, "kind"> & {
    kind: TransactionReviewInstruction["kind"] | "game_settlement";
  })[];
};
