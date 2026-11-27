import type { AccountAssetsResponse, AccountAssetItem } from "@/types/iroha";

export const holdingIdentity = (item: AccountAssetItem): string =>
  JSON.stringify([item.account_id, item.asset, item.scope]);

/** Read bounded cursor pages, including empty pages with a continuation. */
export const readWalletHoldings = async (
  readPage: (page: {
    limit: number;
    cursor?: string;
  }) => Promise<AccountAssetsResponse>,
  isCurrent: () => boolean = () => true,
): Promise<AccountAssetItem[]> => {
  const items: AccountAssetItem[] = [];
  const seen = new Set<string>();
  const cursors = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 200; page += 1) {
    if (!isCurrent()) return [];
    const result = await readPage({ limit: 50, ...(cursor ? { cursor } : {}) });
    if (!isCurrent()) return [];
    if (
      !Array.isArray(result.items) ||
      result.items.length > 50 ||
      (result.nextCursor !== null &&
        (typeof result.nextCursor !== "string" || !result.nextCursor))
    )
      throw new Error("Invalid holdings page.");
    for (const item of result.items) {
      if (
        !item ||
        typeof item.account_id !== "string" ||
        !item.account_id ||
        typeof item.asset !== "string" ||
        !item.asset ||
        typeof item.scope !== "string" ||
        !/^(?:global|dataspace:(?:0|[1-9][0-9]*))$/u.test(item.scope) ||
        typeof item.quantity !== "string" ||
        !/^(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/u.test(item.quantity)
      )
        throw new Error("Invalid holdings page.");
      const identity = holdingIdentity(item);
      if (seen.has(identity))
        throw new Error(
          "Holdings changed while loading. Refresh your balances.",
        );
      seen.add(identity);
      items.push(item);
    }
    if (result.nextCursor === null) return items;
    if (cursors.has(result.nextCursor))
      throw new Error("Holdings changed while loading. Refresh your balances.");
    cursors.add(result.nextCursor);
    cursor = result.nextCursor;
  }
  throw new Error("This wallet exceeds the supported holdings limit.");
};
