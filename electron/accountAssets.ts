import type { Page, ToriiAccountAssetRow } from "@iroha/iroha-js";
import { parseCanonicalQuantity } from "../src/utils/quantity";
import { normalizeCanonicalAssetDefinitionId } from "./assetDefinitionId";

export const ACCOUNT_ASSETS_MAX_BYTES = 4 * 1024 * 1024;

export const validateAccountAssetsPage = (
  page: Page<ToriiAccountAssetRow>,
  accountId: string,
  assetFilter: string | undefined,
  limit: number,
): void => {
  if (
    page.total === undefined ||
    page.total < page.items.length ||
    page.items.length > limit
  ) {
    throw new Error(
      "Account holdings page does not match the requested bounds.",
    );
  }
  const seen = new Set<string>();
  for (const row of page.items) {
    if (
      !row ||
      Object.keys(row).length !== 6 ||
      row.account_id !== accountId ||
      typeof row.asset !== "string" ||
      normalizeCanonicalAssetDefinitionId(row.asset) !== row.asset ||
      (assetFilter !== undefined && row.asset !== assetFilter) ||
      typeof row.asset_name !== "string" ||
      (row.asset_alias !== null && typeof row.asset_alias !== "string") ||
      typeof row.scope !== "string" ||
      !/^(?:global|dataspace:(?:0|[1-9][0-9]*))$/u.test(row.scope)
    ) {
      throw new Error(
        "Account holding does not match the requested account and asset.",
      );
    }
    parseCanonicalQuantity(row.quantity);
    const identity = JSON.stringify([row.asset, row.scope]);
    if (seen.has(identity)) throw new Error("Duplicate account holding.");
    seen.add(identity);
  }
};
