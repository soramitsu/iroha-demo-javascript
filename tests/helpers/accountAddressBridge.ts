import {
  deriveAccountAddressView,
  normalizeCanonicalAccountIdLiteral,
} from "../../electron/accountAddress";

// Model the synchronous preload boundary with the current native SDK. The
// renderer must never need AccountAddress's unavailable browser runtime.
export const accountAddressBridge = {
  deriveAccountAddress: deriveAccountAddressView,
  normalizeAccountId: (input: {
    accountId: string;
    networkPrefix: number;
  }): string =>
    normalizeCanonicalAccountIdLiteral(
      input.accountId,
      "accountId",
      input.networkPrefix,
    ),
};
