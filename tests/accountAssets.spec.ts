// @vitest-environment node
import { describe, expect, it } from "vitest";
import { validateAccountAssetsPage } from "../electron/accountAssets";

const holding = {
  account_id: "requested-account",
  asset: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  asset_alias: null,
  asset_name: "XOR",
  scope: "global",
  quantity: "9007199254740993.000000001",
};
const page = { items: [holding], total: 1, nextCursor: null };

describe("account holdings projection", () => {
  it("accepts the exact requested holding without rounding its quantity", () => {
    expect(() =>
      validateAccountAssetsPage(page, holding.account_id, holding.asset, 1),
    ).not.toThrow();
  });

  it("rejects substituted rows, retired fields, duplicate holdings and incorrect page bounds", () => {
    for (const candidate of [
      { ...page, items: [{ ...holding, account_id: "different-account" }] },
      {
        ...page,
        items: [{ ...holding, asset: "61CtjvNd9T3THAR65GsMVHr82Bjc" }],
      },
      { ...page, items: [{ ...holding, asset_id: holding.asset }] },
      { ...page, items: [{ ...holding, quantity: "1e2" }] },
      { ...page, total: 2, items: [holding, holding] },
      { ...page, total: 0 },
      { ...page, total: undefined },
    ]) {
      expect(() =>
        validateAccountAssetsPage(
          candidate,
          holding.account_id,
          holding.asset,
          2,
        ),
      ).toThrow();
    }
  });
});
