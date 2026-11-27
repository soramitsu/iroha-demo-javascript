import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import HeaderIrohaConnectButton from "@/components/HeaderIrohaConnectButton.vue";
import { useSessionStore } from "@/stores/session";
import {
  TAIRA_CHAIN_ID,
  TAIRA_CHAIN_PRESET,
  TAIRA_NETWORK_ID,
} from "@/constants/chains";

const inspectEndpoint = vi.fn();
const SID = Buffer.from(new Uint8Array(32).fill(0xce)).toString("base64url");
const APP_PK = Buffer.from(new Uint8Array(32).fill(0xab)).toString("base64url");
const NONCE = Buffer.from(new Uint8Array(16).fill(0x17)).toString("base64url");
const TOKEN = Buffer.from(new Uint8Array(32).fill(0x31)).toString("base64url");
const RELAY = Buffer.from(new Uint8Array(32).fill(0x42)).toString("base64url");
const QR = `iroha://connect?${new URLSearchParams({
  sid: SID,
  network_id: TAIRA_NETWORK_ID,
  app_pk: APP_PK,
  nonce: NONCE,
  node: TAIRA_CHAIN_PRESET.connection.toriiUrl,
  v: "1",
  role: "wallet",
  token: TOKEN,
  relay: RELAY,
}).toString()}`;

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  approveIrohaConnectRequest: vi.fn(),
  approveIrohaConnectSession: vi.fn(),
  closeIrohaConnectSession: vi.fn(),
  inspectEndpoint: (input: unknown) => inspectEndpoint(input),
  prepareIrohaConnectSession: vi.fn(),
  processIrohaConnectFrame: vi.fn(),
  rejectIrohaConnectRequest: vi.fn(),
  resetIrohaConnectBoundary: vi.fn(),
  setIrohaConnectContext: vi.fn(),
}));

vi.mock("@/composables/useQrScanner", async () => {
  const { ref } = await vi.importActual<typeof import("vue")>("vue");
  return {
    useQrScanner: (onDecode: (payload: string) => void) => ({
      scanning: ref(false),
      screenScanning: ref(false),
      message: ref(""),
      videoRef: ref(null),
      fileInputRef: ref(null),
      start: vi.fn(),
      stop: vi.fn(),
      openFilePicker: vi.fn(),
      decodeScreen: vi.fn(async () => onDecode(QR)),
      decodeFile: vi.fn(),
    }),
  };
});

const inspection = (accessMode: "read-write" | "read-only") => ({
  schema: "iroha.wallet.endpoint-inspection.v1",
  toriiUrl: TAIRA_CHAIN_PRESET.connection.toriiUrl,
  expected: {
    chainId: TAIRA_CHAIN_ID,
    networkId: TAIRA_NETWORK_ID,
    networkPrefix: 369,
  },
  observed:
    accessMode === "read-write"
      ? {
          chainId: TAIRA_CHAIN_ID,
          networkId: TAIRA_NETWORK_ID,
          networkPrefix: 369,
        }
      : null,
  identityStatus: accessMode === "read-write" ? "matched" : "unverified",
  accessMode,
  checkedAtMs: 1,
  evidence: [],
  features: {
    irohaConnectSessions: {
      supported: true,
      source: "openapi",
      requiredOperations: [],
      missingOperations: [],
    },
  },
  diagnostic: {
    code:
      accessMode === "read-write"
        ? "endpoint_identity_matched"
        : "endpoint_identity_unverified",
    message:
      accessMode === "read-write"
        ? "Endpoint identity matched."
        : "Endpoint identity is unverified.",
  },
});

const mountWithWallet = () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.$patch({
    connection: TAIRA_CHAIN_PRESET.connection,
    accounts: [
      {
        displayName: "Alice",
        domain: "default",
        accountId: "testu1connected",
        publicKeyHex: "11".repeat(32),
        hasStoredSecret: true,
        localOnly: false,
      },
    ],
    activeAccountId: "testu1connected",
  });
  return mount(HeaderIrohaConnectButton, {
    attachTo: document.body,
    global: { plugins: [pinia] },
  });
};

const findBodyButton = (label: string): HTMLButtonElement => {
  const button = Array.from(document.body.querySelectorAll("button")).find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error(`Missing dialog button ${label}`);
  }
  return button;
};

describe("HeaderIrohaConnectButton current pairing preview", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    vi.clearAllMocks();
    inspectEndpoint.mockResolvedValue(inspection("read-write"));
  });

  it("reviews the exact NetworkId-bound wallet QR before opening a relay", async () => {
    const wrapper = mountWithWallet();
    await wrapper
      .get('[data-testid="header-connect-scan-screen"]')
      .trigger("click");
    await flushPromises();

    expect(document.body.textContent).toContain("Approve connection?");
    expect(document.body.textContent).toContain(TAIRA_NETWORK_ID);
    expect(document.body.textContent).toContain("testu1connected");
    findBodyButton("Approve connection").click();
    await flushPromises();

    expect(inspectEndpoint).toHaveBeenCalledWith({
      toriiUrl: TAIRA_CHAIN_PRESET.connection.toriiUrl,
      accountId: "testu1connected",
      chainId: TAIRA_CHAIN_ID,
      networkId: TAIRA_NETWORK_ID,
      networkPrefix: 369,
    });
  });

  it("fails closed when endpoint identity is read-only", async () => {
    inspectEndpoint.mockResolvedValueOnce(inspection("read-only"));
    const wrapper = mountWithWallet();
    await wrapper
      .get('[data-testid="header-connect-scan-screen"]')
      .trigger("click");
    await flushPromises();

    findBodyButton("Approve connection").click();
    await flushPromises();

    expect(inspectEndpoint).toHaveBeenCalledOnce();
    expect(document.body.textContent).toContain(
      "Endpoint identity is unverified",
    );
  });
});
