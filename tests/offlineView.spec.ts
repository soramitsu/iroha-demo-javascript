import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OfflineView from "@/views/OfflineView.vue";
import { useSessionStore } from "@/stores/session";
import { TAIRA_NETWORK_ID } from "./helpers/inspectedTaira";

const read = vi.fn();
vi.mock("@/services/iroha", () => ({
  getOfflineWalletOriginal: (input: unknown) => read(input),
}));
const ids = {
  schemeId: "11".repeat(32),
  walletId: "22".repeat(32),
  requestId: "ab".repeat(32),
};
const response = {
  kind: "load-issuance",
  accountId: "test-account",
  networkId: TAIRA_NETWORK_ID,
  canonicalResponseOriginal: Uint8Array.of(1, 2, 3),
};
const setup = (hasSecret = true) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.$patch({
    connection: {
      toriiUrl: "https://wallet.invalid",
      networkId: TAIRA_NETWORK_ID,
      networkPrefix: 753,
    },
    accounts: [
      {
        accountId: "test-account",
        displayName: "Test",
        domain: "",
        publicKeyHex: "ab".repeat(32),
        signingAlgorithm: "ed25519",
        localOnly: false,
        hasStoredSecret: hasSecret,
      },
    ],
    activeAccountId: "test-account",
  });
  return {
    session,
    wrapper: mount(OfflineView, { global: { plugins: [pinia] } }),
  };
};
const fill = async (wrapper: ReturnType<typeof setup>["wrapper"]) => {
  await wrapper.get('[data-testid="offline-scheme"]').setValue(ids.schemeId);
  await wrapper.get('[data-testid="offline-wallet"]').setValue(ids.walletId);
  await wrapper.get('[data-testid="offline-request"]').setValue(ids.requestId);
};

beforeEach(() => {
  localStorage.clear();
  read.mockReset();
  read.mockResolvedValue(response);
});
describe("Offline wallet evidence", () => {
  it("reads only on explicit request and labels originals unverified", async () => {
    const { wrapper } = setup();
    await fill(wrapper);
    expect(read).not.toHaveBeenCalled();
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "load-issuance",
        selection: ids,
        accountId: "test-account",
        networkId: TAIRA_NETWORK_ID,
      }),
    );
    expect(wrapper.text()).toContain("Unverified evidence");
    expect(wrapper.text()).toContain("Payload bytes3");
    expect(wrapper.text()).not.toContain("settled");
    wrapper.unmount();
  });
  it("dispatches all current selection shapes including the exact epoch boundary", async () => {
    const { wrapper } = setup();
    await fill(wrapper);
    for (const kind of [
      "load-finality",
      "load-epoch",
      "ledger-finality",
      "ledger-epoch",
    ]) {
      await wrapper.get('[data-testid="offline-kind"]').setValue(kind);
      if (kind.endsWith("epoch"))
        await wrapper
          .get('[data-testid="offline-boundary"]')
          .setValue("18446744073709551615");
      await wrapper.get("form").trigger("submit");
      await flushPromises();
      const selection = {
        schemeId: ids.schemeId,
        walletId: ids.walletId,
        ...(kind.startsWith("ledger")
          ? { entrypointHash: ids.requestId }
          : { requestId: ids.requestId }),
        ...(kind.endsWith("epoch") ? { boundary: "18446744073709551615" } : {}),
      };
      expect(read).toHaveBeenLastCalledWith(
        expect.objectContaining({ kind, selection }),
      );
    }
    wrapper.unmount();
  });
  it("does not fetch without a saved signing secret", async () => {
    const { wrapper } = setup(false);
    await fill(wrapper);
    expect(wrapper.get("button").attributes("disabled")).toBeDefined();
    await wrapper.get("form").trigger("submit");
    expect(read).not.toHaveBeenCalled();
    wrapper.unmount();
  });
  it.each(["account", "network", "selector", "unmount"])(
    "discards evidence after %s changes",
    async (change) => {
      let resolve!: (value: typeof response) => void;
      read.mockReturnValue(
        new Promise((done) => {
          resolve = done;
        }),
      );
      const { wrapper, session } = setup();
      await fill(wrapper);
      await wrapper.get("form").trigger("submit");
      if (change === "account") session.activeAccountId = "another-account";
      if (change === "network")
        session.connection.toriiUrl = "https://other.invalid";
      if (change === "selector")
        await wrapper
          .get('[data-testid="offline-wallet"]')
          .setValue("44".repeat(32));
      if (change === "unmount") wrapper.unmount();
      resolve(response);
      await flushPromises();
      if (change !== "unmount") {
        expect(wrapper.find(".offline-result").exists()).toBe(false);
        wrapper.unmount();
      }
    },
  );
  it("clears prior evidence and displays an unavailable read as an error", async () => {
    const { wrapper } = setup();
    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    read.mockRejectedValueOnce(new Error("Evidence is unavailable."));
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find(".offline-result").exists()).toBe(false);
    expect(wrapper.get('[role="alert"]').text()).toBe(
      "Evidence is unavailable.",
    );
    wrapper.unmount();
  });
});
