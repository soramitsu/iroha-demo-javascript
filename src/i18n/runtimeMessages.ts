import {
  LOCALE_DIRECTIONS,
  LOCALE_LABELS,
  LOCALE_LOADERS,
  SUPPORTED_LOCALES,
  type LocaleDirection,
  type SupportedLocale,
} from "@/i18n/runtime/manifest";
import ENGLISH_MESSAGES from "@/i18n/runtime/en-US";

export {
  LOCALE_DIRECTIONS,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  type LocaleDirection,
  type SupportedLocale,
};

type Params = Record<string, string | number>;
type TranslationTable = Readonly<Record<string, string>>;

export const DEFAULT_LOCALE = "en-US" as const satisfies SupportedLocale;

const loadedTables = new Map<SupportedLocale, TranslationTable>([
  [DEFAULT_LOCALE, ENGLISH_MESSAGES],
]);
const pendingTables = new Map<SupportedLocale, Promise<TranslationTable>>();
const HISTORICAL_LOCALES = new Set<SupportedLocale>(["egy-Egyp", "akk-Xsux"]);

const loadTable = (locale: SupportedLocale): Promise<TranslationTable> => {
  const loaded = loadedTables.get(locale);
  if (loaded) {
    return Promise.resolve(loaded);
  }
  const pending = pendingTables.get(locale);
  if (pending) {
    return pending;
  }
  if (locale === DEFAULT_LOCALE) {
    loadedTables.set(DEFAULT_LOCALE, ENGLISH_MESSAGES);
    return Promise.resolve(ENGLISH_MESSAGES);
  }
  const request = LOCALE_LOADERS[locale]()
    .then((module) => {
      loadedTables.set(locale, module.default);
      return module.default;
    })
    .finally(() => {
      pendingTables.delete(locale);
    });
  pendingTables.set(locale, request);
  return request;
};

/** Load the selected locale and the compact English fallback before rendering. */
export const loadLocaleMessages = async (
  locale: SupportedLocale,
): Promise<void> => {
  await Promise.all(
    [...new Set<SupportedLocale>([DEFAULT_LOCALE, locale])].map(loadTable),
  );
};

export const isLocaleLoaded = (locale: SupportedLocale): boolean =>
  loadedTables.has(DEFAULT_LOCALE) && loadedTables.has(locale);

export const isSupportedLocale = (value: string): value is SupportedLocale =>
  SUPPORTED_LOCALES.includes(value as SupportedLocale);

export const detectPreferredLocale = (): SupportedLocale => {
  if (typeof navigator === "undefined") {
    return DEFAULT_LOCALE;
  }
  const candidates = [
    navigator.language,
    ...(navigator.languages ?? []),
  ].filter(Boolean);
  const languageFallbacks: Array<[prefix: string, locale: SupportedLocale]> = [
    ["ar", "ar-SA"],
    ["az", "az-AZ"],
    ["ca", "ca-ES"],
    ["cs", "cs-CZ"],
    ["de", "de-DE"],
    ["egy", "egy-Egyp"],
    ["es", "es-ES"],
    ["fa", "fa-IR"],
    ["fi", "fi-FI"],
    ["fr", "fr-FR"],
    ["he", "he-IL"],
    ["iw", "he-IL"],
    ["hi", "hi-IN"],
    ["hu", "hu-HU"],
    ["id", "id-ID"],
    ["in", "id-ID"],
    ["it", "it-IT"],
    ["ja", "ja-JP"],
    ["akk", "akk-Xsux"],
    ["ko", "ko-KR"],
    ["ms", "ms-MY"],
    ["nb", "nb-NO"],
    ["nn", "nb-NO"],
    ["no", "nb-NO"],
    ["nl", "nl-NL"],
    ["pl", "pl-PL"],
    ["pt", "pt-PT"],
    ["ru", "ru-RU"],
    ["sr", "sr-RS"],
    ["sl", "sl-SI"],
    ["tr", "tr-TR"],
    ["uk", "uk-UA"],
    ["ur", "ur-PK"],
    ["vi", "vi-VN"],
    ["zh-hant", "zh-TW"],
    ["zh-tw", "zh-TW"],
    ["zh", "zh-CN"],
  ];
  for (const candidate of candidates) {
    if (isSupportedLocale(candidate)) {
      return candidate;
    }
    const normalizedCandidate = candidate.toLowerCase();
    const fallback = languageFallbacks.find(([prefix]) =>
      normalizedCandidate.startsWith(prefix),
    );
    if (fallback) {
      return fallback[1];
    }
  }
  return DEFAULT_LOCALE;
};

export const translate = (
  locale: SupportedLocale,
  key: string,
  params?: Params,
): string => {
  const localeTable = loadedTables.get(locale);
  const englishTable = loadedTables.get(DEFAULT_LOCALE);
  const template = localeTable?.[key] ?? englishTable?.[key] ?? key;
  if (!params) {
    return template;
  }
  return template.replace(/\{([\w]+)\}/g, (_match, token) => {
    const value = params[token];
    return value === undefined ? `{${token}}` : String(value);
  });
};

export const getLocaleDirection = (locale: SupportedLocale): LocaleDirection =>
  LOCALE_DIRECTIONS[locale];

export const isRtlLocale = (locale: SupportedLocale): boolean =>
  getLocaleDirection(locale) === "rtl";

export const isHistoricalLocale = (locale: SupportedLocale): boolean =>
  HISTORICAL_LOCALES.has(locale);
