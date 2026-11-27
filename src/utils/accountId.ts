type AccountIdentity = {
  displayName?: string;
  accountId?: string;
};

const trimString = (value: unknown) => String(value ?? "").trim();

export const getPublicAccountId = (
  account: AccountIdentity | null | undefined,
  networkPrefix?: number,
) => {
  void networkPrefix;
  return trimString(account?.accountId);
};

export const getAccountDisplayLabel = (
  account: AccountIdentity | null | undefined,
  fallback = "",
  networkPrefix?: number,
) =>
  trimString(account?.displayName) ||
  getPublicAccountId(account, networkPrefix) ||
  fallback;
