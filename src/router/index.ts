import {
  createRouter,
  createWebHashHistory,
  type RouteRecordRaw,
} from "vue-router";
import { useSessionStore } from "@/stores/session";
import type {
  AppNavGroupDefinition,
  AppNavItem,
  AppRouteMeta,
} from "@/types/navigation";

const appRouteMeta = (meta: AppRouteMeta) => meta;

/** Read-only network pages live under one hub reached from Settings. */
export const NETWORK_HUB_PATH = "/network";

export const APP_NAV_GROUPS: readonly AppNavGroupDefinition[] = [
  { id: "daily", labelKey: "Daily", order: 10 },
  { id: "grow", labelKey: "Grow", order: 20 },
  { id: "services", labelKey: "Services", order: 30 },
];

const appRoutes = [
  {
    path: "/account",
    component: () => import("@/views/AccountSetupView.vue"),
    meta: appRouteMeta({
      titleKey: "Saved Wallets",
      subtitleKey: "Create, restore, or switch wallets",
      navLabelKey: "Saved Wallets",
      navGroup: "system",
      navOrder: 30,
      icon: "account",
      requiresAccount: false,
      navPlacement: "footer",
    }),
  },
  {
    path: "/setup",
    component: () => import("@/views/SetupView.vue"),
    meta: appRouteMeta({
      titleKey: "Advanced settings",
      subtitleKey: "Network and developer settings",
      navLabelKey: "Advanced",
      navGroup: "system",
      navOrder: 20,
      icon: "advanced",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: "/settings",
    }),
  },
  {
    path: "/settings",
    component: () => import("@/views/SettingsView.vue"),
    meta: appRouteMeta({
      titleKey: "Settings",
      subtitleKey: "Network, language, and appearance",
      navLabelKey: "Settings",
      navGroup: "system",
      navOrder: 10,
      icon: "settings",
      requiresAccount: false,
      navPlacement: "footer",
    }),
  },
  {
    path: NETWORK_HUB_PATH,
    component: () => import("@/views/NetworkView.vue"),
    meta: appRouteMeta({
      titleKey: "Network",
      subtitleKey: "Explorer, governance, bridge, and offline status",
      navLabelKey: "Network",
      navGroup: "system",
      navOrder: 40,
      icon: "network",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: "/settings",
    }),
  },
  {
    path: "/wallet",
    component: () => import("@/views/WalletView.vue"),
    meta: appRouteMeta({
      titleKey: "Wallet",
      subtitleKey: "Balance, funding, and activity",
      navLabelKey: "Wallet",
      navGroup: "daily",
      navOrder: 10,
      icon: "wallet",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/activity",
    component: () => import("@/views/ActivityView.vue"),
    meta: appRouteMeta({
      titleKey: "Activity",
      subtitleKey: "Transfers and network activity",
      navLabelKey: "Activity",
      navGroup: "daily",
      navOrder: 15,
      icon: "wallet",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: "/wallet",
    }),
  },
  {
    path: "/stats",
    component: () => import("@/views/StatsView.vue"),
    meta: appRouteMeta({
      titleKey: "Network health",
      subtitleKey: "Supply, activity, and explorer signals",
      navLabelKey: "Stats",
      navGroup: "services",
      navOrder: 10,
      icon: "stats",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/vpn",
    component: () => import("@/views/VpnView.vue"),
    meta: appRouteMeta({
      titleKey: "Sora VPN",
      subtitleKey: "Private network connection",
      navLabelKey: "VPN",
      navGroup: "services",
      navOrder: 40,
      icon: "vpn",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/soracloud",
    component: () => import("@/views/SoraCloudView.vue"),
    meta: appRouteMeta({
      titleKey: "SoraCloud",
      subtitleKey: "Launch and monitor live services",
      navLabelKey: "SoraCloud",
      navGroup: "services",
      navOrder: 30,
      icon: "cloud",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/staking",
    component: () => import("@/views/StakingView.vue"),
    meta: appRouteMeta({
      titleKey: "Stake XOR",
      subtitleKey: "Choose a validator and manage stake",
      navLabelKey: "Staking",
      navGroup: "grow",
      navOrder: 10,
      icon: "staking",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/governance",
    component: () => import("@/views/ParliamentView.vue"),
    meta: appRouteMeta({
      titleKey: "Governance",
      subtitleKey: "Read-only Parliament workspace",
      navLabelKey: "Governance",
      navGroup: "system",
      navOrder: 60,
      icon: "governance",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: NETWORK_HUB_PATH,
    }),
  },
  {
    path: "/subscriptions",
    component: () => import("@/views/SubscriptionHubView.vue"),
    meta: appRouteMeta({
      titleKey: "Subscriptions",
      subtitleKey: "Recurring payments",
      navLabelKey: "Subscriptions",
      navGroup: "grow",
      navOrder: 30,
      icon: "subscriptions",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/sccp",
    component: () => import("@/views/SccpView.vue"),
    meta: appRouteMeta({
      titleKey: "SCCP Bridge",
      subtitleKey: "Governed SCCP routes and committed cross-chain messages",
      navLabelKey: "SCCP Bridge",
      navGroup: "system",
      navOrder: 70,
      icon: "bridge",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: NETWORK_HUB_PATH,
    }),
  },
  {
    path: "/send",
    component: () => import("@/views/SendView.vue"),
    meta: appRouteMeta({
      titleKey: "Send",
      subtitleKey: "Pay with a QR or account",
      navLabelKey: "Send",
      navGroup: "daily",
      navOrder: 20,
      icon: "send",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/receive",
    component: () => import("@/views/ReceiveView.vue"),
    meta: appRouteMeta({
      titleKey: "Receive",
      subtitleKey: "Receive funds",
      navLabelKey: "Receive",
      navGroup: "daily",
      navOrder: 30,
      icon: "receive",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/kaigi",
    component: () => import("@/views/KaigiView.vue"),
    meta: appRouteMeta({
      titleKey: "Kaigi",
      subtitleKey: "Wallet-based meeting links",
      navLabelKey: "Kaigi",
      navGroup: "daily",
      navOrder: 40,
      icon: "kaigi",
      requiresAccount: true,
      navPlacement: "primary",
    }),
  },
  {
    path: "/explore",
    component: () => import("@/views/ExploreView.vue"),
    meta: appRouteMeta({
      titleKey: "Explorer",
      subtitleKey: "Explorer QR and network status",
      navLabelKey: "Explore",
      navGroup: "system",
      navOrder: 50,
      icon: "explore",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: NETWORK_HUB_PATH,
    }),
  },
  {
    path: "/offline",
    component: () => import("@/views/OfflineView.vue"),
    meta: appRouteMeta({
      titleKey: "Offline",
      subtitleKey: "Offline evidence",
      navLabelKey: "Offline",
      navGroup: "system",
      navOrder: 80,
      icon: "offline",
      requiresAccount: true,
      navPlacement: "hidden",
      navParent: NETWORK_HUB_PATH,
    }),
  },
] as const satisfies readonly RouteRecordRaw[];

export const APP_NAV_ITEMS: readonly AppNavItem[] = appRoutes.map(
  ({ path, meta }) => ({
    to: path,
    ...meta,
  }),
);

export const APP_NAV_I18N_KEYS: readonly string[] = Object.freeze([
  ...new Set([
    ...APP_NAV_GROUPS.map((group) => group.labelKey),
    ...APP_NAV_ITEMS.flatMap((item) => [
      item.titleKey,
      item.subtitleKey,
      item.navLabelKey,
    ]),
  ]),
]);

const routes: RouteRecordRaw[] = [
  {
    path: "/",
    redirect: "/wallet",
  },
  ...appRoutes,
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const session = useSessionStore();
  if (!session.hydrated) {
    await session.hydrate();
  }
  if (to.meta.requiresAccount === true) {
    if (!session.secretsHydrated) {
      await session.syncStoredSecrets();
    }
    if (!session.hasAccount) {
      return "/account";
    }
  }
  return true;
});

export default router;
