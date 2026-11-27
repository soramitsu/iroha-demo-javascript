import { defineStore } from "pinia";
import {
  DEFAULT_LOCALE,
  detectPreferredLocale,
  getLocaleDirection,
  isSupportedLocale,
  loadLocaleMessages,
  type SupportedLocale,
} from "@/i18n/runtimeMessages";

const LOCALE_KEY = "iroha-demo:locale";

const pickInitialLocale = (): SupportedLocale => {
  const saved = localStorage.getItem(LOCALE_KEY);
  if (saved && isSupportedLocale(saved)) {
    return saved;
  }
  return detectPreferredLocale();
};

export const useLocaleStore = defineStore("locale", {
  state: () => ({
    current: pickInitialLocale(),
    hydrated: false,
    loading: false,
    error: "",
    requestGeneration: 0,
  }),
  actions: {
    async setLocale(locale: SupportedLocale) {
      const generation = this.requestGeneration + 1;
      this.requestGeneration = generation;
      this.loading = true;
      this.error = "";
      try {
        await loadLocaleMessages(locale);
      } catch (error) {
        if (generation === this.requestGeneration) {
          this.error =
            error instanceof Error
              ? error.message
              : "Unable to load the selected language.";
        }
        return false;
      } finally {
        if (generation === this.requestGeneration) {
          this.loading = false;
        }
      }
      if (generation !== this.requestGeneration) {
        return false;
      }
      this.current = locale;
      localStorage.setItem(LOCALE_KEY, locale);
      document.documentElement.setAttribute("lang", locale);
      document.documentElement.setAttribute("dir", getLocaleDirection(locale));
      return true;
    },
    async hydrate() {
      const saved = localStorage.getItem(LOCALE_KEY);
      const requested =
        saved && isSupportedLocale(saved)
          ? saved
          : this.current || DEFAULT_LOCALE;
      const loaded = await this.setLocale(requested);
      if (!loaded && requested !== DEFAULT_LOCALE) {
        await this.setLocale(DEFAULT_LOCALE);
      }
      this.hydrated = true;
    },
  },
});
