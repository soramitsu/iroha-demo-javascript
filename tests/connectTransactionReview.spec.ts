// @vitest-environment node
import { ed25519 } from "@noble/curves/ed25519";
import { expect, it } from "vitest";
import {
  AccountAddress,
  NetworkId,
  buildTransactionPayload,
  buildTransferAssetInstruction,
  reviewTransactionPayload,
  transactionPayloadSigningHash,
} from "@iroha/iroha-js";
import {
  formatConnectTransactionReviewLines,
  isConnectTransactionReview,
} from "../src/utils/connectTransactionReview";
import { TEST_TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";

it("presents the signer's exact SDK review, including the transfer and its fee limit", () => {
  const account = (seed: number) =>
    AccountAddress.fromAccount({
      publicKey: ed25519.getPublicKey(new Uint8Array(32).fill(seed)),
      algorithm: "ed25519",
    }).toI105(369);
  const authority = account(1);
  const recipient = account(2);
  const networkId = NetworkId.parse(TEST_TAIRA_NETWORK_ID);
  const asset = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
  const draft = buildTransactionPayload({
    networkId,
    authority,
    creationTimeMs: 1_700_000_000_000,
    instructions: [
      buildTransferAssetInstruction({
        sourceAssetHoldingId: `${asset}#${authority}`,
        destinationAccountId: recipient,
        quantity: "7",
      }),
    ],
    feePayment: {
      payer: "authority",
      chargeLimits: [
        { kind: "nexus", assetDefinitionId: asset, maxAmount: "2" },
      ],
    },
  });
  const review = reviewTransactionPayload(draft.payloadBytes, {
    networkId,
    authority,
  });
  expect(isConnectTransactionReview(review)).toBe(true);
  expect(review.payloadHashHex).toBe(
    Buffer.from(transactionPayloadSigningHash(draft.payloadBytes)).toString(
      "hex",
    ),
  );
  const detail = formatConnectTransactionReviewLines(review).join("\n");
  expect(detail).toContain(recipient);
  expect(detail).toContain(`Fee limit: 2 ${asset} (nexus)`);
  expect(detail).toContain(review.payloadHashHex);
});
