import { Buffer } from "node:buffer";
import {
  gameSettlementTransactionPayloadHashHexV1,
  transactionPayloadSigningHash,
} from "@iroha/iroha-js";
import type { ConnectTransactionReview } from "../src/types/connectTransactionReview";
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
  },
) => Promise<unknown>;

/**
 * The SDK's `HashOf<TransactionPayload>` over the exact bytes. A settlement
 * uses the SDK's JavaScript hash, which admits payloads above the native 1 MiB
 * decoder bound and refuses anything but a single settlement; every other
 * payload uses the native hash, which decodes it canonically first. A review
 * labelled with the wrong kind therefore fails here instead of being signed.
 */
const sdkPayloadSigningHash = (
  payloadBytes: Uint8Array,
  review: ConnectTransactionReview,
): Uint8Array =>
  review.instructions.length === 1 &&
  review.instructions[0]!.kind === "game_settlement"
    ? Uint8Array.from(
        Buffer.from(
          gameSettlementTransactionPayloadHashHexV1(payloadBytes),
          "hex",
        ),
      )
    : Uint8Array.from(transactionPayloadSigningHash(payloadBytes));

/**
 * The boundary's `reviewTransaction` for preload: the review runs in the main
 * process's worker thread, and this side keeps the trust decisions. The reply
 * must be a well-formed review bound to this session's account, network and
 * payload length, and its payload hash must equal the hash preload derives
 * from its own copy of the bytes. The boundary signs that local hash.
 */
export const createOffThreadConnectTransactionReviewer =
  (
    invoke: ConnectTransactionReviewInvoke,
    payloadSigningHash: (
      payloadBytes: Uint8Array,
      review: ConnectTransactionReview,
    ) => Uint8Array = sdkPayloadSigningHash,
  ) =>
  async (
    context: IrohaConnectWalletContext,
    payloadBytes: Uint8Array,
  ): Promise<ConnectTransactionReviewResult> => {
    const bytes = Uint8Array.from(payloadBytes);
    const reply = await invoke(IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL, {
      payloadBytes: Uint8Array.from(bytes),
      expectedAuthority: context.accountId,
      expectedNetworkId: context.networkId,
    });
    const outcome = parseConnectTransactionReviewOutcome(reply, {
      expectedAuthority: context.accountId,
      expectedNetworkId: context.networkId,
      payloadByteLength: bytes.length,
    });
    if (!outcome.ok) {
      throw new Error(outcome.error);
    }
    let payloadHash: Uint8Array;
    try {
      payloadHash = payloadSigningHash(bytes, outcome.review);
    } finally {
      bytes.fill(0);
    }
    if (Buffer.from(payloadHash).toString("hex") !== outcome.payloadHashHex) {
      throw new Error(
        "The transaction review does not match these payload bytes.",
      );
    }
    return { review: outcome.review, payloadHash };
  };
