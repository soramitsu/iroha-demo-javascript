import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import SettingsView from "@/views/SettingsView.vue";
import {
  DEFAULT_CHAIN_PRESET,
  MINAMOTO_CHAIN_PRESET,
} from "@/constants/chains";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
import { translate } from "@/i18n/messages";
import { useEndpointStore } from "@/stores/endpoint";
import { useLocaleStore } from "@/stores/locale";
import { SESSION_STORAGE_KEY, useSessionStore } from "@/stores/session";
import { useThemeStore } from "@/stores/theme";
import type {
  EndpointFeature,
  EndpointFeatureMap,
  EndpointInspection,
} from "@/types/endpointInspection";

const inspectEndpointMock = vi.fn();

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  inspectEndpoint: (input: {
    toriiUrl: string;
    chainId: string;
    networkId: string;
    networkPrefix: number;
  }) => inspectEndpointMock(input),
}));

const t = (key: string, params?: Record<string, string>) =>
  translate("en-US", key, params);
type EndpointInspectionInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
};
const endpointFeatures = (supported: boolean): EndpointFeatureMap => {
  const features: EndpointFeature[] = [
    "accountRegistration",
    "assetTransfers",
    "kaigiMeetings",
    "governanceWrites",
    "stakingWrites",
    "subscriptionWrites",
    "soraCloudLeases",
    "vpnSessions",
    "irohaConnectSessions",
  ];
  return Object.fromEntries(
    features.map((feature) => [
      feature,
      {
        supported,
        source: "openapi",
        requiredOperations: [],
        missingOperations: [],
      },
    ]),
  ) as unknown as EndpointFeatureMap;
};
const matchingInspection = (
  input: EndpointInspectionInput,
): EndpointInspection => ({
  schema: "iroha.wallet.endpoint-inspection.v1",
  toriiUrl: input.toriiUrl,
  expected: {
    chainId: input.chainId,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
  },
  observed: {
    chainId: input.chainId,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
  },
  identityStatus: "matched",
  accessMode: "read-write",
  checkedAtMs: 1,
  evidence: [],
  features: endpointFeatures(true),
  diagnostic: {
    code: "endpoint_identity_matched",
    message: "Endpoint identity matches the configured network.",
  },
});

describe("SettingsView", () => {
  let activeWrapper: ReturnType<typeof mount> | null = null;

  beforeEach(() => {
    localStorage.clear();
    inspectEndpointMock.mockReset();
    inspectEndpointMock.mockImplementation((input: EndpointInspectionInput) =>
      matchingInspection(input),
    );
    setActivePinia(createPinia());
  });

  afterEach(() => {
    activeWrapper?.unmount();
    activeWrapper = null;
    document.body.innerHTML = "";
  });

  const mountView = (
    toriiUrl = DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    options?: { withAccount?: boolean },
  ) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        ...DEFAULT_CHAIN_PRESET.connection,
        toriiUrl,
      },
    });
    if (options?.withAccount) {
      session.$patch({
        accounts: [
          {
            displayName: "Alice",
            domain: "wonderland",
            accountId: "alice@wonderland",
            publicKeyHex: "ab".repeat(32),
            hasStoredSecret: true,
          },
        ],
        activeAccountId: "alice@wonderland",
      });
    }
    activeWrapper = mount(SettingsView, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
        stubs: { RouterLink: { template: "<a><slot /></a>" } },
      },
    });
    return activeWrapper;
  };

  const getButtonByText = (
    wrapper: ReturnType<typeof mount>,
    label: string,
  ) => {
    const button = wrapper
      .findAll("button")
      .find((node) => node.text() === label);
    if (!button) {
      throw new Error(`Button not found: ${label}`);
    }
    return button;
  };

  it("shows the default endpoint and current chain settings", () => {
    const wrapper = mountView();
    const endpointInput = wrapper.get<HTMLInputElement>(
      '[data-testid="settings-torii-url-input"]',
    );
    const inputs = wrapper.findAll("input").map((node) => {
      return (node.element as HTMLInputElement).value;
    });

    expect(endpointInput.attributes("type")).toBe("url");
    expect(endpointInput.attributes("name")).toBe("toriiUrl");
    expect(endpointInput.attributes("aria-describedby")).toBe(
      "settings-endpoint-status settings-endpoint-error",
    );
    expect(endpointInput.attributes("translate")).toBe("no");
    expect(wrapper.text()).toContain(DEFAULT_CHAIN_PRESET.connection.toriiUrl);
    expect(wrapper.text()).toContain(
      t(
        "The server must match your selected network before you can send funds.",
      ),
    );
    expect(inputs).toContain(DEFAULT_CHAIN_PRESET.connection.chainId);
    expect(inputs).toContain(DEFAULT_CHAIN_PRESET.connection.networkId);
    expect(inputs).toContain(
      String(DEFAULT_CHAIN_PRESET.connection.networkPrefix),
    );
    expect(wrapper.text()).toContain(t("Default endpoint"));
  });

  it("shows Chain ID and NetworkId as distinct readonly identity fields", () => {
    const wrapper = mountView();
    const chainId = wrapper.get<HTMLInputElement>('input[name="chainId"]');
    const networkId = wrapper.get<HTMLInputElement>('input[name="networkId"]');

    expect((chainId.element as HTMLInputElement).value).toBe(
      DEFAULT_CHAIN_PRESET.connection.chainId,
    );
    expect(chainId.attributes("readonly")).toBeDefined();
    expect(chainId.attributes("aria-label")).toBe(t("Chain ID"));
    expect((networkId.element as HTMLInputElement).value).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
    expect(networkId.attributes("readonly")).toBeDefined();
    expect(networkId.attributes("aria-label")).toBe(t("NetworkId"));
  });

  it("saves a normalized custom endpoint without checking chain metadata", async () => {
    const wrapper = mountView();
    const session = useSessionStore();

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue(" http://127.0.0.1:8080/ ");
    await getButtonByText(wrapper, t("Save without checking")).trigger("click");
    await flushPromises();

    expect(session.connection.toriiUrl).toBe("http://127.0.0.1:8080");
    expect(session.connection.networkId).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
    expect(session.connection.networkPrefix).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    );
    expect(wrapper.text()).toContain(t("Endpoint saved."));
    expect(
      JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}").connection
        .toriiUrl,
    ).toBe("http://127.0.0.1:8080");
  });

  it("restores known endpoint metadata when saving a preset endpoint without checking", async () => {
    const wrapper = mountView("http://127.0.0.1:8080");
    const session = useSessionStore();
    session.updateConnection({
      chainId: "00000000-0000-0000-0000-000000000000",
      networkPrefix: 1,
    });

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue(DEFAULT_CHAIN_PRESET.connection.toriiUrl);
    await getButtonByText(wrapper, t("Save without checking")).trigger("click");
    await flushPromises();

    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
    expect(session.connection.networkId).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
    expect(session.connection.networkPrefix).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    );
  });

  it("rejects unsupported endpoint schemes", async () => {
    const wrapper = mountView();
    const session = useSessionStore();

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("ftp://example.com");
    await getButtonByText(wrapper, t("Save without checking")).trigger("click");
    await flushPromises();

    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
    expect(wrapper.text()).toContain(
      t("Endpoint must start with http:// or https://."),
    );
    expect(document.activeElement).toBe(
      wrapper.get('[data-testid="settings-torii-url-input"]').element,
    );
  });

  it("checks and saves the draft endpoint", async () => {
    const wrapper = mountView();
    const session = useSessionStore();

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("http://localhost:8080/");
    await getButtonByText(wrapper, t("Check & Save")).trigger("click");
    await flushPromises();

    expect(inspectEndpointMock).toHaveBeenCalledWith({
      toriiUrl: "http://localhost:8080",
      chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
      networkId: DEFAULT_CHAIN_PRESET.connection.networkId,
      networkPrefix: DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    });
    expect(session.connection.toriiUrl).toBe("http://localhost:8080");
    expect(session.connection.networkId).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
    expect(session.connection.networkPrefix).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    );
    expect(
      JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}").connection
        .toriiUrl,
    ).toBe("http://localhost:8080");
    expect(
      JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}").connection
        .chainId,
    ).toBe(DEFAULT_CHAIN_PRESET.connection.chainId);
    expect(wrapper.text()).toContain(
      t("Endpoint identity verified and saved."),
    );
    expect(wrapper.get('[role="status"]').text()).toBe(
      t("Endpoint identity verified and saved."),
    );
    expect(
      wrapper.get('[data-testid="endpoint-diagnostics"]').text(),
    ).toContain(t("Read and write"));
    expect(wrapper.get('[data-testid="observed-chain-id"]').text()).toBe(
      DEFAULT_CHAIN_PRESET.connection.chainId,
    );
    expect(wrapper.get('[data-testid="observed-network-id"]').text()).toBe(
      t("Not observed"),
    );
  });

  it("keeps a mismatched endpoint configured for reads without retargeting the wallet", async () => {
    inspectEndpointMock.mockImplementationOnce(
      (input: {
        toriiUrl: string;
        chainId: string;
        networkId: string;
        networkPrefix: number;
      }) => ({
        schema: "iroha.wallet.endpoint-inspection.v1",
        toriiUrl: input.toriiUrl,
        expected: {
          chainId: input.chainId,
          networkId: input.networkId,
          networkPrefix: input.networkPrefix,
        },
        observed: {
          chainId: "archived-chain",
          networkId: "archived-network",
          networkPrefix: input.networkPrefix,
        },
        identityStatus: "mismatched",
        accessMode: "read-only",
        checkedAtMs: 1,
        evidence: [],
        features: endpointFeatures(false),
        diagnostic: {
          code: "endpoint_identity_mismatch",
          message: "Archived deployment mismatch. Writes are blocked.",
        },
      }),
    );
    const wrapper = mountView();
    const session = useSessionStore();

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("http://localhost:8080/");
    await getButtonByText(wrapper, t("Check & Save")).trigger("click");
    await flushPromises();

    expect(session.connection.toriiUrl).toBe("http://localhost:8080");
    expect(session.connection.networkId).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
    expect(wrapper.get('[role="status"]').text()).toContain(
      "Endpoint saved in read-only mode: Archived deployment mismatch. Writes are blocked.",
    );
    expect(
      wrapper.get('[data-testid="endpoint-diagnostics"]').text(),
    ).toContain("archived-network");
  });

  it("does not save a draft endpoint when the check fails", async () => {
    inspectEndpointMock.mockRejectedValueOnce(
      new Error("metadata unavailable"),
    );
    const wrapper = mountView();
    const session = useSessionStore();
    const endpointStore = useEndpointStore();
    const activeInspection = matchingInspection({
      toriiUrl: session.connection.toriiUrl,
      chainId: session.connection.chainId,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
    });
    endpointStore.adoptInspection(activeInspection);

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("http://localhost:8080/");
    await getButtonByText(wrapper, t("Check & Save")).trigger("click");
    await flushPromises();

    expect(inspectEndpointMock).toHaveBeenCalledWith({
      toriiUrl: "http://localhost:8080",
      chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
      networkId: DEFAULT_CHAIN_PRESET.connection.networkId,
      networkPrefix: DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    });
    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
    expect(endpointStore.inspection).toEqual(activeInspection);
    expect(endpointStore.writeAllowed).toBe(true);
    expect(endpointStore.error).toBe("");
    expect(wrapper.text()).toContain("metadata unavailable");
    expect(wrapper.get('[role="alert"]').text()).toBe("metadata unavailable");
    expect(
      wrapper.get('[data-testid="endpoint-diagnostics"]').text(),
    ).toContain(t("Read and write"));
  });

  it("keeps active endpoint diagnostics after an unsaved candidate reports unreachable", async () => {
    inspectEndpointMock.mockImplementationOnce(
      (input: EndpointInspectionInput): EndpointInspection => ({
        ...matchingInspection(input),
        observed: null,
        identityStatus: "unreachable",
        accessMode: "offline",
        features: endpointFeatures(false),
        diagnostic: {
          code: "endpoint_unreachable",
          message: "Candidate endpoint is unreachable.",
        },
      }),
    );
    const wrapper = mountView();
    const session = useSessionStore();
    const endpointStore = useEndpointStore();
    const activeInspection = matchingInspection({
      toriiUrl: session.connection.toriiUrl,
      chainId: session.connection.chainId,
      networkId: session.connection.networkId,
      networkPrefix: session.connection.networkPrefix,
    });
    endpointStore.adoptInspection(activeInspection);

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("http://localhost:8080/");
    await getButtonByText(wrapper, t("Check & Save")).trigger("click");
    await flushPromises();

    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
    expect(endpointStore.inspection).toEqual(activeInspection);
    expect(endpointStore.writeAllowed).toBe(true);
    expect(endpointStore.error).toBe("");
    expect(wrapper.get('[role="alert"]').text()).toBe(
      "Candidate endpoint is unreachable.",
    );
    expect(
      wrapper.get('[data-testid="endpoint-diagnostics"]').text(),
    ).toContain(t("Read and write"));
  });

  it("ignores an older candidate inspection after a newer candidate is saved", async () => {
    const resolvers = new Map<
      string,
      (inspection: EndpointInspection) => void
    >();
    inspectEndpointMock.mockImplementation(
      (input: EndpointInspectionInput) =>
        new Promise<EndpointInspection>((resolve) => {
          resolvers.set(input.toriiUrl, resolve);
        }),
    );
    const wrapper = mountView();
    const session = useSessionStore();
    const endpointStore = useEndpointStore();
    const endpointInput = wrapper.get(
      '[data-testid="settings-torii-url-input"]',
    );

    await endpointInput.setValue("https://candidate-a.example/");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    await endpointInput.setValue("https://candidate-b.example/");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    const resolveNewer = resolvers.get("https://candidate-b.example");
    if (!resolveNewer) throw new Error("newer candidate resolver missing");
    resolveNewer(
      matchingInspection({
        toriiUrl: "https://candidate-b.example",
        chainId: session.connection.chainId,
        networkId: session.connection.networkId,
        networkPrefix: session.connection.networkPrefix,
      }),
    );
    await flushPromises();

    expect(session.connection.toriiUrl).toBe("https://candidate-b.example");
    expect(endpointStore.inspection?.toriiUrl).toBe(
      "https://candidate-b.example",
    );

    const resolveOlder = resolvers.get("https://candidate-a.example");
    if (!resolveOlder) throw new Error("older candidate resolver missing");
    resolveOlder(
      matchingInspection({
        toriiUrl: "https://candidate-a.example",
        chainId: session.connection.chainId,
        networkId: session.connection.networkId,
        networkPrefix: session.connection.networkPrefix,
      }),
    );
    await flushPromises();

    expect(session.connection.toriiUrl).toBe("https://candidate-b.example");
    expect(endpointStore.inspection?.toriiUrl).toBe(
      "https://candidate-b.example",
    );
    expect(endpointStore.writeAllowed).toBe(true);
  });

  it("rejects invalid draft endpoints before checking", async () => {
    const wrapper = mountView();
    const session = useSessionStore();

    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("ftp://example.com");
    await getButtonByText(wrapper, t("Check & Save")).trigger("click");
    await flushPromises();

    expect(inspectEndpointMock).not.toHaveBeenCalled();
    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
    expect(wrapper.get('[role="alert"]').text()).toBe(
      t("Endpoint must start with http:// or https://."),
    );
    expect(document.activeElement).toBe(
      wrapper.get('[data-testid="settings-torii-url-input"]').element,
    );
  });

  it("discards an authenticated candidate check when the active wallet changes", async () => {
    let complete: ((inspection: EndpointInspection) => void) | undefined;
    inspectEndpointMock.mockImplementationOnce(
      () => new Promise<EndpointInspection>((resolve) => (complete = resolve)),
    );
    const wrapper = mountView();
    const session = useSessionStore();
    const originalEndpoint = session.connection.toriiUrl;
    const accountId =
      "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";
    session.$patch({
      accounts: [
        {
          accountId,
          publicKeyHex: "ab".repeat(32),
          domain: "wonderland",
          hasStoredSecret: true,
        },
      ],
      activeAccountId: accountId,
    });
    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("http://localhost:8080/");
    await wrapper.get("form").trigger("submit");
    expect(inspectEndpointMock).toHaveBeenCalledWith(
      expect.objectContaining({ accountId }),
    );
    session.$patch({ activeAccountId: "" });
    if (!complete) throw new Error("candidate resolver missing");
    complete(matchingInspection(inspectEndpointMock.mock.calls[0][0]));
    await flushPromises();
    expect(session.connection.toriiUrl).toBe(originalEndpoint);
    expect(useEndpointStore().inspection).toBeNull();
    expect(wrapper.text()).not.toContain(
      t("Endpoint identity verified and saved."),
    );
  });

  it("restores the default endpoint", async () => {
    const wrapper = mountView("http://localhost:8080");
    const session = useSessionStore();
    session.updateConnection({
      chainId: "loaded-chain",
      networkPrefix: 42,
    });

    await getButtonByText(wrapper, t("Reset to default")).trigger("click");
    await flushPromises();

    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
    expect(session.connection.networkId).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
    expect(session.connection.networkPrefix).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkPrefix,
    );
    expect(wrapper.text()).toContain(t("Default endpoint restored."));
  });

  it("keeps the server address, identifiers, and endpoint diagnostics in the closed Advanced section", async () => {
    const wrapper = mountView("http://localhost:8080");
    useEndpointStore().adoptInspection(
      matchingInspection({
        toriiUrl: "http://localhost:8080",
        chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
        networkId: DEFAULT_CHAIN_PRESET.connection.networkId,
        networkPrefix: DEFAULT_CHAIN_PRESET.connection.networkPrefix,
      }),
    );
    await flushPromises();

    const advanced = wrapper.get(".settings-advanced");
    const insideAdvanced = (selector: string) =>
      wrapper
        .findAll(selector)
        .every((node) => advanced.element.contains(node.element));

    expect(advanced.attributes("open")).toBeUndefined();
    expect(wrapper.findAll("input").length).toBeGreaterThan(0);
    expect(insideAdvanced("input")).toBe(true);
    expect(insideAdvanced("form")).toBe(true);
    expect(insideAdvanced('[data-testid="endpoint-diagnostics"]')).toBe(true);
    expect(insideAdvanced(".settings-feature-inventory")).toBe(true);
    expect(advanced.text()).toContain(t("Endpoint write features"));
    expect(
      advanced
        .findAll("button")
        .some((button) => button.text() === t("Save without checking")),
    ).toBe(true);
    expect(wrapper.findAll(".settings-primary")).toHaveLength(1);
    expect(wrapper.get(".settings-primary").text()).toBe(t("Check & Save"));
    expect(getButtonByText(wrapper, t("Reset to default")).classes()).toContain(
      "ghost",
    );
  });

  it("leads with the network status, then network, language, and appearance", async () => {
    const wrapper = mountView();
    const status = wrapper.get('[data-testid="settings-network-status"]');

    expect(status.text()).toBe(
      `${t("Network: {name}", { name: t("TAIRA Testnet") })} · ${t("Not checked")}`,
    );

    useEndpointStore().adoptInspection(
      matchingInspection({
        toriiUrl: TAIRA_CHAIN_PRESET.connection.toriiUrl,
        chainId: TAIRA_CHAIN_PRESET.connection.chainId,
        networkId: TAIRA_CHAIN_PRESET.connection.networkId,
        networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
      }),
    );
    await flushPromises();
    expect(status.text()).toBe(
      `${t("Network: {name}", { name: t("TAIRA Testnet") })} · ${t("Connected")}`,
    );

    const rows = wrapper.findAll(".settings-rows > .settings-row");
    expect(
      rows.slice(0, 3).map((row) => row.get(".settings-row-label").text()),
    ).toEqual([t("Network"), t("Language"), t("Appearance")]);
    expect(
      rows
        .slice(0, 3)
        .map((row) => row.get("select").attributes("data-testid")),
    ).toEqual(["network-profile-select", "locale-select", "appearance-select"]);
    const firstRow = rows[0]?.element;
    expect(firstRow).toBeTruthy();
    expect(
      status.element.compareDocumentPosition(firstRow as Element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("switches the active network profile from Settings", async () => {
    const wrapper = mountView();
    const session = useSessionStore();
    const networkSelect = wrapper.get<HTMLSelectElement>(
      '[data-testid="network-profile-select"]',
    );

    expect(
      networkSelect.findAll("option").map((option) => option.text()),
    ).toEqual([t("TAIRA Testnet"), t("MINAMOTO Mainnet")]);

    await networkSelect.setValue(MINAMOTO_CHAIN_PRESET.id);

    expect(session.connection).toEqual(MINAMOTO_CHAIN_PRESET.connection);
    expect(
      JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}").connection,
    ).toEqual(MINAMOTO_CHAIN_PRESET.connection);
    expect(
      wrapper.get('[data-testid="settings-network-status"]').text(),
    ).toContain(t("Network: {name}", { name: t("MINAMOTO Mainnet") }));
    expect(wrapper.text()).toContain(t("SORA Nexus mainnet profile."));
  });

  it("names a custom endpoint as a custom network choice", () => {
    const wrapper = mountView("http://localhost:8080");
    const networkSelect = wrapper.get<HTMLSelectElement>(
      '[data-testid="network-profile-select"]',
    );

    expect(networkSelect.findAll("option")[0]?.text()).toBe(
      t("Custom endpoint"),
    );
    expect((networkSelect.element as HTMLSelectElement).selectedIndex).toBe(0);
    expect(
      wrapper.get('[data-testid="settings-network-status"]').text(),
    ).toContain(t("Network: {name}", { name: t("Custom endpoint") }));
  });

  it("persists locale changes from Settings and updates document language direction", async () => {
    const wrapper = mountView();
    const localeStore = useLocaleStore();
    await localeStore.setLocale("en-US");
    await flushPromises();

    const localeSelect = wrapper.get('[data-testid="locale-select"]');
    const localeValues = Array.from(
      (localeSelect.element as HTMLSelectElement).options,
      (option) => option.value,
    );
    expect(localeValues).toContain("egy-Egyp");
    expect(localeValues).toContain("akk-Xsux");
    expect(localeSelect.attributes("aria-label")).toBe(t("Language"));

    await localeSelect.setValue("ar-SA");
    await vi.waitFor(() => expect(localeStore.current).toBe("ar-SA"));
    expect(localStorage.getItem("iroha-demo:locale")).toBe("ar-SA");
    expect(document.documentElement.getAttribute("lang")).toBe("ar-SA");
    expect(document.documentElement.getAttribute("dir")).toBe("rtl");

    await localeSelect.setValue("de-DE");
    await vi.waitFor(() => expect(localeStore.current).toBe("de-DE"));
    expect(localStorage.getItem("iroha-demo:locale")).toBe("de-DE");
    expect(document.documentElement.getAttribute("dir")).toBe("ltr");

    for (const locale of ["egy-Egyp", "akk-Xsux"] as const) {
      await localeSelect.setValue(locale);
      await vi.waitFor(() => expect(localeStore.current).toBe(locale));
      expect(localStorage.getItem("iroha-demo:locale")).toBe(locale);
      expect(document.documentElement.getAttribute("lang")).toBe(locale);
      expect(localeSelect.attributes("aria-label")).toBe(
        locale === "egy-Egyp"
          ? "Language — Ancient Egyptian"
          : "Language — Old Akkadian",
      );
    }
    await localeStore.setLocale("en-US");
  });

  it("offers System, Light and Dark and uses the native preference bridge", async () => {
    const previousBridge = window.iroha;
    window.iroha = {
      ...previousBridge,
      setAppearance: vi.fn(async (preference) => ({
        preference,
        effective:
          preference === "dark" ? ("dark" as const) : ("light" as const),
      })),
    };
    try {
      const wrapper = mountView();
      const select = wrapper.get('[data-testid="appearance-select"]');
      expect(
        select.findAll("option").map((option) => option.attributes("value")),
      ).toEqual(["system", "light", "dark"]);

      await select.setValue("dark");
      await flushPromises();
      expect(window.iroha.setAppearance).toHaveBeenCalledWith("dark");
      expect(useThemeStore().current).toBe("dark");

      await select.setValue("system");
      await flushPromises();
      expect(useThemeStore().preference).toBe("system");
    } finally {
      window.iroha = previousBridge;
    }
  });

  it("links to the Network page only for a saved wallet", () => {
    const withoutWallet = mountView();
    expect(
      withoutWallet
        .find('[data-testid="settings-network-details-link"]')
        .exists(),
    ).toBe(false);
    withoutWallet.unmount();
    activeWrapper = null;

    const withWallet = mountView(undefined, { withAccount: true });
    const link = withWallet.get(
      '[data-testid="settings-network-details-link"]',
    );
    expect(link.attributes("to")).toBe("/network");
    expect(link.text()).toContain(t("Network details"));
    expect(link.text()).toContain(
      t("Explorer, governance, bridge, and offline status"),
    );
  });
});
