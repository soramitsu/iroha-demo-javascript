import { accountAddressBridge } from "./helpers/accountAddressBridge";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import WalletActivity from "@/components/WalletActivity.vue";
import { useSessionStore } from "@/stores/session";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
const accountId =
  "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";
const hash = "ab".repeat(32);
const row = {
  block_height: 10,
  block_index: 0,
  movement_index: 0,
  id: "transfer-1",
  source: "transaction",
  type: "transfer",
  status: "Committed",
  direction: "outgoing",
  account_id: accountId,
  counterparty_account_id: accountId,
  tx_hash: hash,
  asset_definition_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  amount: "1.2500",
  timestamp_ms: 1788600000000,
};
const page = (hasMore = false) => ({
  items: [row],
  nextCursor: hasMore ? "next-page" : null,
});
const setup = (compact = false) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.$patch({
    connection: { ...TAIRA_CHAIN_PRESET.connection },
    accounts: [
      {
        accountId,
        publicKeyHex: "22".repeat(32),
        signingAlgorithm: "ed25519",
        displayName: "Alice",
        domain: "default",
        hasStoredSecret: true,
      },
    ],
    activeAccountId: accountId,
  });
  const wrapper = mount(WalletActivity, {
    props: { compact },
    global: {
      plugins: [pinia],
      stubs: {
        AppDialog: {
          props: ["open"],
          template: '<div v-if="open"><slot /></div>',
        },
        RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' },
      },
    },
  });
  return { wrapper, session };
};
beforeEach(() => {
  localStorage.clear();
  window.iroha = {
    ...window.iroha,
    ...accountAddressBridge,
    fetchAccountActivity: vi.fn(async () => page()),
    getAccountTransactionDetail: vi.fn(async () => ({
      hash,
      authority: accountId,
      createdAt: "2026-09-05T12:00:00Z",
      blockHeight: 10,
      blockHash: null,
      status: "Committed",
      rejectionReason: null,
      fee: null,
    })),
    copyTextToClipboard: vi.fn(async () => {}),
  };
});
describe("wallet activity", () => {
  it("shows five recent entries and paginates full history in batches of 25", async () => {
    let view = setup(true);
    await flushPromises();
    expect(window.iroha.fetchAccountActivity).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 5 }),
    );
    expect(view.wrapper.text()).toContain("View all activity");
    view.wrapper.unmount();
    vi.mocked(window.iroha.fetchAccountActivity).mockResolvedValueOnce(
      page(true),
    );
    view = setup();
    await flushPromises();
    await view.wrapper
      .findAll("button")
      .find((button) => button.text() === "Next")!
      .trigger("click");
    await flushPromises();
    expect(window.iroha.fetchAccountActivity).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: 25, cursor: "next-page" }),
    );
    expect(
      view.wrapper
        .findAll("button")
        .find((button) => button.text() === "Next")!
        .attributes("disabled"),
    ).toBeDefined();
    view.wrapper.unmount();
  });
  it("follows an empty continuation page, returns with prior cursors, and resets after a network switch", async () => {
    vi.mocked(window.iroha.fetchAccountActivity)
      .mockResolvedValueOnce({ items: [], nextCursor: "second" })
      .mockResolvedValueOnce({ items: [row], nextCursor: "third" })
      .mockResolvedValueOnce({ items: [row], nextCursor: null })
      .mockResolvedValueOnce({ items: [row], nextCursor: "third" });
    const { wrapper, session } = setup();
    const click = async (label: string) => {
      await wrapper
        .findAll("button")
        .find((button) => button.text() === label)!
        .trigger("click");
      await flushPromises();
    };
    await flushPromises();
    await click("Next");
    await click("Next");
    await click("Previous");
    const requests = vi
      .mocked(window.iroha.fetchAccountActivity)
      .mock.calls.map(([request]) => request);
    expect(requests.map((request) => request.cursor)).toEqual([
      undefined,
      "second",
      "third",
      "second",
    ]);
    expect(wrapper.text()).toContain("Page 2");
    session.updateConnection({ toriiUrl: "https://changed.example" });
    await flushPromises();
    expect(
      vi.mocked(window.iroha.fetchAccountActivity).mock.lastCall?.[0],
    ).not.toHaveProperty("cursor");
    expect(wrapper.text()).toContain("Page 1");
    wrapper.unmount();
  });
  it("shows the network fee only on the row that carries its receipt", async () => {
    const detailText = async () => {
      const { wrapper } = setup();
      await flushPromises();
      await wrapper.get(".activity-row").trigger("click");
      await flushPromises();
      const text = wrapper.text();
      wrapper.unmount();
      return text;
    };
    expect(await detailText()).not.toContain("0.0375");

    vi.mocked(window.iroha.fetchAccountActivity).mockResolvedValue({
      items: [
        {
          ...row,
          nexus_fee_receipt: {
            version: 2,
            source_id: "AB".repeat(32),
            block_height: 10,
            debit_source: { kind: "account", value: accountId },
            fee_asset_id: row.asset_definition_id,
            fee_amount: "0.0375",
          },
        },
      ],
      nextCursor: null,
    });
    expect(await detailText()).toMatch(/Fee\s*0\.0375 XOR/u);
  });
  it("shows full evidence and explicit unavailable fields, with copy controls", async () => {
    const { wrapper } = setup();
    await flushPromises();
    await wrapper.get(".activity-row").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("1.2500 XOR");
    expect(wrapper.text()).toContain(hash);
    expect(wrapper.text()).toContain("Unavailable");
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "Copy transaction ID")!
      .trigger("click");
    expect(window.iroha.copyTextToClipboard).toHaveBeenCalledWith({
      text: hash,
    });
    wrapper.unmount();
  });
  it("keeps authenticated list evidence when detail loading fails and resets pagination on network changes", async () => {
    vi.mocked(window.iroha.getAccountTransactionDetail).mockRejectedValueOnce(
      new Error("detail failed"),
    );
    const { wrapper, session } = setup();
    await flushPromises();
    await wrapper.get(".activity-row").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("detail failed");
    expect(wrapper.text()).toContain(hash);
    session.updateConnection({ toriiUrl: "https://changed.example" });
    await flushPromises();
    expect(wrapper.text()).not.toContain("detail failed");
    expect(window.iroha.fetchAccountActivity).toHaveBeenLastCalledWith(
      expect.objectContaining({
        toriiUrl: "https://changed.example",
      }),
    );
    wrapper.unmount();
  });
});
