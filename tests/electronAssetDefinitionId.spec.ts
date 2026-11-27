import { describe, expect, it } from "vitest";
import { normalizeCanonicalAssetDefinitionId } from "../electron/assetDefinitionId";

describe("canonical asset-definition identity", () => {
  it("accepts one exact canonical Base58 definition", () => {
    const literal = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
    expect(normalizeCanonicalAssetDefinitionId(literal)).toBe(literal);
  });

  it.each([
    "",
    "xor#universal",
    "norito:abcdef0123456789abcdef0123456789",
    "6TEAJqbb8oEPmLncoNiMRbLEK6tw#sorauAccount",
    "6teAJqbb8oEPmLncoNiMRbLEK6tw",
  ])("rejects non-canonical identity %s", (literal) => {
    expect(() => normalizeCanonicalAssetDefinitionId(literal)).toThrow();
  });
});
