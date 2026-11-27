<template>
  <SakuraScene />
  <div class="app-container">
    <a class="skip-link" href="#workspace-main" @click.prevent="focusWorkspace">
      {{ t("Skip to content") }}
    </a>
    <header class="app-header">
      <div class="app-header-drag-region" aria-hidden="true"></div>

      <RouterLink
        :to="brandDestination"
        class="brand-link"
        :aria-label="t('Open wallet')"
      >
        <span class="brand-mark">
          <img :src="IrohaLogo" alt="" class="logo" />
        </span>
        <span class="brand-copy">
          <span class="brand-name">{{ t("Iroha Wallet") }}</span>
        </span>
      </RouterLink>

      <AppIconButton
        class="mobile-nav-trigger"
        :label="mobileNavOpen ? t('Close navigation') : t('Navigate')"
        aria-controls="app-navigation-drawer"
        :aria-expanded="mobileNavOpen"
        @click="openNavigation"
      >
        <AppIcon :name="mobileNavOpen ? 'close' : 'menu'" />
      </AppIconButton>

      <div class="header-rail">
        <HeaderIrohaConnectButton />

        <RouterLink
          to="/settings"
          class="network-status-chip"
          data-testid="network-status-chip"
          :aria-label="networkSummary"
          :title="networkSummary"
        >
          <span class="network-status-icon" aria-hidden="true">
            <AppIcon name="network" />
            <span
              class="network-status-dot"
              :class="`is-${networkTone}`"
            ></span>
          </span>
          <span class="network-status-name">{{ networkName }}</span>
        </RouterLink>

        <details ref="utilityMenu" class="utility-menu">
          <summary class="utility-menu-trigger" :aria-label="t('Account')">
            <AppIcon name="account" />
            <span class="utility-menu-account">
              {{ activeAccountLabel || t("Navigate") }}
            </span>
            <AppIcon name="chevron" />
          </summary>
          <div class="utility-menu-panel">
            <AccountSwitcher />
          </div>
        </details>
      </div>
    </header>

    <div
      v-if="endpointStatus.degraded"
      class="endpoint-safety-banner"
      :class="{ 'is-offline': endpointStatus.accessMode === 'offline' }"
      role="alert"
      data-testid="endpoint-safety-banner"
    >
      <AppIcon name="network" />
      <div>
        <strong>{{ endpointBannerTitle }}</strong>
        <span>{{ endpointBannerMessage }}</span>
      </div>
      <RouterLink to="/settings">{{ t("Open settings") }}</RouterLink>
    </div>

    <div class="app-shell" :class="{ 'is-onboarding': isOnboarding }">
      <aside
        v-if="!isOnboarding"
        id="app-navigation"
        class="sidebar desktop-sidebar"
        :aria-hidden="isMobileViewport || undefined"
      >
        <AppNavigation
          :groups="primaryNavGroups"
          :footer-items="footerNavItems"
          :active-path="activeNavPath"
          :active-semantics="!isMobileViewport"
        />
      </aside>

      <section
        class="workspace"
        :class="{ 'kaigi-workspace': route.path.startsWith('/kaigi') }"
      >
        <header class="workspace-header">
          <div class="workspace-heading">
            <p v-if="parentNavItem" class="section-label">
              <RouterLink
                :to="parentNavItem.to"
                class="workspace-parent-link"
                data-testid="workspace-parent-link"
              >
                <AppIcon name="chevron" />
                <span>{{ t(parentNavItem.navLabelKey) }}</span>
              </RouterLink>
            </p>
            <p v-else-if="!isOnboarding" class="section-label">
              {{ routeSubtitle }}
            </p>
            <h1 ref="routeHeading" tabindex="-1">{{ routeTitle }}</h1>
          </div>
          <div
            id="route-header-actions"
            class="workspace-actions"
            aria-live="polite"
          ></div>
        </header>
        <main
          id="workspace-main"
          ref="workspaceMain"
          class="workspace-body"
          tabindex="0"
        >
          <RouterView />
        </main>
      </section>
    </div>
  </div>

  <AppDialog
    :open="mobileNavOpen"
    class="mobile-navigation-dialog"
    variant="drawer"
    :title="t('Navigate')"
    :description="t('Choose a destination')"
    :close-label="t('Close navigation')"
    initial-focus-selector=".nav-link.active, .nav-link"
    @close="closeNavigation"
  >
    <AppNavigation
      id="app-navigation-drawer"
      class="sidebar drawer-navigation"
      :groups="primaryNavGroups"
      :footer-items="footerNavItems"
      :active-path="activeNavPath"
      :active-semantics="isMobileViewport && mobileNavOpen"
      @navigate="closeNavigation"
    />
  </AppDialog>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from "vue";
import { useRoute } from "vue-router";
import { useSessionStore } from "./stores/session";
import { useEndpointStore } from "@/stores/endpoint";
import { useAppI18n } from "@/composables/useAppI18n";
import { useNetworkStatus } from "@/composables/useNetworkStatus";
import IrohaLogo from "@/assets/iroha_logo.svg";
import SakuraScene from "@/components/SakuraScene.vue";
import AccountSwitcher from "@/components/AccountSwitcher.vue";
import AppIcon from "@/components/AppIcon.vue";
import AppNavigation from "@/components/AppNavigation.vue";
import HeaderIrohaConnectButton from "@/components/HeaderIrohaConnectButton.vue";
import { AppDialog, AppIconButton } from "@/components/ui";
import { APP_NAV_GROUPS, APP_NAV_ITEMS } from "@/router";
import type { AppNavItem } from "@/types/navigation";
import { getAccountDisplayLabel } from "@/utils/accountId";

const NAV_ITEMS_BY_PATH = new Map(APP_NAV_ITEMS.map((item) => [item.to, item]));

const route = useRoute();
const session = useSessionStore();
const endpointStatus = useEndpointStore();
const isOnboarding = computed(
  () => route.path === "/account" && session.accounts.length === 0,
);
const { t } = useAppI18n();
const {
  networkName,
  tone: networkTone,
  summary: networkSummary,
} = useNetworkStatus();
const utilityMenu = ref<HTMLDetailsElement | null>(null);
const routeHeading = ref<HTMLHeadingElement | null>(null);
const workspaceMain = ref<HTMLElement | null>(null);
const mobileNavOpen = ref(false);
const isMobileViewport = ref(false);
let mobileViewportQuery: MediaQueryList | null = null;

// The banner is reserved for a finished check that found a problem; routine
// checking is shown quietly by the header network chip.
const endpointBannerTitle = computed(() =>
  endpointStatus.accessMode === "offline"
    ? t("Endpoint offline")
    : t("Sending paused"),
);
const endpointBannerMessage = computed(
  () =>
    endpointStatus.diagnostic ||
    t("Endpoint identity could not be verified. Reads remain available."),
);
const activeAccountLabel = computed(() =>
  getAccountDisplayLabel(
    session.activeAccount,
    "",
    session.connection.networkPrefix,
  ),
);
const brandDestination = computed(() =>
  session.hasAccount ? "/wallet" : "/account",
);

const routeTitle = computed(() =>
  t(isOnboarding.value ? "Account Setup" : route.meta.titleKey || "Wallet"),
);
const routeSubtitle = computed(() =>
  t(route.meta.subtitleKey || "Balance, funding, and activity"),
);

const parentNavItem = computed(() =>
  route.meta.navParent ? NAV_ITEMS_BY_PATH.get(route.meta.navParent) : null,
);

// Nested pages (Settings → Network → Governance) highlight the visible
// navigation destination they were reached from.
const activeNavPath = computed(() => {
  let path = route.path;
  let parent = route.meta.navParent;
  const visited = new Set<string>();
  while (parent && !visited.has(parent)) {
    visited.add(parent);
    path = parent;
    parent = NAV_ITEMS_BY_PATH.get(parent)?.navParent;
  }
  return path;
});

const canShowNavItem = (item: AppNavItem) =>
  !item.requiresAccount || session.hasAccount;

const primaryNavGroups = computed(() =>
  [...APP_NAV_GROUPS]
    .sort((left, right) => left.order - right.order)
    .map((group) => ({
      ...group,
      items: APP_NAV_ITEMS.filter(
        (item) =>
          item.navPlacement === "primary" &&
          item.navGroup === group.id &&
          canShowNavItem(item),
      ).sort((left, right) => left.navOrder - right.navOrder),
    }))
    .filter((group) => group.items.length > 0),
);

const footerNavItems = computed(() =>
  APP_NAV_ITEMS.filter(
    (item) => item.navPlacement === "footer" && canShowNavItem(item),
  ).sort((left, right) => left.navOrder - right.navOrder),
);

const closeNavigation = () => {
  mobileNavOpen.value = false;
};

const openNavigation = () => {
  mobileNavOpen.value = true;
};

const syncMobileViewport = (event?: MediaQueryListEvent) => {
  const matches = event?.matches ?? mobileViewportQuery?.matches ?? false;
  isMobileViewport.value = matches;
  if (!matches) {
    closeNavigation();
  }
};

const focusWorkspace = () => {
  workspaceMain.value?.focus({ preventScroll: false });
};

watch(
  () =>
    [
      session.connection.toriiUrl,
      session.connection.chainId,
      session.connection.networkId,
      session.connection.networkPrefix,
      session.activeAccountId,
    ] as const,
  async ([toriiUrl, chainId, networkId, networkPrefix, accountId]) => {
    const inspection = await endpointStatus.inspect({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      accountId: accountId || undefined,
    });
    const trusted =
      inspection?.identityStatus === "matched" &&
      inspection.observed?.networkId;
    if (
      trusted &&
      trusted !== networkId &&
      session.connection.toriiUrl === toriiUrl &&
      session.connection.chainId === chainId &&
      session.connection.networkPrefix === networkPrefix
    ) {
      session.updateConnection({ networkId: trusted });
      session.persistState();
    }
  },
  { immediate: true },
);

onMounted(() => {
  mobileViewportQuery = window.matchMedia("(max-width: 760px)");
  syncMobileViewport();
  mobileViewportQuery.addEventListener("change", syncMobileViewport);
});

onBeforeUnmount(() => {
  mobileViewportQuery?.removeEventListener("change", syncMobileViewport);
});

let previousRoutePath: string | null = null;
watch(
  [() => route.path, routeTitle],
  async ([path, title]) => {
    document.title = `${title} · ${t("Iroha Wallet")}`;
    if (path === previousRoutePath) {
      return;
    }
    previousRoutePath = path;
    closeNavigation();
    if (utilityMenu.value) {
      utilityMenu.value.open = false;
    }
    await nextTick();
    routeHeading.value?.focus({ preventScroll: true });
  },
  { immediate: true, flush: "post" },
);
</script>
