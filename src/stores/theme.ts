import { defineStore } from "pinia";
import type { AppearancePreference, AppearanceState } from "@/types/appearance";

const subscriptions = new WeakMap<object, () => void>();
// The first callback precedes a paint; the second confirms that themed frame
// has had a chance to paint even while the native window remains hidden.
const afterAppearancePaint = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
export const useThemeStore = defineStore("theme", {
  state: () => ({
    preference: "system" as AppearancePreference,
    current: "light" as "light" | "dark",
    hydrated: false,
    saving: false,
    error: "",
  }),
  actions: {
    apply(state: AppearanceState) {
      this.preference = state.preference;
      this.current = state.effective;
      document.documentElement.setAttribute("data-theme", state.effective);
      document.documentElement.style.colorScheme = state.effective;
    },
    async setTheme(preference: AppearancePreference) {
      this.saving = true;
      this.error = "";
      try {
        this.apply(await window.iroha.setAppearance(preference));
      } catch {
        this.error = "Unable to save appearance. Try again.";
      } finally {
        this.saving = false;
      }
    },
    async hydrate() {
      subscriptions.get(this)?.();
      let changes = 0;
      subscriptions.set(
        this,
        window.iroha.onAppearanceChanged((state) => {
          changes += 1;
          this.apply(state);
        }),
      );
      const state = await window.iroha.getAppearance();
      if (!changes) this.apply(state);
      let ready = false;
      while (!ready) {
        const applied: AppearanceState = {
          preference: this.preference,
          effective: this.current,
        };
        await afterAppearancePaint();
        if (
          applied.preference !== this.preference ||
          applied.effective !== this.current
        ) {
          continue;
        }
        const beforeAck = changes;
        const result = await window.iroha.appearanceReady(applied);
        ready = result.ready;
        if (!ready && beforeAck === changes) this.apply(result.state);
      }
      this.hydrated = true;
    },
    dispose() {
      subscriptions.get(this)?.();
      subscriptions.delete(this);
    },
  },
});
