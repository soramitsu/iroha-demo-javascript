import { Buffer } from "node:buffer";
import { browserTransactionPayloadHashHex } from "@iroha/iroha-js/transaction-codec";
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
 * The SDK's `HashOf<TransactionPayload>` (BLAKE2b-256 with the Iroha marker
 * bit) over the exact bytes. Its JavaScript codec admits the single
 * execution-proof instruction corridor above the native 1 MiB payload bound.
 */
const sdkPayloadSigningHash = (
  payloadBytes: Uint8Array,
  networkPrefix: number,
): Uint8Array =>
  Uint8Array.from(
    Buffer.from(
      browserTransactionPayloadHashHex(payloadBytes, networkPrefix),
      "hex",
    ),
  );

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
      networkPrefix: number,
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
      payloadHash = payloadSigningHash(bytes, context.networkPrefix);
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
