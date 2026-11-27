import { beforeEach, describe, expect, it, vi } from "vitest";
import { deriveAccountAddressView } from "../electron/accountAddress";
import {
  buildCanonicalInstructionFeeQuoteRequest,
  resolveCanonicalInstructionWireInput,
} from "../electron/transactionFeeQuote";
import { TAIRA_NETWORK_ID } from "./helpers/inspectedTaira";

const buildTransactionPayloadMock = vi.hoisted(() =>
  vi.fn((input: unknown) => {
    void input;
    return Buffer.from([1, 2, 3]);
  }),
);

vi.mock("@iroha/iroha-js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@iroha/iroha-js")>()),
  buildTransactionPayload: buildTransactionPayloadMock,
}));

const PUBLIC_KEY_HEX =
  "CE7FA46C9DCE7EA4B125E2E36BDB63EA33073E7590AC92816AE1E861B7048B03";
const PRIVATE_KEY = Buffer.alloc(32, 17);
const AUTHORITY = deriveAccountAddressView({
  publicKeyHex: PUBLIC_KEY_HEX,
  networkPrefix: 369,
}).accountId;

describe("canonical transaction fee quotes", () => {
  beforeEach(() => {
    buildTransactionPayloadMock.mockClear();
  });

  it("rejects a malformed authority before building a fee quote", () => {
    expect(() =>
      buildCanonicalInstructionFeeQuoteRequest({
        networkId: TAIRA_NETWORK_ID,
        authority: "alice@wonderland",
        networkPrefix: 369,
        instructions: [],
        privateKey: PRIVATE_KEY,
        metadata: {},
      }),
    ).toThrow("account address literals must not include '@domain'");
  });

  it("builds the current signature-bound fee intent without gas metadata", () => {
    const wire = resolveCanonicalInstructionWireInput({
      authorityAccountId: AUTHORITY,
      networkPrefix: 369,
      instruction: { Log: { level: "INFO", message: "current" } },
    });

    const result = buildCanonicalInstructionFeeQuoteRequest({
      networkId: TAIRA_NETWORK_ID,
      authority: wire.authority,
      networkPrefix: 369,
      instructions: [wire.instruction],
      privateKey: PRIVATE_KEY,
      metadata: { purpose: "test" },
    });

    expect(result.authority).toBe(AUTHORITY);
    expect(buildTransactionPayloadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        authority: AUTHORITY,
        instructions: [wire.instruction],
        feePayment: { payer: "authority", chargeLimits: [] },
        metadata: { purpose: "test" },
      }),
    );
    expect(buildTransactionPayloadMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "gas_asset_id",
    );
  });
});
