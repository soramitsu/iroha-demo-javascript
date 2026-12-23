import { accountAddressBridge } from "./helpers/accountAddressBridge";
import { reactive, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import App from "@/App.vue";
import { useSessionStore } from "@/stores/session";
import { useEndpointStore } from "@/stores/endpoint";
import { MINAMOTO_CHAIN_PRESET } from "@/constants/chains";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
import { translate } from "@/i18n/messages";
import type { EndpointInspection } from "@/types/endpointInspection";

const route = reactive<{
  path: string;
  meta: { titleKey?: string; subtitleKey?: string; navParent?: string };
}>({
  path: "/account",
  meta: {
    titleKey: "Create wallet",
    subtitleKey: "Create or restore a wallet",
  },
});

vi.mock("vue-router", async () => {
  const actual =
    await vi.importActual<typeof import("vue-router")>("vue-router");
  return {
    ...actual,
    useRoute: () => route,
  };
});

const t = (key: string, params?: Record<string, string>) =>
  translate("en-US", key, params);
const networkSummary = (name: string, status: string) =>
  `${t("Network: {name}", { name: t(name) })} · ${t(status)}`;
const inspectionFor = (
  overrides: Partial<EndpointInspection>,
): EndpointInspection => ({
  schema: "iroha.wallet.endpoint-inspection.v1",
  toriiUrl: TAIRA_CHAIN_PRESET.connection.toriiUrl,
  expected: {
    chainId: TAIRA_CHAIN_PRESET.connection.chainId,
    networkId: TAIRA_CHAIN_PRESET.connection.networkId,
    networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
  },
  observed: {
    chainId: TAIRA_CHAIN_PRESET.connection.chainId,
    networkId: TAIRA_CHAIN_PRESET.connection.networkId,
    networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
  },
  identityStatus: "matched",
  accessMode: "read-write",
  checkedAtMs: 1,
  evidence: [],
  features: {} as EndpointInspection["features"],
  diagnostic: {
    code: "endpoint_identity_matched",
    message: "Endpoint identity matches the configured network.",
  },
  ...overrides,
});
const wrappers: VueWrapper[] = [];
let mobileViewportMatches = false;

describe("App shell", () => {
  beforeEach(() => {
    window.iroha = { ...window.iroha, ...accountAddressBridge };
    localStorage.clear();
    window.iroha = {
      ...window.iroha,
      setAppearance: vi.fn(async (preference) => ({
        preference,
        effective:
          preference === "dark" ? ("dark" as const) : ("light" as const),
      })),
      getAppearance: vi.fn(async () => ({
        preference: "system" as const,
        effective: "light" as const,
      })),
      onAppearanceChanged: vi.fn(() => () => {}),
    };
    document.title = "";
    mobileViewportMatches = false;
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1024,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: query.includes("max-width: 760px")
          ? mobileViewportMatches
          : query.includes("min-width: 761px") &&
            query.includes("max-width: 1179px"),
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(() => true),
      })),
    });
    route.path = "/account";
    route.meta = {
      titleKey: "Saved Wallets",
      subtitleKey: "Create, restore, or switch wallets",
    };
    setActivePinia(createPinia());
  });

  afterEach(() => {
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  });

  const mountApp = (options?: {
    withAccount?: boolean;
    accountId?: string;
  }) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        ...TAIRA_CHAIN_PRESET.connection,
      },
    });
    if (options?.withAccount) {
      session.$patch({
        accounts: [
          {
            displayName: "Alice",
            domain: "wonderland",
            accountId: options.accountId ?? "alice@wonderland",
            publicKeyHex: "ab".repeat(32),
            hasStoredSecret: true,
          },
        ],
        activeAccountId: options.accountId ?? "alice@wonderland",
      });
    }
    const wrapper = mount(App, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
        stubs: {
          RouterLink: {
            props: ["to"],
            template:
              '<a class="router-link-stub" href="#" :data-to="to"><slot /></a>',
          },
          RouterView: {
            template: '<div class="router-view-stub" />',
          },
          SakuraScene: true,
          AccountSwitcher: true,
        },
      },
    });
    wrappers.push(wrapper);
    return wrapper;
  };

  it("removes the empty sidebar during first-time onboarding", () => {
    const wrapper = mountApp();
    const labels = wrapper
      .findAll(".sidebar-footer .nav-label")
      .map((node) => node.text());

    expect(wrapper.findAll(".nav-group")).toHaveLength(0);
    expect(labels).toEqual([]);
    expect(wrapper.find(".desktop-sidebar").exists()).toBe(false);
    expect(
      wrapper.find('[data-testid="header-irohaconnect-button"]').exists(),
    ).toBe(false);
  });

  it("authenticates startup identity inspection with the active wallet and rechecks account changes", async () => {
    const accountId =
      "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";
    const previousBridge = window.iroha;
    const inspectEndpoint = vi.fn(async () => inspectionFor({}));
    window.iroha = { ...previousBridge, inspectEndpoint };
    try {
      mountApp({ withAccount: true, accountId });
      expect(inspectEndpoint).toHaveBeenLastCalledWith({
        toriiUrl: TAIRA_CHAIN_PRESET.connection.toriiUrl,
        chainId: TAIRA_CHAIN_PRESET.connection.chainId,
        networkId: TAIRA_CHAIN_PRESET.connection.networkId,
        networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
        accountId,
      });
      const session = useSessionStore();
      session.$patch({ activeAccountId: "" });
      await nextTick();
      expect(inspectEndpoint).toHaveBeenLastCalledWith(
        expect.objectContaining({ accountId: undefined }),
      );
      session.$patch({ activeAccountId: accountId });
      await nextTick();
      expect(inspectEndpoint).toHaveBeenLastCalledWith(
        expect.objectContaining({ accountId }),
      );
      expect(inspectEndpoint).toHaveBeenCalledTimes(3);
    } finally {
      window.iroha = previousBridge;
    }
  });

  it("keeps a persistent Sending paused banner visible for a mismatched endpoint", async () => {
    const wrapper = mountApp();
    const endpointStore = useEndpointStore();
    endpointStore.$patch({
      state: "ready",
      error: "",
      inspection: inspectionFor({
        observed: {
          chainId: "archived-chain",
          networkId: "archived-network",
          networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
        },
        identityStatus: "mismatched",
        accessMode: "read-only",
        diagnostic: {
          code: "endpoint_identity_mismatch",
          message: "Archived deployment mismatch. Writes are blocked.",
        },
      }),
    });
    await nextTick();

    const banner = wrapper.get('[data-testid="endpoint-safety-banner"]');
    expect(banner.attributes("role")).toBe("alert");
    expect(banner.text()).toContain(t("Sending paused"));
    expect(banner.text()).not.toContain(t("Writes blocked"));
    expect(banner.text()).toContain("Archived deployment mismatch");
    expect(
      wrapper
        .get('[data-testid="network-status-chip"]')
        .attributes("aria-label"),
    ).toBe(networkSummary("TAIRA Testnet", "Sending paused"));
    expect(wrapper.find(".brand-network").exists()).toBe(false);
  });

  it("shows the endpoint banner only when a finished check finds a problem", async () => {
    const previousBridge = window.iroha;
    window.iroha = {
      ...previousBridge,
      inspectEndpoint: vi.fn(() => new Promise<EndpointInspection>(() => {})),
    };
    const wrapper = mountApp();
    window.iroha = previousBridge;
    const endpointStore = useEndpointStore();
    const chip = () => wrapper.get('[data-testid="network-status-chip"]');
    const banner = () => wrapper.find('[data-testid="endpoint-safety-banner"]');
    await nextTick();

    expect(endpointStore.state).toBe("checking");
    expect(banner().exists()).toBe(false);
    expect(chip().attributes("aria-label")).toBe(
      networkSummary("TAIRA Testnet", "Checking…"),
    );
    expect(chip().get(".network-status-dot").classes()).toContain("is-pending");

    endpointStore.adoptInspection(inspectionFor({}));
    await nextTick();
    expect(banner().exists()).toBe(false);
    expect(chip().attributes("aria-label")).toBe(
      networkSummary("TAIRA Testnet", "Connected"),
    );
    expect(chip().get(".network-status-dot").classes()).toContain("is-ok");

    endpointStore.adoptInspection(
      inspectionFor({
        observed: null,
        identityStatus: "unreachable",
        accessMode: "offline",
        diagnostic: {
          code: "endpoint_unreachable",
          message: "Endpoint is unreachable.",
        },
      }),
    );
    await nextTick();
    expect(banner().exists()).toBe(true);
    expect(banner().classes()).toContain("is-offline");
    expect(banner().text()).toContain(t("Endpoint offline"));
    expect(banner().text()).toContain("Endpoint is unreachable.");
    expect(chip().attributes("aria-label")).toBe(
      networkSummary("TAIRA Testnet", "Offline"),
    );
    expect(chip().get(".network-status-dot").classes()).toContain("is-danger");
  });

  it("refreshes derived endpoint state after an account switch", async () => {
    mountApp({ withAccount: true });
    const session = useSessionStore();
    const endpointStore = useEndpointStore();
    const previousGeneration = endpointStore.generation;

    session.activeAccountId = "another@wonderland";
    await nextTick();

    expect(endpointStore.generation).toBeGreaterThan(previousGeneration);
  });

  it("uses the exact grouped navigation order without steps or descriptions", () => {
    route.path = "/wallet";
    route.meta = {
      titleKey: "Wallet",
      subtitleKey: "Balance, funding, and activity",
    };

    const wrapper = mountApp({ withAccount: true });
    const labelsFor = (group: string) =>
      wrapper
        .get(`[data-nav-group="${group}"]`)
        .findAll(".nav-label")
        .map((node) => node.text());

    expect(labelsFor("daily")).toEqual([
      t("Wallet"),
      t("Send"),
      t("Receive"),
      t("Kaigi"),
    ]);
    expect(labelsFor("grow")).toEqual([t("Staking"), t("Subscriptions")]);
    expect(labelsFor("services")).toEqual([
      t("Stats"),
      t("SoraCloud"),
      t("VPN"),
    ]);
    const navLabels = wrapper
      .get(".desktop-sidebar")
      .findAll(".nav-label")
      .map((node) => node.text());
    for (const label of ["Governance", "Explore", "Offline", "SCCP Bridge"]) {
      expect(navLabels).not.toContain(t(label));
    }
    expect(
      wrapper.findAll(".sidebar-footer .nav-label").map((node) => node.text()),
    ).toEqual([t("Settings"), t("Saved Wallets")]);
    expect(wrapper.find(".nav-step").exists()).toBe(false);
    expect(wrapper.find(".nav-description").exists()).toBe(false);
  });

  it("opens the mobile drawer and closes it when the route changes", async () => {
    mobileViewportMatches = true;
    const wrapper = mountApp({ withAccount: true });

    await wrapper.get(".mobile-nav-trigger").trigger("click");
    await nextTick();
    expect(
      document.body.querySelector("dialog.ui-dialog-drawer[open]"),
    ).toBeTruthy();
    expect(wrapper.get(".mobile-nav-trigger").attributes("aria-expanded")).toBe(
      "true",
    );

    route.path = "/settings";
    route.meta = {
      titleKey: "Settings",
      subtitleKey: "Endpoint and app preferences",
    };
    await nextTick();
    await nextTick();

    expect(
      document.body.querySelector("dialog.ui-dialog-drawer[open]"),
    ).toBeNull();
  });

  it("presents the mobile drawer as a labelled modal surface", async () => {
    mobileViewportMatches = true;
    const wrapper = mountApp({ withAccount: true });
    const trigger = wrapper.get(".mobile-nav-trigger");
    await nextTick();
    await nextTick();
    (trigger.element as HTMLButtonElement).focus();

    await trigger.trigger("click");
    await nextTick();

    const drawer = document.body.querySelector<HTMLDialogElement>(
      "dialog.ui-dialog-drawer[open]",
    );
    const labelledBy = drawer?.getAttribute("aria-labelledby");
    const describedBy = drawer?.getAttribute("aria-describedby");
    expect(drawer).toBeTruthy();
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy ?? "")?.textContent).toContain(
      t("Navigate"),
    );
    expect(describedBy).toBeTruthy();
    expect(drawer?.contains(document.activeElement)).toBe(true);
  });

  it("closes the drawer on Escape and restores focus to its trigger", async () => {
    mobileViewportMatches = true;
    const wrapper = mountApp({ withAccount: true });
    const trigger = wrapper.get(".mobile-nav-trigger");
    await nextTick();
    await nextTick();
    (trigger.element as HTMLButtonElement).focus();
    await trigger.trigger("click");
    await nextTick();
    const drawer = document.body.querySelector<HTMLDialogElement>(
      "dialog.ui-dialog-drawer[open]",
    );
    expect(drawer).toBeTruthy();

    drawer?.dispatchEvent(new Event("cancel", { cancelable: true }));
    await nextTick();
    await nextTick();

    expect(
      document.body.querySelector("dialog.ui-dialog-drawer[open]"),
    ).toBeNull();
    expect(document.activeElement).toBe(trigger.element);
  });

  it("restores drawer-trigger focus after backdrop dismissal", async () => {
    mobileViewportMatches = true;
    const wrapper = mountApp({ withAccount: true });
    const trigger = wrapper.get(".mobile-nav-trigger");
    await nextTick();
    await nextTick();
    (trigger.element as HTMLButtonElement).focus();
    await trigger.trigger("click");
    await nextTick();

    document.body
      .querySelector<HTMLDialogElement>("dialog.ui-dialog-drawer[open]")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
    await nextTick();

    expect(
      document.body.querySelector("dialog.ui-dialog-drawer[open]"),
    ).toBeNull();
    expect(document.activeElement).toBe(trigger.element);
  });

  it("traps forward and reverse focus within the open drawer", async () => {
    mobileViewportMatches = true;
    const wrapper = mountApp({ withAccount: true });
    await wrapper.get(".mobile-nav-trigger").trigger("click");
    await nextTick();

    const drawer = document.body.querySelector<HTMLDialogElement>(
      "dialog.ui-dialog-drawer[open]",
    );
    expect(drawer).toBeTruthy();
    const focusable = Array.from(
      drawer?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    );
    expect(focusable.length).toBeGreaterThan(1);
    focusable.forEach((element) => {
      Object.defineProperty(element, "offsetParent", {
        configurable: true,
        get: () => drawer,
      });
    });
    const first = focusable[0];
    const last = focusable.at(-1);

    last?.focus();
    drawer?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
    );
    expect(document.activeElement).toBe(first);

    first?.focus();
    drawer?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey: true,
        bubbles: true,
      }),
    );
    expect(document.activeElement).toBe(last);
  });

  it("closes the drawer after selecting a real navigation destination", async () => {
    mobileViewportMatches = true;
    const wrapper = mountApp({ withAccount: true });
    await wrapper.get(".mobile-nav-trigger").trigger("click");

    document.body
      .querySelector<HTMLElement>('.drawer-navigation [data-to="/send"]')
      ?.click();
    await nextTick();
    await nextTick();

    expect(
      document.body.querySelector("dialog.ui-dialog-drawer[open]"),
    ).toBeNull();
  });

  it("keeps desktop navigation text and accessible labels", async () => {
    route.path = "/wallet";
    route.meta = {
      titleKey: "Wallet",
      subtitleKey: "Balance, funding, and activity",
    };
    const wrapper = mountApp({ withAccount: true });
    const sendLink = wrapper.get('.sidebar [data-to="/send"]');

    const tooltip = sendLink.element.querySelector<HTMLElement>(
      ':scope > [role="tooltip"]',
    );
    expect(sendLink.attributes("aria-label")).toBe(t("Send"));
    expect(tooltip?.textContent?.trim()).toBe(t("Send"));
    expect(tooltip?.getAttribute("aria-hidden")).toBe("true");
  });

  it("marks exactly one current navigation destination", () => {
    route.path = "/wallet";
    route.meta = {
      titleKey: "Wallet",
      subtitleKey: "Balance, funding, and activity",
    };
    const wrapper = mountApp({ withAccount: true });

    const current = wrapper.findAll('.nav-link[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]?.attributes("data-to")).toBe("/wallet");
  });

  it("focuses the sole route heading and updates the document title", async () => {
    const wrapper = mountApp({ withAccount: true });

    route.path = "/receive";
    route.meta = {
      titleKey: "Receive",
      subtitleKey: "Show a payment QR",
    };
    await nextTick();
    await nextTick();

    const heading = wrapper.get(".workspace-heading h1");
    expect(wrapper.findAll(".workspace-header h1")).toHaveLength(1);
    expect(heading.text()).toBe(t("Receive"));
    expect(document.activeElement).toBe(heading.element);
    expect(document.title).toBe(`${t("Receive")} · ${t("Iroha Wallet")}`);
    expect(wrapper.find(".workspace-meta").exists()).toBe(false);
  });

  it("uses the video-first workspace treatment on Kaigi", () => {
    route.path = "/kaigi";
    route.meta = {
      titleKey: "Kaigi",
      subtitleKey: "Wallet-based meeting links",
    };

    const wrapper = mountApp({ withAccount: true });

    expect(wrapper.get(".workspace").classes()).toContain("kaigi-workspace");
  });

  it("keeps a branded Open wallet link and the IrohaConnect action", () => {
    const wrapper = mountApp({ withAccount: true });

    expect(wrapper.get(".brand-link").attributes("aria-label")).toBe(
      t("Open wallet"),
    );
    expect(wrapper.get(".brand-link").attributes("data-to")).toBe("/wallet");
    expect(
      wrapper.get('[data-testid="header-irohaconnect-button"]').text(),
    ).toContain("IrohaConnect");
  });

  it("uses the metadata-backed Saved Wallets title for the account route", () => {
    const wrapper = mountApp({ withAccount: true });

    expect(wrapper.get(".workspace-heading h1").text()).toBe(
      t("Saved Wallets"),
    );
    expect(wrapper.get(".section-label").text()).toBe(
      t("Create, restore, or switch wallets"),
    );
    expect(wrapper.findAll(".sidebar-footer .nav-label").at(-1)?.text()).toBe(
      t("Saved Wallets"),
    );
  });

  it("keeps language and appearance in Settings instead of the header", () => {
    for (const withAccount of [false, true]) {
      const wrapper = mountApp({ withAccount });
      const header = wrapper.get(".app-header");

      expect(header.find(".header-preferences").exists()).toBe(false);
      expect(header.find('[data-testid="locale-select"]').exists()).toBe(false);
      expect(header.find('[data-testid="appearance-select"]').exists()).toBe(
        false,
      );
      expect(header.findAll("select")).toHaveLength(0);
    }
  });

  it("highlights Settings and links back up from nested network pages", async () => {
    route.path = "/governance";
    route.meta = {
      titleKey: "Governance",
      subtitleKey: "Read-only Parliament workspace",
      navParent: "/network",
    };
    const wrapper = mountApp({ withAccount: true });

    const current = wrapper.findAll('.nav-link[aria-current="page"]');
    expect(current.map((link) => link.attributes("data-to"))).toEqual([
      "/settings",
    ]);
    const parentLink = wrapper.get('[data-testid="workspace-parent-link"]');
    expect(parentLink.attributes("data-to")).toBe("/network");
    expect(parentLink.text()).toBe(t("Network"));
    expect(wrapper.get(".workspace-heading h1").text()).toBe(t("Governance"));

    route.path = "/network";
    route.meta = {
      titleKey: "Network",
      subtitleKey: "Explorer, governance, bridge, and offline status",
      navParent: "/settings",
    };
    await nextTick();
    expect(
      wrapper
        .get('[data-testid="workspace-parent-link"]')
        .attributes("data-to"),
    ).toBe("/settings");
    expect(wrapper.get('[data-testid="workspace-parent-link"]').text()).toBe(
      t("Settings"),
    );

    route.path = "/wallet";
    route.meta = {
      titleKey: "Wallet",
      subtitleKey: "Balance, funding, and activity",
    };
    await nextTick();
    expect(wrapper.find('[data-testid="workspace-parent-link"]').exists()).toBe(
      false,
    );
    expect(wrapper.get(".section-label").text()).toBe(
      t("Balance, funding, and activity"),
    );
  });

  it("expands Services for an active service and keeps footer outside scrolling links", async () => {
    route.path = "/wallet";
    const wrapper = mountApp({ withAccount: true });
    expect(
      wrapper
        .get('[data-nav-group="services"] button')
        .attributes("aria-expanded"),
    ).toBe("false");
    route.path = "/vpn";
    await nextTick();
    expect(
      wrapper
        .get('[data-nav-group="services"] button')
        .attributes("aria-expanded"),
    ).toBe("true");
    expect(
      wrapper.get(".sidebar-scroll").find(".sidebar-footer").exists(),
    ).toBe(false);
  });

  it("keeps preferences out of the account menu and renders the account switcher when empty", () => {
    const wrapper = mountApp();
    const utilityPanel = wrapper.get(".utility-menu-panel");

    expect(utilityPanel.find('[data-testid="locale-select"]').exists()).toBe(
      false,
    );
    expect(utilityPanel.find('[data-testid^="theme-"]').exists()).toBe(false);
    expect(utilityPanel.find(".utility-menu-action").exists()).toBe(false);
    expect(utilityPanel.find("account-switcher-stub").exists()).toBe(true);
  });

  it("orders the header as IrohaConnect, network status, then account", () => {
    const wrapper = mountApp({ withAccount: true });
    const headerRail = wrapper.get(".header-rail");
    const children = Array.from(headerRail.element.children);
    const connect = headerRail.get(".header-connect").element;
    const network = headerRail.get('[data-testid="network-status-chip"]');
    const account = headerRail.get(".utility-menu").element;

    expect(children).toHaveLength(3);
    expect(children.indexOf(connect)).toBe(0);
    expect(children.indexOf(network.element)).toBe(1);
    expect(children.indexOf(account)).toBe(2);
    expect(network.element.tagName).toBe("A");
    expect(network.attributes("data-to")).toBe("/settings");
  });

  it("shows the active network as a read-only chip that follows Settings changes", async () => {
    const wrapper = mountApp();
    const session = useSessionStore();
    const chip = wrapper.get('[data-testid="network-status-chip"]');

    expect(chip.attributes("data-to")).toBe("/settings");
    expect(chip.find("select").exists()).toBe(false);
    expect(chip.get(".network-status-name").text()).toBe(t("TAIRA Testnet"));
    expect(chip.attributes("aria-label")).toContain(
      t("Network: {name}", { name: t("TAIRA Testnet") }),
    );
    expect(chip.attributes("title")).toBe(chip.attributes("aria-label"));

    session.useChainProfile({ ...MINAMOTO_CHAIN_PRESET.connection });
    await nextTick();

    expect(chip.get(".network-status-name").text()).toBe(t("MINAMOTO Mainnet"));
    expect(chip.attributes("aria-label")).toContain(
      t("Network: {name}", { name: t("MINAMOTO Mainnet") }),
    );

    session.updateConnection({ toriiUrl: "http://127.0.0.1:8080" });
    await nextTick();
    expect(chip.get(".network-status-name").text()).toBe(t("Custom endpoint"));
  });
});
