import { describe, expect, it } from "vitest";
import {
  LOCALE_DIRECTIONS as SOURCE_LOCALE_DIRECTIONS,
  LOCALE_LABELS as SOURCE_LOCALE_LABELS,
  RUNTIME_UI_TRANSLATION_KEYS,
  SUPPORTED_LOCALES as SOURCE_SUPPORTED_LOCALES,
  translate as sourceTranslate,
} from "@/i18n/messages";
import {
  LOCALE_DIRECTIONS,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  isLocaleLoaded,
  loadLocaleMessages,
  translate,
} from "@/i18n/runtimeMessages";

describe("runtime translation chunks", () => {
  it("preserves every generated translation while loading locales on demand", async () => {
    expect(SUPPORTED_LOCALES).toEqual(SOURCE_SUPPORTED_LOCALES);
    expect(LOCALE_LABELS).toEqual(SOURCE_LOCALE_LABELS);
    expect(LOCALE_DIRECTIONS).toEqual(SOURCE_LOCALE_DIRECTIONS);

    for (const locale of SUPPORTED_LOCALES) {
      await loadLocaleMessages(locale);
      expect(isLocaleLoaded(locale)).toBe(true);

      const mismatches = RUNTIME_UI_TRANSLATION_KEYS.flatMap((key) => {
        const expected = sourceTranslate(locale, key);
        const actual = translate(locale, key);
        return actual === expected ? [] : [{ locale, key, expected, actual }];
      });
      expect(mismatches).toEqual([]);
    }
  });

  it("preserves current keys and interpolation without legacy alias rewriting", async () => {
    await loadLocaleMessages("ja-JP");

    for (const key of [
      "I105",
      "Share QR or Account ID",
      "Share QR codes or account IDs to request funds",
    ]) {
      expect(translate("ja-JP", key)).toBe(sourceTranslate("ja-JP", key));
    }
    expect(translate("ja-JP", "{count} saved", { count: 3 })).toBe(
      sourceTranslate("ja-JP", "{count} saved", { count: 3 }),
    );
    expect(translate("ja-JP", "IH58")).toBe("IH58");
  });
});
