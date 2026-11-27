import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { AccountAddress } from "@iroha/iroha-js/browser";
import { createPinia, setActivePinia } from "pinia";
import ReceiveView from "@/views/ReceiveView.vue";
import { useSessionStore } from "@/stores/session";

const getExplorerAccountQrMock = vi.fn();
const NETWORK_ID =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
const NETWORK_PREFIX = 369;
const ALICE_PUBLIC_KEY =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const BOB_PUBLIC_KEY =
  "8139770EA87D175F56A35466C34C7ECCCB8D8A91B4EE37A25DF60F5B8FC9B394";

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  getExplorerAccountQr: (input: unknown) => getExplorerAccountQrMock(input),
}));

const accountFromPublicKey = (publicKeyHex: string, displayName: string) => {
  const accountId = AccountAddress.fromAccount({
    publicKey: Uint8Array.from(publicKeyHex.match(/.{2}/gu) ?? [], (part) =>
      Number.parseInt(part, 16),
    ),
    algorithm: "ed25519",
  }).toI105(NETWORK_PREFIX);
  return {
    displayName,
    domain: "default",
    accountId,
    publicKeyHex,
    signingAlgorithm: "ed25519",
    hasStoredSecret: true,
    localOnly: false,
  };
};

const alice = accountFromPublicKey(ALICE_PUBLIC_KEY, "Alice");
const bob = accountFromPublicKey(BOB_PUBLIC_KEY, "Bob");
const qrResponse = (literal: string, svg: string) => ({
  canonicalId: literal,
  literal,
  networkPrefix: NETWORK_PREFIX,
  errorCorrection: "M",
  modules: 192,
  qrVersion: 1,
  svg,
});

const decodeSvgDataUrl = (value: string) => {
  const comma = value.indexOf(",");
  if (comma < 0) throw new Error("Expected an SVG data URL");
  const header = value.slice(0, comma);
  const payload = value.slice(comma + 1);
  if (/;base64$/u.test(header)) {
    const bytes = Uint8Array.from(atob(payload), (character) =>
      character.charCodeAt(0),
    );
    return new TextDecoder().decode(bytes);
  }
  return decodeURIComponent(payload);
};

const readBlobText = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(String(reader.result)));
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsText(blob);
  });

describe("ReceiveView", () => {
  let wrapper: VueWrapper | null = null;

  beforeEach(() => {
    localStorage.clear();
    window.iroha = {
      ...window.iroha,
      saveAccountQr: vi.fn(async () => ({ status: "saved" as const })),
    };
    getExplorerAccountQrMock.mockReset();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: undefined,
    });
  });

  const mountView = () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        toriiUrl: "https://torii.example",
        chainId: "chain-id",
        networkId: NETWORK_ID,
        assetDefinitionId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        networkPrefix: NETWORK_PREFIX,
      },
      accounts: [alice],
      activeAccountId: alice.accountId,
    });
    wrapper = mount(ReceiveView, { global: { plugins: [pinia] } });
    return { wrapper, session };
  };

  const shareButton = (view: VueWrapper) => {
    const button = view
      .findAll("button")
      .find((candidate) => candidate.text() === "Share QR");
    if (!button) throw new Error("Share QR button missing");
    return button;
  };

  it("requests and renders the exact Torii-provided account QR SVG", async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg"><text>Torii · 正</text></svg>';
    getExplorerAccountQrMock.mockResolvedValue(
      qrResponse(alice.accountId, svg),
    );

    const { wrapper: view } = mountView();
    await flushPromises();

    expect(getExplorerAccountQrMock).toHaveBeenCalledWith({
      toriiUrl: "https://torii.example",
      accountId: alice.accountId,
    });
    const image = view.get<HTMLImageElement>(
      '[data-testid="receive-qr-image"]',
    );
    expect(image.attributes("src")).toMatch(/^data:image\/svg\+xml/u);
    expect(decodeSvgDataUrl(image.attributes("src") ?? "")).toBe(svg);
    expect(view.find(".qr-panel svg").exists()).toBe(false);
    expect(view.text()).toContain(alice.accountId);
    expect(view.html()).not.toContain("<script");
  });

  it("shares the byte-equivalent Torii SVG file when file sharing is supported", async () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1v1z"/></svg>';
    const shareMock = vi.fn();
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: vi.fn(() => true),
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: shareMock,
    });
    getExplorerAccountQrMock.mockResolvedValue(
      qrResponse(alice.accountId, svg),
    );

    const { wrapper: view } = mountView();
    await flushPromises();
    await shareButton(view).trigger("click");
    await flushPromises();

    const shared = shareMock.mock.calls[0]?.[0] as ShareData | undefined;
    const file = shared?.files?.[0];
    expect(file).toBeInstanceOf(File);
    expect(file?.name).toBe("sora-wallet-address.svg");
    expect(file?.type).toBe("image/svg+xml");
    expect(await readBlobText(file as File)).toBe(svg);
    expect(view.text()).toContain("QR shared.");
  });

  it("offers Save QR and hides unsupported file sharing", async () => {
    getExplorerAccountQrMock.mockResolvedValue(
      qrResponse(alice.accountId, '<svg xmlns="http://www.w3.org/2000/svg"/>'),
    );
    const { wrapper: view } = mountView();
    await flushPromises();
    expect(
      view.findAll("button").some((button) => button.text() === "Share QR"),
    ).toBe(false);
    await view
      .findAll("button")
      .find((button) => button.text() === "Save QR")!
      .trigger("click");
    await flushPromises();
    expect(window.iroha.saveAccountQr).toHaveBeenCalledWith({
      svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    });
    expect(view.text()).toContain("QR saved.");
  });
  it("treats saving cancellation neutrally and copies only on Copy address", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    vi.mocked(window.iroha.saveAccountQr).mockResolvedValue({
      status: "cancelled",
    });
    getExplorerAccountQrMock.mockResolvedValue(
      qrResponse(alice.accountId, '<svg xmlns="http://www.w3.org/2000/svg"/>'),
    );
    const { wrapper: view } = mountView();
    await flushPromises();
    await view
      .findAll("button")
      .find((button) => button.text() === "Save QR")!
      .trigger("click");
    await flushPromises();
    expect(view.text()).not.toContain("QR saved.");
    expect(writeText).not.toHaveBeenCalled();
    await view
      .findAll("button")
      .find((button) => button.text() === "Copy address")!
      .trigger("click");
    expect(writeText).toHaveBeenCalledWith(alice.accountId);
  });

  it("surfaces Torii QR errors without rendering an image", async () => {
    getExplorerAccountQrMock.mockRejectedValue(
      new Error("Torii QR unavailable"),
    );

    const { wrapper: view } = mountView();
    await flushPromises();

    expect(view.find('[data-testid="receive-qr-image"]').exists()).toBe(false);
    expect(view.text()).toContain("Torii QR unavailable");
  });

  it("ignores a stale QR response after the active account changes", async () => {
    let resolveAlice!: (value: ReturnType<typeof qrResponse>) => void;
    getExplorerAccountQrMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAlice = resolve;
      }),
    );
    const bobSvg =
      '<svg xmlns="http://www.w3.org/2000/svg"><text>Bob</text></svg>';
    getExplorerAccountQrMock.mockResolvedValueOnce(
      qrResponse(bob.accountId, bobSvg),
    );

    const { wrapper: view, session } = mountView();
    await flushPromises();
    session.$patch({
      accounts: [alice, bob],
      activeAccountId: bob.accountId,
    });
    await flushPromises();

    expect(view.text()).toContain(bob.accountId);
    expect(
      decodeSvgDataUrl(
        view.get('[data-testid="receive-qr-image"]').attributes("src") ?? "",
      ),
    ).toBe(bobSvg);

    resolveAlice(
      qrResponse(
        alice.accountId,
        '<svg xmlns="http://www.w3.org/2000/svg"><text>Alice stale</text></svg>',
      ),
    );
    await flushPromises();

    expect(view.text()).toContain(bob.accountId);
    expect(view.text()).not.toContain(alice.accountId);
    expect(
      decodeSvgDataUrl(
        view.get('[data-testid="receive-qr-image"]').attributes("src") ?? "",
      ),
    ).toBe(bobSvg);
  });
});
