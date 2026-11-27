import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import SetupView from "@/views/SetupView.vue";
import { translate } from "@/i18n/messages";
import { useSessionStore } from "@/stores/session";
import type { ConnectionConfig } from "@/stores/session";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
import { accountAddressBridge } from "./helpers/accountAddressBridge";

const deriveAccountAddressMock = vi.fn();
const getWalletSigningAlgorithmsMock = vi.fn();
const listAccountSecretFlagsMock = vi.fn();
const pingToriiMock = vi.fn();
const registerAccountMock = vi.fn();
const REGISTER_TRANSACTION_HASH = "a".repeat(64);
const PUBLIC_KEY_HEX =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const ACCOUNT_ID = accountAddressBridge.deriveAccountAddress({
  publicKeyHex: PUBLIC_KEY_HEX,
  networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
  signingAlgorithm: "ed25519",
}).accountId;

const t = (key: string, params?: Record<string, string | number>) =>
  translate("en-US", key, params);

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  deriveAccountAddress: (input: unknown) => deriveAccountAddressMock(input),
  getWalletSigningAlgorithms: (input: unknown) =>
    getWalletSigningAlgorithmsMock(input),
  listAccountSecretFlags: (input: unknown) => listAccountSecretFlagsMock(input),
  pingTorii: (toriiUrl: string) => pingToriiMock(toriiUrl),
  registerAccount: (input: unknown) => registerAccountMock(input),
}));

describe("SetupView", () => {
  beforeEach(() => {
    deriveAccountAddressMock.mockReset();
    getWalletSigningAlgorithmsMock.mockReset();
    listAccountSecretFlagsMock.mockReset();
    pingToriiMock.mockReset();
    registerAccountMock.mockReset();

    deriveAccountAddressMock.mockReturnValue({
      accountId: ACCOUNT_ID,
      publicKeyHex: PUBLIC_KEY_HEX,
      signingAlgorithm: "ed25519",
    });
    getWalletSigningAlgorithmsMock.mockResolvedValue([
      { id: "ed25519", label: "Ed25519", isDefault: true },
    ]);
    listAccountSecretFlagsMock.mockImplementation(
      ({ accountIds }: { accountIds: string[] }) =>
        Promise.resolve(
          Object.fromEntries(accountIds.map((accountId) => [accountId, true])),
        ),
    );
    pingToriiMock.mockResolvedValue({ status: "ok" });
    registerAccountMock.mockResolvedValue({
      hash: REGISTER_TRANSACTION_HASH,
      finality: {
        status: "finalized",
        transactionHash: REGISTER_TRANSACTION_HASH,
        blockHeight: 17,
        blockHash: "b".repeat(64),
        finalizedBlockHeight: 19,
      },
    });

    setActivePinia(createPinia());
  });

  const mountView = (options?: {
    assetDefinitionId?: string;
    connection?: Partial<ConnectionConfig>;
    authority?: Record<string, unknown>;
    activeAccount?: Record<string, unknown>;
  }) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        ...TAIRA_CHAIN_PRESET.connection,
        ...options?.connection,
        assetDefinitionId:
          options?.assetDefinitionId ??
          options?.connection?.assetDefinitionId ??
          TAIRA_CHAIN_PRESET.connection.assetDefinitionId,
      },
    });
    if (options?.authority) {
      session.$patch({
        authority: {
          accountId: "",
          hasStoredSecret: false,
          ...options.authority,
        },
      });
    }
    if (options?.activeAccount) {
      session.$patch({
        accounts: [
          {
            ...options.activeAccount,
            displayName: "Alice",
            domain: "default",
            accountId: ACCOUNT_ID,
            publicKeyHex: PUBLIC_KEY_HEX,
            hasStoredSecret: true,
            localOnly: true,
          },
        ],
        activeAccountId: String(options.activeAccount.accountId),
      });
    }
    return mount(SetupView, {
      global: {
        plugins: [pinia],
      },
    });
  };

  it("preserves a saved key's algorithm when endpoint discovery is unavailable", async () => {
    getWalletSigningAlgorithmsMock.mockResolvedValueOnce([]);
    const wrapper = mountView({
      activeAccount: { accountId: ACCOUNT_ID, signingAlgorithm: "ed25519" },
    });
    await flushPromises();
    expect(wrapper.text()).toContain(
      "No supported wallet signing algorithm is available.",
    );
    expect(
      deriveAccountAddressMock.mock.calls.every(
        ([input]) => input.signingAlgorithm === "ed25519",
      ),
    ).toBe(true);
    const account = wrapper
      .findAll("label")
      .find((label) => label.text().includes(t("Canonical I105 Account ID")));
    expect(account?.find("input").element.value).toBe(ACCOUNT_ID);
    wrapper.unmount();
  });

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

  it("hides authority-only registration behind the advanced toggle", async () => {
    const wrapper = mountView();

    expect(wrapper.text()).not.toContain(t("Create on-chain account"));
    expect(
      wrapper.text(),
      "default screen should not show the authority-only explanation",
    ).not.toContain(
      t("Requires authority credentials to create the account on-chain."),
    );

    await getButtonByText(wrapper, t("Advanced")).trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain(t("Create on-chain account"));
    expect(wrapper.text()).toContain(
      t("Requires authority credentials to create the account on-chain."),
    );

    await getButtonByText(wrapper, t("Hide advanced")).trigger("click");
    await flushPromises();

    expect(wrapper.text()).not.toContain(t("Create on-chain account"));
  });

  it("renders only public wallet identity fields", async () => {
    const wrapper = mountView({
      activeAccount: {
        accountId: ACCOUNT_ID,
        publicKeyHex: PUBLIC_KEY_HEX,
        hasStoredSecret: true,
      },
    });
    await flushPromises();

    expect(wrapper.text()).toContain(t("Wallet identity"));
    expect(wrapper.text()).toContain(t("Public Key"));
    expect(wrapper.text()).not.toContain("Private Key");
    expect(wrapper.text()).not.toContain("Generate pair");
    expect(wrapper.text()).not.toContain("Derive from private key");
    expect(wrapper.findAll("textarea")).toHaveLength(1);
  });

  it("saves public identity metadata only after confirming its vault entry", async () => {
    const wrapper = mountView({
      activeAccount: {
        accountId: ACCOUNT_ID,
        publicKeyHex: PUBLIC_KEY_HEX,
        hasStoredSecret: true,
      },
    });
    const session = useSessionStore();
    await wrapper.find('input[type="number"]').setValue(42);

    await getButtonByText(wrapper, t("Save identity")).trigger("click");
    await flushPromises();

    expect(listAccountSecretFlagsMock).toHaveBeenCalledWith({
      accountIds: [ACCOUNT_ID],
    });
    expect(session.activeAccount?.hasStoredSecret).toBe(true);
    expect(session.activeAccount).not.toHaveProperty("privateKeyHex");
    expect(session.connection.networkPrefix).toBe(
      TAIRA_CHAIN_PRESET.connection.networkPrefix,
    );
  });

  it("does not persist an authority without an existing vault entry", async () => {
    listAccountSecretFlagsMock.mockResolvedValueOnce({});
    const wrapper = mountView();
    const session = useSessionStore();

    await getButtonByText(wrapper, t("Advanced")).trigger("click");
    await flushPromises();
    const authorityAccountLabel = wrapper
      .findAll("label")
      .find((label) => label.text().includes(t("Authority Account ID")));
    if (!authorityAccountLabel) {
      throw new Error("Authority account field was not rendered");
    }
    await authorityAccountLabel.get("input").setValue("testuAuthority");

    await getButtonByText(wrapper, t("Save authority")).trigger("click");
    await flushPromises();

    expect(listAccountSecretFlagsMock).toHaveBeenCalledWith({
      accountIds: ["testuAuthority"],
    });
    expect(session.authority.accountId).toBe("");
    expect(session.authority.hasStoredSecret).toBe(false);
    expect(wrapper.text()).toContain(
      t("Secure OS-backed key storage is unavailable on this device."),
    );
  });

  it("uses a saved authority secret when registering an on-chain account", async () => {
    const wrapper = mountView({
      authority: {
        accountId: "testuAuthority",
        hasStoredSecret: true,
      },
      activeAccount: {
        accountId: ACCOUNT_ID,
        publicKeyHex: PUBLIC_KEY_HEX,
        hasStoredSecret: true,
      },
    });

    await getButtonByText(wrapper, t("Advanced")).trigger("click");
    await flushPromises();
    await getButtonByText(wrapper, t("Create on-chain account")).trigger(
      "click",
    );
    await flushPromises();

    expect(registerAccountMock).toHaveBeenCalledWith(
      expect.objectContaining({
        authorityAccountId: "testuAuthority",
      }),
    );
    expect(registerAccountMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "authorityPrivateKeyHex",
    );
    expect(registerAccountMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "authoritySigningAlgorithm",
    );
  });

  it("does not sync adversarial form connection changes when on-chain registration fails", async () => {
    registerAccountMock.mockRejectedValueOnce(new Error("Torii rejected"));
    const wrapper = mountView({
      authority: {
        accountId: "testuAuthority",
        hasStoredSecret: true,
      },
      activeAccount: {
        accountId: ACCOUNT_ID,
        publicKeyHex: PUBLIC_KEY_HEX,
        hasStoredSecret: true,
      },
    });
    const session = useSessionStore();
    const originalActiveAccountId = session.activeAccountId;
    await wrapper.find('input[type="number"]').setValue(42);

    await getButtonByText(wrapper, t("Advanced")).trigger("click");
    await flushPromises();
    await getButtonByText(wrapper, t("Create on-chain account")).trigger(
      "click",
    );
    await flushPromises();

    expect(registerAccountMock).toHaveBeenCalled();
    expect(session.connection.networkPrefix).toBe(
      TAIRA_CHAIN_PRESET.connection.networkPrefix,
    );
    expect(session.activeAccountId).toBe(originalActiveAccountId);
    expect(wrapper.text()).toContain("Torii rejected");
  });
});
