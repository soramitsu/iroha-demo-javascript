import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SccpView from "@/views/SccpView.vue";
import { useSessionStore } from "@/stores/session";
import type { SccpSnapshot } from "@/types/sccp";
import { sccpSnapshot, SCCP_NETWORK_ID } from "./helpers/sccpSnapshot";

const readMock = vi.fn();
vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  getSccpSnapshot: (input: unknown) => readMock(input),
}));

const setup = (networkId = SCCP_NETWORK_ID) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.connection.toriiUrl = "https://torii.example";
  session.connection.networkId = networkId;
  const wrapper = mount(SccpView, { global: { plugins: [pinia] } });
  return { wrapper, session };
};

describe("SCCP public metadata", () => {
  beforeEach(() => {
    readMock.mockReset();
    readMock.mockResolvedValue(sccpSnapshot());
  });

  it("reads bounded typed metadata without a selected wallet and shows exact heights", async () => {
    const { wrapper } = setup();
    await flushPromises();
    expect(readMock).toHaveBeenCalledWith({
      toriiUrl: "https://torii.example",
      networkId: SCCP_NETWORK_ID,
      direction: "outbound",
      limit: 20,
    });
    expect(wrapper.get('[data-testid="sccp-status"]').text()).toBe("Read only");
    expect(wrapper.findAll('[data-testid="sccp-route"]')).toHaveLength(1);
    expect(wrapper.findAll('[data-testid="sccp-message"]')).toHaveLength(1);
    expect(wrapper.get('[data-testid="sccp-height"]').text()).toContain(
      "9007199254740993",
    );
    expect(wrapper.text()).toContain("paused");
    expect(wrapper.text()).not.toContain("Route ready");
    expect(wrapper.find('input[type="password"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("uses exact cursors and resets them when direction or network changes", async () => {
    const { wrapper } = setup();
    await flushPromises();
    await wrapper.get('[data-testid="sccp-next"]').trigger("click");
    await flushPromises();
    expect(readMock.mock.lastCall?.[0].before).toBe("12:0");
    await wrapper.get('[data-testid="sccp-direction"]').setValue("inbound");
    await flushPromises();
    expect(readMock.mock.lastCall?.[0]).toMatchObject({
      direction: "inbound",
      limit: 20,
    });
    expect(readMock.mock.lastCall?.[0]).not.toHaveProperty("before");
    await wrapper.get('[data-testid="sccp-network"]').setValue("ton-mainnet");
    await flushPromises();
    expect(readMock.mock.lastCall?.[0].network).toBe("ton-mainnet");
    await wrapper.get('[data-testid="sccp-network"]').setValue("ton-testnet");
    await flushPromises();
    expect(readMock.mock.lastCall?.[0].network).toBe("ton-testnet");
    await wrapper
      .get('[data-testid="sccp-network"]')
      .setValue("ton-testnet-kusd");
    await flushPromises();
    expect(readMock.mock.lastCall?.[0].network).toBe("ton-testnet-kusd");
    expect(wrapper.findAll('[data-testid="sccp-route"]')).toHaveLength(0);
    wrapper.unmount();
  });

  it("shows empty activity only after a successful response and permits empty scan pagination", async () => {
    const empty = sccpSnapshot();
    empty.recent.messages = [];
    readMock.mockResolvedValue(empty);
    const { wrapper } = setup();
    await flushPromises();
    expect(wrapper.text()).toContain("No recent SCCP messages found.");
    expect(wrapper.find('[data-testid="sccp-next"]').exists()).toBe(true);
    wrapper.unmount();
  });

  it("clears old data on failure and exposes a retry without fabricated records", async () => {
    const { wrapper } = setup();
    await flushPromises();
    readMock.mockRejectedValueOnce(new Error("SCCP source unavailable"));
    await wrapper.get('[data-testid="sccp-refresh"]').trigger("click");
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe(
      "SCCP source unavailable",
    );
    expect(wrapper.findAll('[data-testid="sccp-route"]')).toHaveLength(0);
    expect(wrapper.text()).not.toContain("No recent SCCP messages found.");
    await wrapper.get('[data-testid="sccp-refresh"]').trigger("click");
    await flushPromises();
    expect(wrapper.findAll('[data-testid="sccp-route"]')).toHaveLength(1);
    wrapper.unmount();
  });

  it("ignores stale responses after an endpoint change", async () => {
    let resolveOld!: (value: SccpSnapshot) => void;
    readMock.mockReturnValueOnce(
      new Promise<SccpSnapshot>((resolve) => {
        resolveOld = resolve;
      }),
    );
    const { wrapper, session } = setup();
    const newest = sccpSnapshot();
    newest.capabilities.committed_height = 7;
    readMock.mockResolvedValueOnce(newest);
    session.connection.toriiUrl = "https://new.example";
    await flushPromises();
    resolveOld(sccpSnapshot());
    await flushPromises();
    expect(wrapper.get('[data-testid="sccp-height"]').text()).toContain("7");
    expect(wrapper.get('[data-testid="sccp-height"]').text()).not.toContain(
      "9007199254740993",
    );
    wrapper.unmount();
  });

  it("does not fetch without an exact selected NetworkId", async () => {
    const { wrapper } = setup("");
    await flushPromises();
    expect(readMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Network unavailable");
    expect(
      wrapper.get('[data-testid="sccp-refresh"]').attributes("disabled"),
    ).toBeDefined();
    wrapper.unmount();
  });
});
