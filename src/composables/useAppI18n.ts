import { computed } from "vue";
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  translate,
  type SupportedLocale,
} from "@/i18n/runtimeMessages";
import { useLocaleStore } from "@/stores/locale";

const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>();
const numberFormatters = new Map<string, Intl.NumberFormat>();

const formatterKey = (
  locale: SupportedLocale,
  options: Intl.DateTimeFormatOptions | Intl.NumberFormatOptions | undefined,
) => `${locale}\n${JSON.stringify(options ?? {})}`;

const dateTimeFormatter = (
  locale: SupportedLocale,
  options?: Intl.DateTimeFormatOptions,
) => {
  const key = formatterKey(locale, options);
  let formatter = dateTimeFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    dateTimeFormatters.set(key, formatter);
  }
  return formatter;
};

const numberFormatter = (
  locale: SupportedLocale,
  options?: Intl.NumberFormatOptions,
) => {
  const key = formatterKey(locale, options);
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, options);
    numberFormatters.set(key, formatter);
  }
  return formatter;
};

export const useAppI18n = () => {
  const localeStore = useLocaleStore();

  const t = (key: string, params?: Record<string, string | number>) =>
    translate(localeStore.current, key, params);

  const d = (
    value: Date | number | string,
    options?: Intl.DateTimeFormatOptions,
  ) => {
    const normalized = typeof value === "string" ? new Date(value) : value;
    return dateTimeFormatter(localeStore.current, options).format(normalized);
  };

  const n = (value: number, options?: Intl.NumberFormatOptions) =>
    numberFormatter(localeStore.current, options).format(value);

  const locales = computed(() => SUPPORTED_LOCALES);

  const localeOptions = computed(() =>
    SUPPORTED_LOCALES.map((locale) => ({
      value: locale,
      label: LOCALE_LABELS[locale],
    })),
  );

  const setLocale = (locale: SupportedLocale) => localeStore.setLocale(locale);

  return {
    localeStore,
    locales,
    localeOptions,
    t,
    d,
    n,
    setLocale,
  };
};
