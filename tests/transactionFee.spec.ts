import { describe, expect, it } from "vitest";
import {
  appendTransactionFee,
  formatTransactionFee,
  formatTransactionFeeInline,
  readTransactionFee,
  transactionFeeHintForEndpoint,
} from "@/utils/transactionFee";

const t = (key: string, params?: Record<string, string | number>) =>
  params
    ? key.replace(/\{([\w]+)\}/g, (_match, token) =>
        String(params[token] ?? `{${token}}`),
      )
    : key;

describe("transaction fee formatting", () => {
  it("formats explicit fee amounts with the asset label", () => {
    const result = {
      fee: {
        amount: "1.25",
        assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
      },
    };

    expect(formatTransactionFee(result, t)).toBe("Network fee: 1.25 XOR.");
    expect(formatTransactionFeeInline(result, t)).toBe("1.25 XOR");
  });

  it("does not reinterpret raw Nexus receipts as bridge fee projections", () => {
    expect(
      readTransactionFee({
        nexus_fee_receipts: [
          {
            fee_amount: "2",
            fee_asset_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
          },
        ],
      }),
    ).toBeNull();
  });

  it("surfaces on-chain fees when the amount is unavailable", () => {
    expect(formatTransactionFee({}, t)).toBe(
      "Network fee: charged on-chain (amount unavailable).",
    );
  });

  it("does not treat transferred assets as fee assets", () => {
    expect(readTransactionFee({ asset_id: "xor#universal" })).toBeNull();
    expect(readTransactionFee({ assetId: "xor#universal" })).toBeNull();
    expect(
      readTransactionFee({ amount: "12", asset_id: "xor#universal" }),
    ).toBeNull();
    expect(formatTransactionFee({ asset_id: "xor#universal" }, t)).toBe(
      "Network fee: charged on-chain (amount unavailable).",
    );
  });

  it("appends fee copy to submit messages", () => {
    expect(
      appendTransactionFee(
        "Transaction submitted: 0xabc",
        {
          fee: {
            amount: "3",
            assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
          },
        },
        t,
      ),
    ).toBe("Transaction submitted: 0xabc Network fee: 3 XOR.");
  });

  it("does not invent fee hints from endpoint URLs", () => {
    expect(transactionFeeHintForEndpoint("https://taira.sora.org")).toBeNull();
    expect(
      transactionFeeHintForEndpoint("https://minamoto.sora.org"),
    ).toBeNull();
    expect(
      appendTransactionFee(
        "Transaction submitted: 0xabc",
        { hash: "0xabc" },
        t,
        transactionFeeHintForEndpoint("https://taira.sora.org"),
      ),
    ).toBe(
      "Transaction submitted: 0xabc Network fee: charged on-chain (amount unavailable).",
    );
  });

  it("reads only the current transaction-result fee container", () => {
    expect(
      readTransactionFee({
        fee: {
          amount: "4",
          assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        },
      }),
    ).toEqual({
      amount: "4",
      assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
    });

    expect(
      readTransactionFee({
        fee: {
          fee_amount: "5",
          assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        },
      }),
    ).toBeNull();

    expect(
      readTransactionFee({
        fee: {
          amount: 5,
          assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        },
      }),
    ).toBeNull();
    expect(
      readTransactionFee({
        fee: {
          amount: "05",
          assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        },
      }),
    ).toBeNull();
    expect(
      readTransactionFee({
        fee: {
          amount: "5",
          assetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
          source: "estimated",
        },
      }),
    ).toBeNull();
  });
});
