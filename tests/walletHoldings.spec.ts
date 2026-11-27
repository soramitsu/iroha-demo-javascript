import { describe, expect, it, vi } from "vitest";
import { readWalletHoldings } from "@/utils/walletHoldings";
import { resolveWalletAsset, formatAssetDisplayLabel } from "@/utils/assetId";
import { formatDisplayQuantity } from "@/utils/quantity";
const xor = {
  account_id: "holder",
  asset: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  scope: "global",
  quantity: "0",
};
const configured = {
  ...xor,
  asset: "61CtjvNd9T3THAR65GsMVHr82Bjc",
  quantity: "0.000000000000000001",
};
describe("shared wallet holdings", () => {
  it("finds configured assets after short and empty cursor pages and preserves zero versus absent holdings", async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({ items: [xor], nextCursor: "second" })
      .mockResolvedValueOnce({ items: [], nextCursor: "third" })
      .mockResolvedValueOnce({ items: [configured], nextCursor: null });
    const all = await readWalletHoldings(read);
    expect(read.mock.calls.map(([page]) => page)).toEqual([
      { limit: 50 },
      { limit: 50, cursor: "second" },
      { limit: 50, cursor: "third" },
    ]);
    expect(resolveWalletAsset(all, configured.asset)).toBe(configured);
    expect(resolveWalletAsset([xor], configured.asset)).toBe(xor);
    expect(resolveWalletAsset([], configured.asset)).toBeNull();
    expect(formatAssetDisplayLabel(configured.asset)).toContain("…");
  });
  it("preserves distinct scoped balances and selects only the global balance for current writes", async () => {
    const scoped = { ...xor, scope: "dataspace:7", quantity: "50" };
    const read = vi
      .fn()
      .mockResolvedValue({ items: [scoped, xor], nextCursor: null });
    expect(await readWalletHoldings(read)).toEqual([scoped, xor]);
    expect(resolveWalletAsset([scoped, xor], xor.asset)).toBe(xor);
    expect(resolveWalletAsset([scoped], xor.asset)).toBeNull();
  });
  it("rejects duplicate holdings instead of merging balances", async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({ items: [xor], nextCursor: "second" })
      .mockResolvedValueOnce({ items: [xor], nextCursor: null });
    await expect(readWalletHoldings(read)).rejects.toThrow("Holdings changed");
  });
  it("rejects cursor cycles even on empty pages", async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce({ items: [], nextCursor: "one" })
      .mockResolvedValueOnce({ items: [], nextCursor: "two" })
      .mockResolvedValueOnce({ items: [], nextCursor: "one" });
    await expect(readWalletHoldings(read)).rejects.toThrow("Holdings changed");
    expect(read).toHaveBeenCalledTimes(3);
  });
  it.each([
    { items: [], total: 0 },
    { items: [], nextCursor: "" },
    { items: Array.from({ length: 51 }, () => xor), nextCursor: null },
    { items: [{ asset_id: xor.asset, quantity: "1" }], nextCursor: null },
    { items: [{ ...xor, quantity: 1 }], nextCursor: null },
  ])("rejects malformed pages without retired-field coercion", async (page) => {
    await expect(
      readWalletHoldings(vi.fn().mockResolvedValue(page)),
    ).rejects.toThrow("Invalid holdings page");
  });
  it("bounds cursor traversal", async () => {
    let cursor = 0;
    const read = vi.fn(async () => ({
      items: [],
      nextCursor: String(++cursor),
    }));
    await expect(readWalletHoldings(read)).rejects.toThrow(
      "supported holdings limit",
    );
    expect(read).toHaveBeenCalledTimes(200);
  });
  it("stops before reading or publishing a page after a context change", async () => {
    const read = vi.fn().mockResolvedValue({ items: [xor], nextCursor: null });
    expect(await readWalletHoldings(read, () => false)).toEqual([]);
    expect(read).not.toHaveBeenCalled();
    let current = true;
    read.mockImplementation(async () => {
      current = false;
      return { items: [xor], nextCursor: null };
    });
    expect(await readWalletHoldings(read, () => current)).toEqual([]);
  });
  it("localizes digits without using floating point or dropping trailing zeroes", () => {
    expect(
      formatDisplayQuantity("9007199254740993.000000000000000010", "en-US"),
    ).toBe("9,007,199,254,740,993.000000000000000010");
    expect(formatDisplayQuantity("1234.0500", "de-DE")).toBe("1.234,0500");
    expect(formatDisplayQuantity("12.0500", "ar-SA")).toBe("١٢٫٠٥٠٠");
  });
});
