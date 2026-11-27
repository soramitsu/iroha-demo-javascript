import type { BrowserFeePayment } from "@iroha/iroha-js/transaction-codec";

/**
 * Build the default signer-funded intent without inventing a fee asset.
 * Charge limits must come from an endpoint-backed quote flow; an empty list is
 * the only safe local default when no mapped quote is available.
 */
export const buildAuthorityFeePaymentIntent = (
  gasLimit: number | null = null,
): BrowserFeePayment => {
  if (gasLimit !== null && (!Number.isSafeInteger(gasLimit) || gasLimit <= 0)) {
    throw new Error("feePayment.gasLimit must be a positive safe integer.");
  }
  return {
    payer: "authority",
    chargeLimits: [],
    gasLimit,
  };
};
