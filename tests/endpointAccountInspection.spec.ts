import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import SettingsView from "@/views/SettingsView.vue";
import { DEFAULT_CHAIN_PRESET } from "@/constants/chains";
import { translate } from "@/i18n/messages";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import type {
  EndpointFeature,
  EndpointFeatureMap,
  EndpointInspection,
  EndpointNetworkContext,
} from "@/types/endpointInspection";
import { requireFirstReleaseIpcInput } from "../electron/firstReleaseIpcInput";
import { unpinnedNetworkIdentity } from "./helpers/networkIdentityFixture";

const inspectEndpointMock = vi.fn();

vi.mock("@/services/iroha", () => ({
  inspectEndpoint: (input: EndpointNetworkContext) =>
    inspectEndpointMock(input),
}));

const t = (key: string) => translate("en-US", key);
const ACCOUNT = "testuSelectedAccount";
const OTHER_ACCOUNT = "testuOtherAccount";

const FEATURES: EndpointFeature[] = [
  "accountRegistration",
  "accountOnboarding",
  "assetTransfers",
  "faucetClaim",
  "kaigiMeetings",
  "governanceWrites",
  "stakingWrites",
  "subscriptionWrites",
  "soraCloudHfSharedLease",
  "vpnSessions",
  "irohaConnectSessions",
];
const features = Object.fromEntries(
  FEATURES.map((feature) => [
    feature,
    {
      supported: true,
      source: "openapi",
      requiredOperations: [],
      missingOperations: [],
    },
  ]),
) as unknown as EndpointFeatureMap;

const inspectionFor = (input: EndpointNetworkContext): EndpointInspection => ({
  schema: "iroha.wallet.endpoint-inspection.v1",
  toriiUrl: input.toriiUrl,
  expected: { chainId: input.chainId, networkPrefix: input.networkPrefix },
  observed: { chainId: input.chainId, networkPrefix: input.networkPrefix },
  identityStatus: "matched",
  accessMode: "read-write",
  checkedAtMs: 1,
  evidence: [],
  networkIdentity: unpinnedNetworkIdentity(),
  features,
  diagnostic: {
    code: "endpoint_identity_matched",
    message: "Endpoint identity matches the configured network.",
  },
});

const preload = readFileSync(
  resolve(process.cwd(), "electron/preload.ts"),
  "utf8",
);

describe("selected account in endpoint inspection", () => {
  let activeWrapper: ReturnType<typeof mount> | null = null;

  beforeEach(() => {
    localStorage.clear();
    inspectEndpointMock.mockReset();
    inspectEndpointMock.mockImplementation(inspectionFor);
  });

  afterEach(() => {
    activeWrapper?.unmount();
    activeWrapper = null;
    document.body.innerHTML = "";
  });

  const mountSettings = (activeAccountId: string | null) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    useSessionStore().$patch({
      connection: { ...DEFAULT_CHAIN_PRESET.connection },
      activeAccountId,
    });
    activeWrapper = mount(SettingsView, {
      attachTo: document.body,
      global: { plugins: [pinia] },
    });
    return activeWrapper;
  };

  const checkAndSave = async (wrapper: ReturnType<typeof mount>) => {
    await wrapper
      .get('[data-testid="settings-torii-url-input"]')
      .setValue("http://localhost:8080/");
    const button = wrapper
      .findAll("button")
      .find((node) => node.text() === t("Check & Save"));
    if (!button) throw new Error("Check & Save button not found.");
    await button.trigger("click");
  };

  it("lets the selected account sign the governance cross-check", async () => {
    const wrapper = mountSettings(ACCOUNT);
    await checkAndSave(wrapper);
    await flushPromises();
    expect(inspectEndpointMock).toHaveBeenCalledWith({
      toriiUrl: "http://localhost:8080",
      chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
      networkPrefix: DEFAULT_CHAIN_PRESET.connection.networkPrefix,
      accountId: ACCOUNT,
    });
  });

  it("sends no account without a selected one", async () => {
    const wrapper = mountSettings(null);
    await checkAndSave(wrapper);
    await flushPromises();
    expect(inspectEndpointMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "accountId",
    );
  });

  it("discards a candidate inspection made for the previously selected account", async () => {
    let finish: (value: EndpointInspection) => void = () => undefined;
    inspectEndpointMock.mockImplementationOnce(
      () =>
        new Promise<EndpointInspection>((resolveInspection) => {
          finish = resolveInspection;
        }),
    );
    const wrapper = mountSettings(ACCOUNT);
    const session = useSessionStore();
    const endpointStore = useEndpointStore();
    await checkAndSave(wrapper);
    session.$patch({ activeAccountId: OTHER_ACCOUNT });
    finish(
      inspectionFor({
        toriiUrl: "http://localhost:8080",
        chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
        networkPrefix: DEFAULT_CHAIN_PRESET.connection.networkPrefix,
      }),
    );
    await flushPromises();
    expect(endpointStore.inspection).toBeNull();
    expect(session.connection.toriiUrl).toBe(
      DEFAULT_CHAIN_PRESET.connection.toriiUrl,
    );
  });

  it("accepts the optional account at the exact preload IPC boundary", () => {
    const context = {
      toriiUrl: "https://taira.sora.org",
      chainId: DEFAULT_CHAIN_PRESET.connection.chainId,
      networkPrefix: 369,
    };
    expect(
      requireFirstReleaseIpcInput(
        { ...context, accountId: ACCOUNT },
        "endpointInspection",
      ),
    ).toEqual({ ...context, accountId: ACCOUNT });
    expect(requireFirstReleaseIpcInput(context, "endpointInspection")).toEqual(
      context,
    );
    expect(() =>
      requireFirstReleaseIpcInput(
        { ...context, privateKeyHex: "00" } as typeof context,
        "endpointInspection",
      ),
    ).toThrow("unsupported shape");
  });
});

describe("preload governance cross-check boundary", () => {
  const between = (startMarker: string, endMarker: string) => {
    const start = preload.indexOf(startMarker);
    const end = preload.indexOf(endMarker, start + startMarker.length);
    expect(start, startMarker).toBeGreaterThanOrEqual(0);
    expect(end, endMarker).toBeGreaterThan(start);
    return preload.slice(start, end);
  };

  it("signs with the vault key inside preload and hands out only headers", () => {
    const signer = between(
      "const vaultGovernanceCrossCheckSigner",
      "const assertWriteConnectionMatchesEndpoint",
    );
    expect(signer).toContain("resolveOptionalSigningMaterial({");
    expect(signer).toContain("withPrivateKeyBufferAsync(");
    // Bound to the NetworkId the inspector verified, never a renderer value.
    expect(signer).toContain("networkId: NetworkId.parse(networkId)");
    expect(signer).toContain("path: GOVERNANCE_CAPABILITIES_PATH");
    expect(signer).toContain(
      'return { method: "GET", headers: request.headers, redirect: "error" };',
    );
  });

  it("enables the cross-check for an inspection only with a selected account", () => {
    const bridge = between(
      "async inspectEndpoint(config)",
      "async confirmEndpointNetworkIdentity(input)",
    );
    expect(bridge).toContain(
      'requireFirstReleaseIpcInput(config, "endpointInspection")',
    );
    expect(bridge).toContain("...(accountId ? { accountId } : {})");
    const inspect = between(
      "const inspectEndpointIdentity = ",
      "/** Pinned, two-source-verified transaction NetworkId",
    );
    expect(inspect).toMatch(
      /input\.accountId\s*\?\s*\{\s*governanceRequestBuilder: vaultGovernanceCrossCheckSigner\(/u,
    );
  });

  it("cross-checks every account write except the vault-restricted governance drafts", () => {
    const calls = [
      ...preload.matchAll(
        /assertWriteConnectionMatchesEndpoint\(\{([\s\S]*?)\n\s*\}\);/gu,
      ),
    ].map((match) => match[1] ?? "");
    expect(calls.length).toBeGreaterThanOrEqual(15);
    for (const call of calls) {
      const feature = /feature: "([A-Za-z]+)"/u.exec(call)?.[1];
      expect(feature, call).toBeDefined();
      if (feature === "governanceWrites") {
        expect(call, call).not.toMatch(/accountId/u);
      } else {
        expect(call, call).toMatch(/\n\s*accountId(?::|,)/u);
      }
    }
  });
});
