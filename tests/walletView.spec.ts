import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { AccountAddress } from "@iroha/iroha-js/browser";
import { createPinia, setActivePinia } from "pinia";
import WalletView from "@/views/WalletView.vue";
import { useSessionStore } from "@/stores/session";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
const XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const read = vi.fn();
vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  fetchAccountAssets: (input: unknown) => read(input),
}));
const publicKeyHex =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const accountId = AccountAddress.fromAccount({
  publicKey: Uint8Array.from(publicKeyHex.match(/.{2}/g)!, (part) =>
    parseInt(part, 16),
  ),
  algorithm: "ed25519",
}).toI105(TAIRA_CHAIN_PRESET.connection.networkPrefix);
const other = "norito:00";
const holding = (quantity: string) => ({
  asset: XOR_ASSET_DEFINITION_ID,
  account_id: accountId,
  scope: "global",
  quantity,
});
const setup = () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.$patch({
    connection: { ...TAIRA_CHAIN_PRESET.connection },
    accounts: [
      {
        accountId,
        publicKeyHex,
        signingAlgorithm: "ed25519",
        displayName: "Alice",
        domain: "default",
        hasStoredSecret: true,
      },
    ],
    activeAccountId: accountId,
  });
  const wrapper = mount(WalletView, {
    global: {
      plugins: [pinia],
      stubs: {
        WalletActivity: true,
        RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' },
      },
    },
  });
  return { wrapper, session };
};
beforeEach(() => {
  localStorage.clear();
  read.mockReset();
  read.mockResolvedValue({ items: [holding("42")], nextCursor: null });
});
describe("wallet holdings", () => {
  it("uses funded canonical XOR for default Taira and links Send to the same definition", async () => {
    const { wrapper } = setup();
    await flushPromises();
    expect(wrapper.text()).toContain("42");
    expect(wrapper.text()).toContain("XOR");
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        networkId: TAIRA_CHAIN_PRESET.connection.networkId,
        accountId,
        limit: 50,
      }),
    );
    expect(
      wrapper
        .findAll("a")
        .some((link) =>
          link
            .attributes("href")
            ?.includes(encodeURIComponent(XOR_ASSET_DEFINITION_ID)),
        ),
    ).toBe(true);
    wrapper.unmount();
  });
  it("keeps scoped balances separate and limits Send to the global balance", async () => {
    read.mockResolvedValue({
      items: [holding("4"), { ...holding("8"), scope: "dataspace:7" }],
      nextCursor: null,
    });
    const { wrapper } = setup();
    await flushPromises();
    const rows = wrapper.findAll(".wallet-asset-list li");
    expect(rows).toHaveLength(2);
    expect(rows[1].text()).toContain("dataspace:7");
    expect(rows[0].find('[aria-disabled="true"]').exists()).toBe(false);
    expect(rows[1].find('[aria-disabled="true"]').exists()).toBe(true);
    wrapper.unmount();
  });
  it("preserves every display digit for large and fractional balances", async () => {
    read.mockResolvedValue({
      items: [holding("9007199254740993.000000000000000001")],
      nextCursor: null,
    });
    const { wrapper } = setup();
    await flushPromises();
    expect(wrapper.text()).toContain(
      "9,007,199,254,740,993.000000000000000001",
    );
    wrapper.unmount();
  });
  it("distinguishes missing holdings, zero, loading and failures", async () => {
    read.mockResolvedValueOnce({ items: [], nextCursor: null });
    let view = setup();
    await flushPromises();
    expect(view.wrapper.text()).toContain("No holding");
    view.wrapper.unmount();
    read.mockResolvedValueOnce({ items: [holding("0")], nextCursor: null });
    view = setup();
    await flushPromises();
    expect(view.wrapper.text()).not.toContain("No holding");
    expect(view.wrapper.find('[aria-disabled="true"]').exists()).toBe(true);
    view.wrapper.unmount();
    read.mockReturnValueOnce(new Promise(() => {}));
    view = setup();
    expect(view.wrapper.text()).toContain("Loading");
    view.wrapper.unmount();
    read.mockRejectedValueOnce(new Error("read failed"));
    view = setup();
    await flushPromises();
    expect(view.wrapper.text()).toContain("Unavailable");
    expect(view.wrapper.text()).toContain("read failed");
    view.wrapper.unmount();
  });
  it("discards an old network response", async () => {
    let resolve!: (value: unknown) => void;
    read.mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const { wrapper, session } = setup();
    session.updateConnection({ toriiUrl: "https://new.example" });
    await flushPromises();
    resolve({ items: [holding("999")], nextCursor: null });
    await flushPromises();
    expect(wrapper.text()).toContain("42");
    expect(wrapper.text()).not.toContain("999");
    wrapper.unmount();
  });
  it("keeps malformed asset definitions unlabelled as XOR", async () => {
    read.mockResolvedValue({
      items: [
        { asset: other, account_id: accountId, scope: "global", quantity: "5" },
      ],
      nextCursor: null,
    });
    const { wrapper } = setup();
    await flushPromises();
    expect(wrapper.text()).not.toContain("5 XOR");
    wrapper.unmount();
  });
});
