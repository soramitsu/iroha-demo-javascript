import "./polyfills";
import { createApp, watch } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import { useSessionStore } from "./stores/session";
import { useThemeStore } from "./stores/theme";
import { useSubscriptionStore } from "./stores/subscriptions";
import { useLocaleStore } from "./stores/locale";
import { useKaigiStore } from "./stores/kaigi";
import "./styles/main.css";

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);

const session = useSessionStore();
const theme = useThemeStore();
const subscriptions = useSubscriptionStore();
const locale = useLocaleStore();
const kaigi = useKaigiStore();

const bootstrap = async () => {
  const sessionHydration = session.hydrate();
  const localeHydration = locale.hydrate();
  const themeHydration = theme.hydrate();
  subscriptions.hydrate();
  await kaigi.hydrate();
  await Promise.all([sessionHydration, localeHydration, themeHydration]);

  app.use(router);

  let persistScheduled = false;
  watch(
    () => session.$state,
    () => {
      if (persistScheduled) {
        return;
      }
      persistScheduled = true;
      queueMicrotask(() => {
        persistScheduled = false;
        session.persistState();
      });
    },
    { deep: true, flush: "post" },
  );

  app.mount("#app");
  void session.syncStoredSecrets();
};

void bootstrap();
