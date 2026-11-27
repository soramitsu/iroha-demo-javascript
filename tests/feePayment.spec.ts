import { describe, expect, it } from "vitest";
import { buildAuthorityFeePaymentIntent } from "../electron/feePayment";

describe("transaction fee-payment intents", () => {
  it("uses an authority payer without inventing a fee asset", () => {
    expect(buildAuthorityFeePaymentIntent()).toEqual({
      payer: "authority",
      chargeLimits: [],
      gasLimit: null,
    });
  });

  it("binds a positive IVM gas limit", () => {
    expect(buildAuthorityFeePaymentIntent(50_000_000)).toEqual({
      payer: "authority",
      chargeLimits: [],
      gasLimit: 50_000_000,
    });
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid gas limit %s",
    (gasLimit) => {
      expect(() => buildAuthorityFeePaymentIntent(gasLimit)).toThrow(
        "feePayment.gasLimit must be a positive safe integer",
      );
    },
  );
});
