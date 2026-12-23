import { describe, expect, it } from "vitest";
import {
  areAssetDefinitionIdsEquivalent,
  buildAssetHoldingIdLiteral,
  deriveAssetSymbol,
  extractAssetDefinitionId,
  extractAssetHoldingDataspaceSuffix,
  formatAssetDefinitionLabel,
  formatAssetReferenceLabel,
  resolveToriiXorAsset,
  splitAssetReference,
} from "@/utils/assetId";

const XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const OTHER_ASSET_DEFINITION_ID = "61CtjvNd9T3THAR65GsMVHr82Bjc";
const ACCOUNT_ID =
  "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";

describe("canonical asset ID helpers", () => {
  it("parses exact Base58 definition and holding IDs", () => {
    expect(splitAssetReference(XOR_ASSET_DEFINITION_ID)).toEqual({
      definitionId: XOR_ASSET_DEFINITION_ID,
      accountId: "",
    });
    expect(
      splitAssetReference(`${XOR_ASSET_DEFINITION_ID}#${ACCOUNT_ID}`),
    ).toEqual({
      definitionId: XOR_ASSET_DEFINITION_ID,
      accountId: ACCOUNT_ID,
    });
    expect(
      extractAssetDefinitionId(`${XOR_ASSET_DEFINITION_ID}#${ACCOUNT_ID}`),
    ).toBe(XOR_ASSET_DEFINITION_ID);
  });

  it("preserves a canonical dataspace suffix", () => {
    const holding = `${XOR_ASSET_DEFINITION_ID}#${ACCOUNT_ID}#dataspace:2`;
    expect(splitAssetReference(holding)).toEqual({
      definitionId: XOR_ASSET_DEFINITION_ID,
      accountId: `${ACCOUNT_ID}#dataspace:2`,
    });
    expect(extractAssetHoldingDataspaceSuffix(holding)).toBe("#dataspace:2");
    expect(
      buildAssetHoldingIdLiteral({
        assetDefinitionId: XOR_ASSET_DEFINITION_ID,
        accountId: ACCOUNT_ID,
        dataspaceSuffix: "dataspace:2",
      }),
    ).toBe(holding);
  });

  it("fails closed on aliases and malformed holding IDs", () => {
    expect(splitAssetReference("xor#universal")).toEqual({
      definitionId: "",
      accountId: "",
    });
    expect(extractAssetDefinitionId("norito:00112233")).toBe("");
    expect(
      buildAssetHoldingIdLiteral({
        assetDefinitionId: "xor#universal",
        accountId: ACCOUNT_ID,
      }),
    ).toBe("");
    expect(() =>
      buildAssetHoldingIdLiteral({
        assetDefinitionId: XOR_ASSET_DEFINITION_ID,
        accountId: ACCOUNT_ID,
        dataspaceSuffix: "dataspace:02",
      }),
    ).toThrow("canonical dataspace:<u64>");
  });

  it("keeps canonical Base58 IDs case-sensitive", () => {
    expect(
      areAssetDefinitionIdsEquivalent(
        XOR_ASSET_DEFINITION_ID,
        XOR_ASSET_DEFINITION_ID,
      ),
    ).toBe(true);
    expect(
      areAssetDefinitionIdsEquivalent(
        XOR_ASSET_DEFINITION_ID,
        "6teAJqbb8oEPmLncoNiMRbLEK6tw",
      ),
    ).toBe(false);
  });

  it("formats only canonical references", () => {
    expect(deriveAssetSymbol(XOR_ASSET_DEFINITION_ID)).toBe("XOR");
    expect(deriveAssetSymbol(OTHER_ASSET_DEFINITION_ID, "TOKEN")).toBe("TOKEN");
    expect(formatAssetDefinitionLabel(XOR_ASSET_DEFINITION_ID)).toBe("XOR");
    expect(
      formatAssetReferenceLabel(`${XOR_ASSET_DEFINITION_ID}#${ACCOUNT_ID}`),
    ).toBe(`${XOR_ASSET_DEFINITION_ID} | ${ACCOUNT_ID}`);
    expect(formatAssetReferenceLabel("xor#universal")).toBe("—");
  });

  it("selects XOR only through an exact preferred asset definition", () => {
    const xor = {
      asset: XOR_ASSET_DEFINITION_ID,
      scope: "global",
      quantity: "25",
    };
    const other = {
      asset: OTHER_ASSET_DEFINITION_ID,
      scope: "global",
      quantity: "100",
    };

    expect(
      resolveToriiXorAsset([other, xor], [XOR_ASSET_DEFINITION_ID]),
    ).toEqual(xor);
    expect(resolveToriiXorAsset([xor], [])).toBeNull();
    expect(
      resolveToriiXorAsset(
        [{ ...xor, scope: "dataspace:7" }],
        [XOR_ASSET_DEFINITION_ID],
      ),
    ).toBeNull();
  });
});
