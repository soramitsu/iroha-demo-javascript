import { describe, expect, it } from "vitest";
import {
  AccountAddress,
  composeAssetHoldingId,
  generateKeyPair,
} from "@iroha/iroha-js";
import { extractTransferInsight } from "@/utils/transactions";

describe("extractTransferInsight", () => {
  const aliceAccountId = AccountAddress.fromAccount({
    publicKey: generateKeyPair({
      seed: Buffer.alloc(32, 1),
      algorithm: "ed25519",
    }).publicKey,
    algorithm: "ed25519",
  }).toI105(369);
  const bobAccountId = AccountAddress.fromAccount({
    publicKey: generateKeyPair({
      seed: Buffer.alloc(32, 2),
      algorithm: "ed25519",
    }).publicKey,
    algorithm: "ed25519",
  }).toI105(369);
  const baseTx = {
    instructions: [
      {
        Transfer: {
          Asset: {
            source: composeAssetHoldingId(
              "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
              aliceAccountId,
            ),
            object: "15",
            destination: bobAccountId,
          },
        },
      },
    ],
  };

  it("identifies outbound transfers", () => {
    const insight = extractTransferInsight(baseTx, aliceAccountId);
    expect(insight).toEqual({
      direction: "Sent",
      amount: "15",
      counterparty: bobAccountId,
    });
  });

  it("identifies inbound transfers", () => {
    const insight = extractTransferInsight(baseTx, bobAccountId);
    expect(insight).toEqual({
      direction: "Received",
      amount: "15",
      counterparty: aliceAccountId,
    });
  });

  it("returns null when no matching instruction exists", () => {
    const insight = extractTransferInsight(
      { instructions: [] },
      aliceAccountId,
    );
    expect(insight).toBeNull();
  });

  it("uses authority for a canonical asset definition without a holding owner", () => {
    const insight = extractTransferInsight(
      {
        authority: aliceAccountId,
        instructions: [
          {
            Transfer: {
              Asset: {
                source: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
                object: "5",
                destination: bobAccountId,
              },
            },
          },
        ],
      },
      aliceAccountId,
    );
    expect(insight).toEqual({
      direction: "Sent",
      amount: "5",
      counterparty: bobAccountId,
    });
  });
});
