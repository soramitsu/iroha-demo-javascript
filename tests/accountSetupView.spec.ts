import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import AccountSetupView from "@/views/AccountSetupView.vue";
import EncryptedBackupDialog from "@/components/EncryptedBackupDialog.vue";
import { useSessionStore } from "@/stores/session";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
import {
  deriveAccountAddress,
  getWalletSigningAlgorithms,
} from "@/services/iroha";
import { accountAddressBridge } from "./helpers/accountAddressBridge";

const PUBLIC_KEY_HEX =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const SECOND_PUBLIC_KEY_HEX =
  "8139770EA87D175F56A35466C34C7ECCCB8D8A91B4EE37A25DF60F5B8FC9B394";
const ACCOUNT_ID = accountAddressBridge.deriveAccountAddress({
  publicKeyHex: PUBLIC_KEY_HEX,
  networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
  signingAlgorithm: "ed25519",
}).accountId;

const routerPush = vi.fn();
const deriveAccountFromRecoveryPhrase = vi.fn();
const storeAccountFromRecoveryPhrase = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: routerPush }),
}));

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  deriveAccountAddress: vi.fn(
    (await import("./helpers/accountAddressBridge")).accountAddressBridge
      .deriveAccountAddress,
  ),
  approveIrohaConnectRequest: vi.fn(),
  approveIrohaConnectSession: vi.fn(),
  closeIrohaConnectSession: vi.fn(),
  copyTextToClipboard: vi.fn(),
  deriveAccountFromRecoveryPhrase: (input: unknown) =>
    deriveAccountFromRecoveryPhrase(input),
  getWalletSigningAlgorithms: vi
    .fn()
    .mockResolvedValue([{ id: "ed25519", label: "Ed25519", isDefault: true }]),
  inspectEndpoint: vi.fn(),
  prepareIrohaConnectSession: vi.fn(),
  processIrohaConnectFrame: vi.fn(),
  rejectIrohaConnectRequest: vi.fn(),
  resetIrohaConnectBoundary: vi.fn(),
  setIrohaConnectContext: vi.fn(),
  storeAccountFromRecoveryPhrase: (input: unknown) =>
    storeAccountFromRecoveryPhrase(input),
}));

vi.mock("@/composables/useQrScanner", async () => {
  const { ref } = await vi.importActual<typeof import("vue")>("vue");
  return {
    useQrScanner: () => ({
      scanning: ref(false),
      screenScanning: ref(false),
      message: ref(""),
      videoRef: ref(null),
      fileInputRef: ref(null),
      start: vi.fn(),
      stop: vi.fn(),
      openFilePicker: vi.fn(),
      decodeScreen: vi.fn(),
      decodeFile: vi.fn(),
    }),
  };
});

const findButton = (wrapper: ReturnType<typeof mount>, label: string) => {
  const button = wrapper
    .findAll("button")
    .filter((item) => item.text() === label)
    .at(-1);
  if (!button) throw new Error(`Missing button ${label}`);
  return button;
};
const hasButton = (wrapper: ReturnType<typeof mount>, label: string) =>
  wrapper.findAll("button").some((item) => item.text() === label);
const latestGeneratedWords = (): string[] =>
  deriveAccountFromRecoveryPhrase.mock.calls
    .at(-1)?.[0]
    .recoveryPhrase.split(" ") ?? [];
const answerWordCheck = async (wrapper: ReturnType<typeof mount>) => {
  const phrase = latestGeneratedWords();
  for (const check of wrapper.findAll(".word-check label")) {
    const position = Number(check.text().match(/\d+/)?.[0]);
    await check.get("input").setValue(phrase[position - 1]);
  }
  await wrapper.get(".word-check").trigger("submit");
  await flushPromises();
};
const mountWithTaira = () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.updateConnection(TAIRA_CHAIN_PRESET.connection);
  return { session, pinia };
};

describe("AccountSetupView first-release local wallet flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getWalletSigningAlgorithms)
      .mockReset()
      .mockResolvedValue([
        { id: "ed25519", label: "Ed25519", isDefault: true },
      ]);
    localStorage.clear();
    window.iroha = { ...window.iroha, cancelBackupOperation: vi.fn() };
    const pinia = createPinia();
    setActivePinia(pinia);
    useSessionStore().updateConnection(TAIRA_CHAIN_PRESET.connection);
    deriveAccountFromRecoveryPhrase.mockReturnValue({
      accountId: ACCOUNT_ID,
      publicKeyHex: PUBLIC_KEY_HEX,
      signingAlgorithm: "ed25519",
    });
    storeAccountFromRecoveryPhrase.mockResolvedValue({
      accountId: ACCOUNT_ID,
      publicKeyHex: PUBLIC_KEY_HEX,
      signingAlgorithm: "ed25519",
    });
  });

  it("starts with local wallet creation and no on-chain onboarding controls", async () => {
    const wrapper = mount(AccountSetupView, {
      global: { plugins: [createPinia()] },
    });
    await flushPromises();

    const steps = wrapper.findAll(".setup-progress li");
    expect(steps).toHaveLength(2);
    expect(steps[0].text()).toContain("Create wallet");
    expect(steps[1].text()).toContain("Back up");
    expect(wrapper.text()).not.toContain("Finish");
    expect(wrapper.text()).not.toContain("Network ready");
    expect(wrapper.text()).not.toContain("Register on-chain alias");
    expect(wrapper.text()).not.toContain("Faucet");

    const signingAlgorithm = wrapper
      .findAll("label")
      .find((label) => label.text().includes("Signing algorithm"));
    expect(
      signingAlgorithm?.findAll("option").map((option) => option.text()),
    ).toEqual(["Ed25519"]);
    wrapper.unmount();
  });

  it("does not invent a supported default when algorithm loading fails", async () => {
    vi.mocked(getWalletSigningAlgorithms).mockRejectedValueOnce(
      new Error("unavailable"),
    );
    const wrapper = mount(AccountSetupView, {
      global: { plugins: [createPinia()] },
    });
    expect(
      findButton(wrapper, "Create wallet").attributes("disabled"),
    ).toBeDefined();
    await flushPromises();
    expect(
      findButton(wrapper, "Create wallet").attributes("disabled"),
    ).toBeDefined();
    const problem = wrapper.get('[data-testid="setup-network-problem"]');
    expect(problem.text()).toContain(
      "No supported wallet signing algorithm is available",
    );
    expect(problem.text()).not.toContain("Can’t reach the network");
    expect(problem.get("details").text()).toContain("unavailable");
    expect(hasButton(wrapper, "Try again")).toBe(true);
    wrapper.unmount();
  });

  it.each([
    "The operation was aborted due to timeout",
    "connect ECONNREFUSED 127.0.0.1:8080",
    "getaddrinfo ENOTFOUND taira.example",
  ])(
    "explains an unreachable network with a retry instead of a signing-algorithm error (%s)",
    async (message) => {
      vi.mocked(getWalletSigningAlgorithms).mockRejectedValueOnce(
        new Error(message),
      );
      const wrapper = mount(AccountSetupView, {
        global: { plugins: [createPinia()] },
      });
      await flushPromises();

      const problem = wrapper.get('[data-testid="setup-network-problem"]');
      expect(problem.get('[role="alert"]').text()).toBe(
        "Can’t reach the network",
      );
      expect(wrapper.text()).not.toContain(
        "No supported wallet signing algorithm is available",
      );
      const details = problem.get("details");
      expect(details.attributes("open")).toBeUndefined();
      expect(details.get("summary").text()).toBe("Technical details");
      expect(details.text()).toContain(message);
      expect(
        findButton(wrapper, "Create wallet").attributes("disabled"),
      ).toBeDefined();

      const requests = vi.mocked(getWalletSigningAlgorithms).mock.calls.length;
      await findButton(wrapper, "Try again").trigger("click");
      await flushPromises();
      expect(vi.mocked(getWalletSigningAlgorithms).mock.calls.length).toBe(
        requests + 1,
      );
      expect(
        wrapper.find('[data-testid="setup-network-problem"]').exists(),
      ).toBe(false);
      expect(
        findButton(wrapper, "Create wallet").attributes("disabled"),
      ).toBeUndefined();
      wrapper.unmount();
    },
  );

  it.each([
    { toriiUrl: "https://changed.example" },
    { networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix + 1 },
  ])(
    "discards a late algorithm response after context changes %j",
    async (changed) => {
      let complete!: (
        value: Awaited<ReturnType<typeof getWalletSigningAlgorithms>>,
      ) => void;
      vi.mocked(getWalletSigningAlgorithms).mockReturnValueOnce(
        new Promise((resolve) => {
          complete = resolve;
        }),
      );
      vi.mocked(getWalletSigningAlgorithms).mockResolvedValueOnce([]);
      const pinia = createPinia();
      setActivePinia(pinia);
      const session = useSessionStore();
      const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
      session.updateConnection(changed);
      await flushPromises();
      expect(getWalletSigningAlgorithms).toHaveBeenLastCalledWith({
        toriiUrl: session.connection.toriiUrl,
        networkId: session.connection.networkId,
        networkPrefix: session.connection.networkPrefix,
      });
      complete([{ id: "ed25519", label: "Ed25519", isDefault: true }]);
      await flushPromises();
      expect(
        findButton(wrapper, "Create wallet").attributes("disabled"),
      ).toBeDefined();
      wrapper.unmount();
    },
  );

  it("saves automatically once the written backup is verified, with no Finish screen", async () => {
    const { session, pinia } = mountWithTaira();
    const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
    await flushPromises();

    const labels = wrapper.findAll("label");
    const walletName = labels.find((label) =>
      label.text().includes("Wallet name"),
    );
    const domain = labels.find((label) => label.text().includes("Domain"));
    await walletName!.get("input").setValue("Alice");
    await domain!.get("input").setValue("default");
    await findButton(wrapper, "Create wallet").trigger("click");
    await flushPromises();
    expect(wrapper.find('input[type="checkbox"]').exists()).toBe(false);
    const phrase = latestGeneratedWords();
    expect(phrase).toHaveLength(24);

    const verifyWritten = findButton(wrapper, "Verify written backup");
    expect(verifyWritten.classes()).not.toContain("secondary");
    expect(findButton(wrapper, "Save encrypted backup").classes()).toContain(
      "secondary",
    );
    expect(hasButton(wrapper, "Check written backup")).toBe(false);
    expect(wrapper.text()).not.toContain(
      deriveAccountFromRecoveryPhrase.mock.results[0].value.accountId,
    );
    await verifyWritten.trigger("click");
    await flushPromises();
    const checks = wrapper.findAll(".word-check label");
    expect(checks).toHaveLength(3);
    await wrapper.get(".word-check").trigger("submit");
    expect(wrapper.text()).toContain("These words do not match");
    expect(storeAccountFromRecoveryPhrase).not.toHaveBeenCalled();
    await answerWordCheck(wrapper);

    expect(hasButton(wrapper, "Finish")).toBe(false);
    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledOnce();
    expect(deriveAccountFromRecoveryPhrase).toHaveBeenCalledWith({
      recoveryPhrase: expect.any(String),
      signingAlgorithm: "ed25519",
      networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
    });
    const recoveryPhrase =
      deriveAccountFromRecoveryPhrase.mock.calls[0]?.[0]?.recoveryPhrase;
    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledWith({
      recoveryPhrase,
      signingAlgorithm: "ed25519",
      networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
    });
    expect(
      JSON.stringify(storeAccountFromRecoveryPhrase.mock.calls),
    ).not.toContain("privateKey");
    expect(session.connection.networkId).toBe(
      TAIRA_CHAIN_PRESET.connection.networkId,
    );
    expect(session.activeAccount?.localOnly).toBe(true);
    expect(session.activeAccount?.accountId).toBe(ACCOUNT_ID);
    expect(session.hasAccount).toBe(true);
    expect(session.activeAccount?.displayName).toBe("Alice");
    expect(routerPush).toHaveBeenCalledWith("/wallet");
    expect(localStorage.getItem("iroha-demo:session:v1")).not.toContain(
      recoveryPhrase,
    );
    wrapper.unmount();
  });

  it("saves automatically once the encrypted backup file is verified", async () => {
    const { session, pinia } = mountWithTaira();
    const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
    await flushPromises();
    await findButton(wrapper, "Create wallet").trigger("click");
    await flushPromises();

    const saveDialog = wrapper
      .findAllComponents(EncryptedBackupDialog)
      .find((dialog) => dialog.props("mode") === "save");
    if (!saveDialog) throw new Error("Missing encrypted backup dialog");
    expect(storeAccountFromRecoveryPhrase).not.toHaveBeenCalled();
    saveDialog.vm.$emit("verified");
    await flushPromises();

    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledOnce();
    expect(session.accounts).toHaveLength(1);
    expect(session.activeAccount?.accountId).toBe(ACCOUNT_ID);
    expect(session.hasAccount).toBe(true);
    expect(routerPush).toHaveBeenCalledWith("/wallet");
    wrapper.unmount();
  });

  it("keeps a verified wallet on screen with a retry when secure storage fails", async () => {
    storeAccountFromRecoveryPhrase.mockRejectedValueOnce(
      new Error("Secure OS-backed key storage is unavailable on this device."),
    );
    const { session, pinia } = mountWithTaira();
    const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
    await flushPromises();
    await findButton(wrapper, "Create wallet").trigger("click");
    await flushPromises();
    await findButton(wrapper, "Verify written backup").trigger("click");
    await flushPromises();
    await answerWordCheck(wrapper);

    expect(routerPush).not.toHaveBeenCalled();
    expect(session.accounts).toHaveLength(0);
    expect(wrapper.get('[role="alert"]').text()).toContain(
      "Secure OS-backed key storage is unavailable on this device.",
    );
    await findButton(wrapper, "Try again").trigger("click");
    await flushPromises();
    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledTimes(2);
    expect(session.accounts).toHaveLength(1);
    expect(routerPush).toHaveBeenCalledWith("/wallet");
    wrapper.unmount();
  });

  it("shows canonical admission failure without publishing an empty account", async () => {
    vi.mocked(deriveAccountAddress).mockImplementationOnce(() => {
      throw new Error("Native address admission failed.");
    });
    const { session, pinia } = mountWithTaira();
    const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
    await flushPromises();
    await findButton(wrapper, "Create wallet").trigger("click");
    await flushPromises();
    await findButton(wrapper, "Verify written backup").trigger("click");
    await flushPromises();
    await answerWordCheck(wrapper);

    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledOnce();
    expect(session.accounts).toEqual([]);
    expect(session.activeAccountId).toBeNull();
    expect(routerPush).not.toHaveBeenCalled();
    expect(wrapper.get('[role="alert"]').text()).toContain(
      "Native address admission failed.",
    );

    await findButton(wrapper, "Try again").trigger("click");
    await flushPromises();
    expect(session.activeAccount?.accountId).toBe(ACCOUNT_ID);
    expect(session.hasAccount).toBe(true);
    expect(routerPush).toHaveBeenCalledWith("/wallet");
    wrapper.unmount();
  });

  it("reuses the first-launch wizard to add another wallet", async () => {
    const { session, pinia } = mountWithTaira();
    session.addAccount({
      displayName: "Existing wallet",
      domain: "default",
      publicKeyHex: SECOND_PUBLIC_KEY_HEX,
      signingAlgorithm: "ed25519",
      hasStoredSecret: true,
      localOnly: true,
    });
    expect(session.accounts).toHaveLength(1);
    const addAccount = vi.spyOn(session, "addAccount");
    const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
    await flushPromises();
    expect(wrapper.find(".account-wizard").exists()).toBe(false);

    await findButton(wrapper, "Add wallet").trigger("click");
    await flushPromises();
    const wizard = wrapper.get(".account-wizard.focused-onboarding");
    expect(wizard.findAll(".setup-progress li")).toHaveLength(2);
    expect(wrapper.find(".wizard-review-grid").exists()).toBe(false);
    const walletName = wizard
      .findAll("label")
      .find((label) => label.text().includes("Wallet name"));
    expect(walletName!.get("input").element.value).toBe("");
    await walletName!.get("input").setValue("Second wallet");
    await findButton(wrapper, "Create wallet").trigger("click");
    await flushPromises();
    expect(wrapper.text()).not.toContain("I105 Account ID");
    expect(hasButton(wrapper, "Finish")).toBe(false);
    await findButton(wrapper, "Verify written backup").trigger("click");
    await flushPromises();
    await answerWordCheck(wrapper);

    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledOnce();
    expect(addAccount).toHaveBeenCalledOnce();
    expect(addAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        displayName: "Second wallet",
        hasStoredSecret: true,
        localOnly: true,
      }),
    );
    expect(session.activeAccount?.displayName).toBe("Second wallet");
    expect(routerPush).toHaveBeenCalledWith("/wallet");
    wrapper.unmount();
  });

  it("keeps I105, domain and algorithm behind Advanced when restoring another wallet", async () => {
    const { session, pinia } = mountWithTaira();
    session.addAccount({
      displayName: "Existing wallet",
      domain: "default",
      publicKeyHex: SECOND_PUBLIC_KEY_HEX,
      signingAlgorithm: "ed25519",
      hasStoredSecret: true,
      localOnly: true,
    });
    const addAccount = vi.spyOn(session, "addAccount");
    const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
    await flushPromises();
    await findButton(wrapper, "Add wallet").trigger("click");
    await flushPromises();
    await findButton(wrapper, "Restore wallet").trigger("click");
    await flushPromises();
    const recoveryPhrase = Array(12).fill("abandon").join(" ");
    await wrapper.get(".account-wizard textarea").setValue(recoveryPhrase);
    await findButton(wrapper, "Restore from phrase").trigger("click");
    await flushPromises();

    const wizard = wrapper.get(".account-wizard");
    const advanced = wizard
      .findAll("details")
      .find((details) => details.text().includes("I105 Account ID"));
    if (!advanced) throw new Error("Missing advanced wallet details");
    expect(advanced.attributes("open")).toBeUndefined();
    expect(advanced.get("summary").text()).toBe("Advanced");
    expect(advanced.text()).toContain("Domain");
    expect(advanced.text()).toContain("Signing algorithm");
    const accountId =
      deriveAccountFromRecoveryPhrase.mock.results[0].value.accountId;
    expect(advanced.text()).toContain(accountId);
    expect(wizard.text().replace(advanced.text(), "")).not.toContain(accountId);

    await findButton(wrapper, "Restore wallet").trigger("click");
    await flushPromises();
    expect(storeAccountFromRecoveryPhrase).toHaveBeenCalledWith({
      recoveryPhrase,
      signingAlgorithm: "ed25519",
      networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
    });
    expect(addAccount).toHaveBeenCalledOnce();
    expect(routerPush).toHaveBeenCalledWith("/wallet");
    wrapper.unmount();
  });

  it.each(["navigation", "network", "active wallet"])(
    "does not publish a confirmed encrypted restore after %s changes",
    async (change) => {
      const pinia = createPinia();
      setActivePinia(pinia);
      const session = useSessionStore();
      session.updateConnection(TAIRA_CHAIN_PRESET.connection);
      const identity = deriveAccountFromRecoveryPhrase({});
      const restored = {
        identity,
        displayName: "Restored wallet",
        domain: "default",
      };
      let complete!: (value: typeof restored) => void;
      window.iroha.confirmEncryptedBackupImport = vi.fn(
        () =>
          new Promise<typeof restored>((resolve) => {
            complete = resolve;
          }),
      );
      const wrapper = mount(AccountSetupView, { global: { plugins: [pinia] } });
      await flushPromises();
      wrapper.findComponent(EncryptedBackupDialog).vm.$emit("prepared", {
        ...restored,
        importToken: "opaque-preview",
        expiresAtMs: Date.now() + 120000,
      });
      await flushPromises();
      await findButton(wrapper, "Restore wallet").trigger("click");
      expect(window.iroha.confirmEncryptedBackupImport).toHaveBeenCalledOnce();

      if (change === "navigation") wrapper.unmount();
      else if (change === "network") {
        session.updateConnection({ toriiUrl: "https://changed.example" });
      } else {
        session.addAccount({
          ...identity,
          displayName: "Existing wallet",
          domain: "default",
          hasStoredSecret: true,
          localOnly: true,
        });
      }
      await flushPromises();
      complete(restored);
      await flushPromises();

      expect(routerPush).not.toHaveBeenCalled();
      expect(session.accounts).toHaveLength(change === "active wallet" ? 1 : 0);
      if (change === "network")
        expect(session.connection.toriiUrl).toBe("https://changed.example");
      if (change === "active wallet")
        expect(session.activeAccount?.displayName).toBe("Existing wallet");
      if (change !== "navigation") wrapper.unmount();
    },
  );
});
