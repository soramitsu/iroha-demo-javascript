import { Buffer } from "node:buffer";
import { irohaTransactionPayloadHash } from "./connectTransactionReview";
import {
  IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL,
  parseConnectTransactionReviewOutcome,
} from "./connectTransactionReviewProtocol";
import type {
  ConnectTransactionReviewResult,
  IrohaConnectWalletContext,
} from "./irohaConnectBoundary";

export type ConnectTransactionReviewInvoke = (
  channel: typeof IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL,
  input: {
    payloadBytes: Uint8Array;
    expectedAuthority: string;
    expectedNetworkId: string;
    networkPrefix: number;
  },
) => Promise<unknown>;

/**
 * The boundary's `reviewTransaction` for preload: the review runs in the main
 * process's worker thread, and this side keeps the trust decisions. The reply
 * must be a well-formed review bound to this session's account, network and
 * payload length, and its payload hash must equal the hash preload derives
 * from its own copy of the bytes. The boundary signs that local hash.
 */
export const createOffThreadConnectTransactionReviewer =
  (invoke: ConnectTransactionReviewInvoke) =>
  async (
    context: IrohaConnectWalletContext,
    payloadBytes: Uint8Array,
  ): Promise<ConnectTransactionReviewResult> => {
    const bytes = Uint8Array.from(payloadBytes);
    const reply = await invoke(IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL, {
      payloadBytes: Uint8Array.from(bytes),
      expectedAuthority: context.accountId,
      expectedNetworkId: context.networkId,
      networkPrefix: context.networkPrefix,
    });
    const outcome = parseConnectTransactionReviewOutcome(reply, {
      expectedAuthority: context.accountId,
      expectedNetworkId: context.networkId,
      payloadByteLength: bytes.length,
    });
    if (!outcome.ok) {
      throw new Error(outcome.error);
    }
    const payloadHash = irohaTransactionPayloadHash(bytes);
    bytes.fill(0);
    if (Buffer.from(payloadHash).toString("hex") !== outcome.payloadHashHex) {
      throw new Error(
        "The transaction review does not match these payload bytes.",
      );
    }
    return { review: outcome.review, payloadHash };
  };
