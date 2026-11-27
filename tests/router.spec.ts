import { accountAddressBridge } from "./helpers/accountAddressBridge";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountAddress } from "@iroha/iroha-js/browser";
import { createPinia, setActivePinia } from "pinia";
import router, { APP_NAV_ITEMS, NETWORK_HUB_PATH } from "@/router";
import { SESSION_STORAGE_KEY, SESSION_STORAGE_SCHEMA } from "@/stores/session";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
import { useSessionStore } from "@/stores/session";

const SAVED_PUBLIC_KEY =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const SAVED_ACCOUNT_ID = AccountAddress.fromAccount({
  publicKey: Uint8Array.from(SAVED_PUBLIC_KEY.match(/.{2}/gu) ?? [], (byte) =>
    Number.parseInt(byte, 16),
  ),
  algorithm: "ed25519",
}).toI105(TAIRA_CHAIN_PRESET.connection.networkPrefix);
const savedSession = {
  schema: SESSION_STORAGE_SCHEMA,
  connection: { ...TAIRA_CHAIN_PRESET.connection },
  authority: {
    accountId: "",
    signingAlgorithm: "ed25519",
    hasStoredSecret: false,
  },
  accounts: [
    {
      displayName: "Alice",
      domain: "wonderland",
      accountId: SAVED_ACCOUNT_ID,
      publicKeyHex: SAVED_PUBLIC_KEY,
      signingAlgorithm: "ed25519",
      hasStoredSecret: true,
      localOnly: false,
    },
  ],
  activeAccountId: SAVED_ACCOUNT_ID,
};
const isSecureVaultAvailable = vi.fn(async () => true);
const listAccountSecretFlags = vi.fn(async () => ({
  [SAVED_ACCOUNT_ID]: true,
}));

describe("router guard", () => {
  beforeEach(() => {
    localStorage.clear();
    isSecureVaultAvailable.mockClear();
    listAccountSecretFlags.mockClear();
    (window as { iroha?: unknown }).iroha = {
      ...accountAddressBridge,
      isSecureVaultAvailable,
      listAccountSecretFlags,
    };
    setActivePinia(createPinia());
  });

  it("keeps route views lazy until their route is visited", () => {
    const routeComponents = router
      .getRoutes()
      .filter((route) => route.path !== "/")
      .map((route) => route.components?.default);

    expect(routeComponents).toHaveLength(APP_NAV_ITEMS.length);
    expect(
      routeComponents.every((component) => typeof component === "function"),
    ).toBe(true);
  });

  it("allows protected routes when a saved account is present", async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(savedSession));

    await router.push("/vpn");

    expect(router.currentRoute.value.path).toBe("/vpn");
    expect(useSessionStore().hasAccount).toBe(true);
    expect(listAccountSecretFlags).toHaveBeenCalledWith({
      accountIds: [SAVED_ACCOUNT_ID],
    });
  });

  it("opens the wallet from the root route when a saved account is present", async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(savedSession));

    await router.push("/");

    expect(router.currentRoute.value.path).toBe("/wallet");
    expect(useSessionStore().hasAccount).toBe(true);
  });

  it("allows the SoraCloud route when a saved account is present", async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(savedSession));

    await router.push("/soracloud");

    expect(router.currentRoute.value.path).toBe("/soracloud");
    expect(useSessionStore().hasAccount).toBe(true);
  });

  it("redirects protected routes to account when no saved account exists", async () => {
    await router.push("/wallet");

    expect(router.currentRoute.value.path).toBe("/account");
    expect(useSessionStore().hasAccount).toBe(false);
  });

  it("allows settings before a saved account exists", async () => {
    await router.push("/settings");

    expect(router.currentRoute.value.path).toBe("/settings");
    expect(useSessionStore().hasAccount).toBe(false);
    expect(isSecureVaultAvailable).not.toHaveBeenCalled();
  });

  it("derives protected-route behavior from route metadata", async () => {
    await router.push("/setup");

    expect(router.currentRoute.value.path).toBe("/account");
    expect(
      router.getRoutes().find((route) => route.path === "/setup")?.meta
        .requiresAccount,
    ).toBe(true);
    expect(
      router.getRoutes().find((route) => route.path === "/settings")?.meta
        .requiresAccount,
    ).toBe(false);
  });

  it("exposes one metadata-backed source for grouped navigation", () => {
    const labelsFor = (group: "daily" | "grow" | "services") =>
      APP_NAV_ITEMS.filter(
        (item) => item.navPlacement === "primary" && item.navGroup === group,
      )
        .sort((left, right) => left.navOrder - right.navOrder)
        .map((item) => item.navLabelKey);

    expect(labelsFor("daily")).toEqual(["Wallet", "Send", "Receive", "Kaigi"]);
    expect(labelsFor("grow")).toEqual(["Staking", "Subscriptions"]);
    expect(labelsFor("services")).toEqual(["Stats", "SoraCloud", "VPN"]);
    expect(
      APP_NAV_ITEMS.filter((item) => item.navPlacement === "footer")
        .sort((left, right) => left.navOrder - right.navOrder)
        .map((item) => item.navLabelKey),
    ).toEqual(["Settings", "Saved Wallets"]);
    expect(
      APP_NAV_ITEMS.every(
        (item) =>
          item.titleKey &&
          item.subtitleKey &&
          item.icon &&
          typeof item.requiresAccount === "boolean",
      ),
    ).toBe(true);
  });

  it("keeps every navigable component route in metadata exactly once", () => {
    const navigableRoutes = router
      .getRoutes()
      .filter(
        (route) => route.path !== "/" && Boolean(route.components?.default),
      )
      .map((route) => route.path)
      .sort();
    const metadataRoutes = APP_NAV_ITEMS.map((item) => item.to).sort();

    expect(new Set(metadataRoutes).size).toBe(metadataRoutes.length);
    expect(metadataRoutes).toEqual(navigableRoutes);
  });

  it("uses unique, finite ordering coordinates within every nav group", () => {
    const coordinates = APP_NAV_ITEMS.map(
      (item) => `${item.navPlacement}:${item.navGroup}:${item.navOrder}`,
    );

    expect(new Set(coordinates).size).toBe(coordinates.length);
    for (const item of APP_NAV_ITEMS) {
      expect(Number.isSafeInteger(item.navOrder)).toBe(true);
      expect(item.navOrder).toBeGreaterThan(0);
      if (item.navPlacement === "primary") {
        expect(["daily", "grow", "services"]).toContain(item.navGroup);
        expect(item.requiresAccount).toBe(true);
      } else if (item.navPlacement === "footer") {
        expect(item.navGroup).toBe("system");
      } else {
        expect(item.navPlacement).toBe("hidden");
        expect(item.requiresAccount).toBe(true);
      }
    }
  });

  it("keeps metadata and normalized router records in lockstep", () => {
    for (const item of APP_NAV_ITEMS) {
      const record = router.getRoutes().find((route) => route.path === item.to);
      expect(record, `missing route record for ${item.to}`).toBeTruthy();
      expect(record?.meta).toMatchObject({
        titleKey: item.titleKey,
        subtitleKey: item.subtitleKey,
        navLabelKey: item.navLabelKey,
        navGroup: item.navGroup,
        navOrder: item.navOrder,
        icon: item.icon,
        requiresAccount: item.requiresAccount,
        navPlacement: item.navPlacement,
      });
    }
  });

  it("moves read-only protocol dashboards behind the Settings Network hub", () => {
    const item = (path: string) =>
      APP_NAV_ITEMS.find((candidate) => candidate.to === path);

    expect(NETWORK_HUB_PATH).toBe("/network");
    expect(item(NETWORK_HUB_PATH)).toMatchObject({
      titleKey: "Network",
      navLabelKey: "Network",
      navPlacement: "hidden",
      navParent: "/settings",
      requiresAccount: true,
    });
    expect(
      APP_NAV_ITEMS.filter((candidate) => candidate.navParent === "/network")
        .sort((left, right) => left.navOrder - right.navOrder)
        .map((candidate) => candidate.to),
    ).toEqual(["/explore", "/governance", "/sccp", "/offline"]);
    for (const path of ["/explore", "/governance", "/sccp", "/offline"]) {
      expect(item(path)?.navPlacement, path).toBe("hidden");
    }
    expect(item("/settings")?.subtitleKey).toBe(
      "Network, language, and appearance",
    );
  });

  it("keeps hidden network pages routable for a saved wallet", async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(savedSession));

    for (const path of [
      "/network",
      "/explore",
      "/governance",
      "/sccp",
      "/offline",
    ]) {
      await router.push(path);
      expect(router.currentRoute.value.path).toBe(path);
    }
    // Each push loads one lazy route view module.
  }, 30_000);

  it("uses the current-contract subtitles for governance, offline, and receive", () => {
    const subtitleFor = (path: string) =>
      APP_NAV_ITEMS.find((item) => item.to === path)?.subtitleKey;

    expect(subtitleFor("/governance")).toBe("Read-only Parliament workspace");
    expect(subtitleFor("/offline")).toBe("Offline evidence");
    expect(subtitleFor("/receive")).toBe("Receive funds");
  });

  it("does not pass through the root redirect when no saved wallet exists", async () => {
    await router.push("/");

    expect(router.currentRoute.value.path).toBe("/account");
    expect(useSessionStore().hasAccount).toBe(false);
  });
});
