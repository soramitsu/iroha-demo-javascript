import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { AccountAddress } from "@iroha/iroha-js/browser";
import { createPinia, setActivePinia } from "pinia";
import SendView from "@/views/SendView.vue";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import type {
  EndpointFeature,
  EndpointFeatureMap,
  EndpointInspection,
} from "@/types/endpointInspection";

const fetchAccountAssetsMock = vi.fn();
const prepareAssetTransferMock = vi.fn();
const confirmAssetTransferMock = vi.fn();
const cancelAssetTransferMock = vi.fn();
const getPendingAssetTransferMock = vi.fn();
const qrStartMock = vi.fn();
const qrStopMock = vi.fn();

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  getPendingAssetTransfer: (input: unknown) =>
    getPendingAssetTransferMock(input),
  fetchAccountAssets: (input: unknown) => fetchAccountAssetsMock(input),
  prepareAssetTransfer: (input: unknown) => prepareAssetTransferMock(input),
  confirmAssetTransfer: (input: unknown) => confirmAssetTransferMock(input),
  cancelAssetTransfer: (input: unknown) => cancelAssetTransferMock(input),
}));

vi.mock("@/composables/useQrScanner", async () => {
  const { ref } = await vi.importActual<typeof import("vue")>("vue");
  return {
    useQrScanner: () => ({
      scanning: ref(false),
      message: ref(""),
      videoRef: ref(null),
      fileInputRef: ref(null),
      start: qrStartMock,
      stop: qrStopMock,
      openFilePicker: vi.fn(),
      decodeFile: vi.fn(),
    }),
  };
});

const TORII_URL = "https://torii.example";
const CHAIN_ID = "fc56984b-2be7-431d-840e-21514d1883f0";
const NETWORK_ID =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
const SECOND_NETWORK_ID =
  "hash:59121A39E8EADD78D47F29F8E0DC978971ADA23E08D595D5AE24933768B5EAF1#7396";
const NETWORK_PREFIX = 369;
const ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const HIGH_PRECISION_BALANCE = `9007199254740993.${"0".repeat(27)}1`;
const HIGH_PRECISION_EXCESS = `9007199254740993.${"0".repeat(27)}2`;
const ALICE_PUBLIC_KEY =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const BOB_PUBLIC_KEY =
  "8139770EA87D175F56A35466C34C7ECCCB8D8A91B4EE37A25DF60F5B8FC9B394";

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
const featureNames: EndpointFeature[] = [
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
const endpointFeatures = Object.fromEntries(
  featureNames.map((name) => [
    name,
    {
      supported: true,
      source: "openapi",
      requiredOperations: [],
      missingOperations: [],
    },
  ]),
) as unknown as EndpointFeatureMap;

const finalizedResult = () => ({
  hash: "ab".repeat(32),
  finality: {
    status: "finalized" as const,
    transactionHash: "ab".repeat(32),
    blockHeight: 17,
    blockHash: "cd".repeat(32),
    finalizedBlockHeight: 18,
  },
});

const preparedReview = (input: Record<string, any> = {}) => ({
  reviewToken: "review-1",
  context: {
    toriiUrl: TORII_URL,
    chainId: CHAIN_ID,
    networkId: NETWORK_ID,
    networkPrefix: NETWORK_PREFIX,
    accountId: alice.accountId,
  },
  transfer: {
    destinationAccountId: bob.accountId,
    assetDefinitionId: ASSET_DEFINITION_ID,
    quantity: input.quantity ?? "1",
    memo: input.memo ?? null,
  },
  feeLines: [
    {
      kind: "nexus",
      assetDefinitionId: ASSET_DEFINITION_ID,
      maximumAmount: "0.2",
    },
  ],
  maximumDebits: [
    { assetDefinitionId: ASSET_DEFINITION_ID, maximumAmount: "1.2" },
  ],
  observation: { ledgerTimeMs: 1000, nextBlockHeight: 8, routeDataspaceId: 0 },
  reviewExpiresAtMs: Date.now() + 120000,
});

describe("SendView", () => {
  beforeEach(() => {
    localStorage.clear();
    fetchAccountAssetsMock.mockReset();
    prepareAssetTransferMock.mockReset();
    confirmAssetTransferMock.mockReset();
    cancelAssetTransferMock.mockReset();
    getPendingAssetTransferMock.mockReset().mockResolvedValue(null);
    qrStartMock.mockReset();
    qrStopMock.mockReset();
    fetchAccountAssetsMock.mockResolvedValue({
      items: [
        {
          asset: ASSET_DEFINITION_ID,
          account_id: alice.accountId,
          scope: "global",
          quantity: "42",
        },
      ],
      nextCursor: null,
    });
    prepareAssetTransferMock.mockImplementation(async (input) =>
      preparedReview(input),
    );
    confirmAssetTransferMock.mockResolvedValue({
      kind: "finalized",
      result: finalizedResult(),
    });
    setActivePinia(createPinia());
  });

  const mountView = () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        toriiUrl: TORII_URL,
        chainId: CHAIN_ID,
        networkId: NETWORK_ID,
        assetDefinitionId: ASSET_DEFINITION_ID,
        networkPrefix: NETWORK_PREFIX,
      },
      accounts: [alice],
      activeAccountId: alice.accountId,
    });
    const inspection: EndpointInspection = {
      schema: "iroha.wallet.endpoint-inspection.v1",
      toriiUrl: TORII_URL,
      expected: {
        chainId: CHAIN_ID,
        networkId: NETWORK_ID,
        networkPrefix: NETWORK_PREFIX,
      },
      observed: {
        chainId: CHAIN_ID,
        networkId: NETWORK_ID,
        networkPrefix: NETWORK_PREFIX,
      },
      identityStatus: "matched",
      accessMode: "read-write",
      checkedAtMs: 1,
      evidence: [],
      features: endpointFeatures,
      diagnostic: {
        code: "endpoint_identity_matched",
        message: "Endpoint identity matches the configured network.",
      },
    };
    useEndpointStore().adoptInspection(inspection);
    return mount(SendView, { global: { plugins: [pinia] } });
  };

  const amountInput = (wrapper: VueWrapper) =>
    wrapper.get<HTMLInputElement>('[data-testid="send-amount-input"]');
  const destinationInput = (wrapper: VueWrapper) =>
    wrapper.get<HTMLInputElement>('[data-testid="destination-account-input"]');
  const reviewButton = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>('[data-testid="send-review-button"]');

  it("loads the active holding through the authenticated account-assets input", async () => {
    const wrapper = mountView();
    await flushPromises();

    expect(fetchAccountAssetsMock).toHaveBeenCalledWith({
      toriiUrl: TORII_URL,
      networkId: NETWORK_ID,
      accountId: alice.accountId,
      networkPrefix: NETWORK_PREFIX,
      limit: 50,
    });
    expect(wrapper.text()).toContain("42");
  });

  it.each([
    ["trailing zeroes", "1.0"],
    ["exponent notation", "1e0"],
    ["a noncanonical leading zero", "01"],
    ["surrounding whitespace", " 1"],
    ["scale above 28", `0.${"0".repeat(28)}1`],
    ["a 512-bit overflow", (1n << 511n).toString()],
  ])("blocks review for %s", async (_label, quantity) => {
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue(quantity);

    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    expect(amountInput(wrapper).attributes("aria-invalid")).toBe("true");
    expect(amountInput(wrapper).attributes("aria-describedby")).toBe(
      "send-amount-feedback",
    );
    expect(wrapper.get('[data-testid="send-amount-feedback"]').text()).toMatch(
      /canonical|valid amount|scale|mantissa|quantity/iu,
    );
    expect(prepareAssetTransferMock).not.toHaveBeenCalled();
  });

  it("requires an amount greater than zero", async () => {
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("0");

    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    expect(amountInput(wrapper).attributes("aria-invalid")).toBe("true");
    expect(wrapper.get('[data-testid="send-amount-feedback"]').text()).toMatch(
      /greater than zero|positive/iu,
    );
  });

  it("marks a blank amount as required and exposes field feedback after interaction", async () => {
    const wrapper = mountView();
    await flushPromises();
    const input = amountInput(wrapper);

    expect(input.attributes("required")).toBeDefined();
    expect(input.attributes("aria-required")).toBe("true");
    await input.trigger("blur");

    expect(input.attributes("aria-invalid")).toBe("true");
    expect(input.attributes("aria-describedby")).toBe("send-amount-feedback");
    expect(wrapper.get('[data-testid="send-amount-feedback"]').text()).toMatch(
      /greater than zero|positive/iu,
    );
  });

  it("compares high-precision balances without Number coercion", async () => {
    fetchAccountAssetsMock.mockResolvedValueOnce({
      items: [
        {
          asset: ASSET_DEFINITION_ID,
          account_id: alice.accountId,
          scope: "global",
          quantity: HIGH_PRECISION_BALANCE,
        },
      ],
      nextCursor: null,
    });
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue(HIGH_PRECISION_EXCESS);

    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    expect(amountInput(wrapper).attributes("aria-invalid")).toBe("true");
    expect(wrapper.get('[data-testid="send-amount-feedback"]').text()).toMatch(
      /exceeds|available balance/iu,
    );
  });

  it("allows the exact loaded balance and preserves the canonical literal", async () => {
    const canonicalQuantity = `1.${"0".repeat(27)}1`;
    fetchAccountAssetsMock.mockResolvedValue({
      items: [
        {
          asset: ASSET_DEFINITION_ID,
          account_id: alice.accountId,
          scope: "global",
          quantity: canonicalQuantity,
        },
      ],
      nextCursor: null,
    });
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue(canonicalQuantity);

    expect(reviewButton(wrapper).attributes("disabled")).toBeUndefined();
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(prepareAssetTransferMock).toHaveBeenCalledWith({
      toriiUrl: TORII_URL,
      chainId: CHAIN_ID,
      networkId: NETWORK_ID,
      networkPrefix: NETWORK_PREFIX,
      accountId: alice.accountId,
      destinationAccountId: "bob",
      assetDefinitionId: ASSET_DEFINITION_ID,
      quantity: canonicalQuantity,
    });
    expect(wrapper.text()).toContain(bob.accountId);
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();

    expect(confirmAssetTransferMock).toHaveBeenCalledWith({
      reviewToken: "review-1",
      expectedContext: {
        toriiUrl: TORII_URL,
        chainId: CHAIN_ID,
        networkId: NETWORK_ID,
        networkPrefix: NETWORK_PREFIX,
        accountId: alice.accountId,
      },
    });
  });

  it("blocks review when the active balance request fails", async () => {
    fetchAccountAssetsMock.mockRejectedValueOnce(
      new Error("Unable to load wallet balances."),
    );
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");

    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    expect(amountInput(wrapper).attributes("aria-invalid")).toBe("true");
    expect(wrapper.get('[data-testid="send-amount-feedback"]').text()).toMatch(
      /balance|unavailable|load/iu,
    );
    expect(prepareAssetTransferMock).not.toHaveBeenCalled();
  });

  it("does not offer a scoped balance through the global transfer flow", async () => {
    fetchAccountAssetsMock.mockResolvedValueOnce({
      items: [
        {
          account_id: alice.accountId,
          asset: ASSET_DEFINITION_ID,
          scope: "dataspace:7",
          quantity: "42",
        },
      ],
      nextCursor: null,
    });
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    expect(prepareAssetTransferMock).not.toHaveBeenCalled();
    wrapper.unmount();
  });

  it("blocks review when a successful response has no active holding", async () => {
    fetchAccountAssetsMock.mockResolvedValueOnce({
      items: [],
      nextCursor: null,
    });
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");

    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    expect(wrapper.get('[data-testid="send-amount-feedback"]').text()).toMatch(
      /balance|holding|available|assets/iu,
    );
  });

  it("discards a stale preparation after the wallet network context changes", async () => {
    let finish!: (review: ReturnType<typeof preparedReview>) => void;
    prepareAssetTransferMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(prepareAssetTransferMock).toHaveBeenCalledTimes(1);
    useSessionStore().updateConnection({ networkId: SECOND_NETWORK_ID });
    await flushPromises();
    finish(preparedReview());
    await flushPromises();
    expect(wrapper.find('[data-testid="send-confirm-button"]').exists()).toBe(
      false,
    );
    expect(confirmAssetTransferMock).not.toHaveBeenCalled();
    expect(cancelAssetTransferMock).toHaveBeenCalledWith({
      reviewToken: "review-1",
    });
  });

  it("shows loading recipient/fee feedback and uses a review-specific error before submission", async () => {
    let reject!: (error: Error) => void;
    prepareAssetTransferMock.mockReturnValueOnce(
      new Promise((_resolve, no) => {
        reject = no;
      }),
    );
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("unknown");
    await amountInput(wrapper).setValue("1");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Checking recipient and fee");
    reject(new Error("Recipient not found"));
    await flushPromises();
    expect(wrapper.text()).toContain("Payment review unavailable");
    expect(wrapper.text()).not.toContain("Transfer failed");
    expect(confirmAssetTransferMock).not.toHaveBeenCalled();
  });

  it("shows maximum fees and totals before confirmation and requires a second click when fees change", async () => {
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Maximum network fee");
    expect(wrapper.text()).toContain("Maximum total debit");
    const replacement = {
      ...preparedReview(),
      reviewToken: "review-2",
      maximumDebits: [
        { assetDefinitionId: ASSET_DEFINITION_ID, maximumAmount: "1.3" },
      ],
    };
    confirmAssetTransferMock.mockResolvedValueOnce({
      kind: "review_changed",
      review: replacement,
    });
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Network fee updated");
    expect(wrapper.text()).toContain("1.3");
    expect(confirmAssetTransferMock).toHaveBeenCalledTimes(1);
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    expect(confirmAssetTransferMock.mock.calls[1][0].reviewToken).toBe(
      "review-2",
    );
  });

  it("checks an uncertain payment by the same review token without preparing a new payment", async () => {
    confirmAssetTransferMock.mockResolvedValueOnce({
      kind: "pending",
      transactionHash: "ab".repeat(32),
    });
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Check payment status");
    expect(wrapper.text()).toContain(
      "Checking again will not send another payment",
    );
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    expect(prepareAssetTransferMock).toHaveBeenCalledTimes(1);
    expect(confirmAssetTransferMock.mock.calls[1][0].reviewToken).toBe(
      "review-1",
    );
  });

  it("recovers a submitted payment after remount without waiting for balances or renewing its review", async () => {
    confirmAssetTransferMock.mockResolvedValueOnce({
      kind: "pending",
      transactionHash: "ab".repeat(32),
    });
    const first = mountView();
    await flushPromises();
    await destinationInput(first).setValue("bob");
    await amountInput(first).setValue("1");
    await first.get("form").trigger("submit");
    await flushPromises();
    await first.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    first.unmount();

    let finishBalances!: (value: unknown) => void;
    fetchAccountAssetsMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finishBalances = resolve;
      }),
    );
    const expiredReview = {
      ...preparedReview(),
      reviewExpiresAtMs: Date.now() - 1000,
    };
    getPendingAssetTransferMock.mockResolvedValueOnce({
      review: expiredReview,
      transactionHash: "ab".repeat(32),
    });
    const restored = mountView();
    await flushPromises();
    expect(getPendingAssetTransferMock).toHaveBeenLastCalledWith(
      expiredReview.context,
    );
    expect(restored.text()).toContain("ab".repeat(32));
    expect(restored.get('[data-testid="send-confirm-button"]').text()).toBe(
      "Check payment status",
    );
    expect(
      restored.find('[data-testid="send-review-again-button"]').exists(),
    ).toBe(false);
    expect(restored.find("form").exists()).toBe(false);
    await restored.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    expect(confirmAssetTransferMock).toHaveBeenLastCalledWith({
      reviewToken: expiredReview.reviewToken,
      expectedContext: expiredReview.context,
    });
    expect(prepareAssetTransferMock).toHaveBeenCalledTimes(1);
    expect(confirmAssetTransferMock).toHaveBeenCalledTimes(2);
    expect(restored.text()).toContain("Transfer finalized");
    finishBalances({ items: [], nextCursor: null });
    await flushPromises();
    restored.unmount();
  });

  it("blocks a new review during pending recovery and ignores a late result from another network", async () => {
    let finishRecovery!: (value: unknown) => void;
    getPendingAssetTransferMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finishRecovery = resolve;
      }),
    );
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    await wrapper.get("form").trigger("submit");
    expect(prepareAssetTransferMock).not.toHaveBeenCalled();
    useSessionStore().updateConnection({ networkId: SECOND_NETWORK_ID });
    await flushPromises();
    finishRecovery({
      review: preparedReview(),
      transactionHash: "ab".repeat(32),
    });
    await flushPromises();
    expect(wrapper.text()).not.toContain("ab".repeat(32));
    expect(wrapper.find('[data-testid="send-confirm-button"]').exists()).toBe(
      false,
    );
    expect(getPendingAssetTransferMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        networkId: SECOND_NETWORK_ID,
      }),
    );
    wrapper.unmount();
  });

  it("keeps a failed pending lookup recoverable and blocks preparation until it succeeds", async () => {
    getPendingAssetTransferMock.mockRejectedValueOnce(
      new Error("Pending lookup unavailable"),
    );
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    expect(wrapper.text()).toContain("Payment confirmation unavailable");
    expect(reviewButton(wrapper).attributes("disabled")).toBeDefined();
    await wrapper.get("form").trigger("submit");
    expect(prepareAssetTransferMock).not.toHaveBeenCalled();
    getPendingAssetTransferMock.mockResolvedValueOnce({
      review: preparedReview(),
      transactionHash: "ab".repeat(32),
    });
    await wrapper.get('[data-testid="send-pending-retry"]').trigger("click");
    await flushPromises();
    expect(wrapper.get('[data-testid="send-confirm-button"]').text()).toBe(
      "Check payment status",
    );
    wrapper.unmount();
  });

  it("does not unlock a newer status check when an old network confirmation completes", async () => {
    const firstReview = preparedReview();
    const secondReview = {
      ...preparedReview(),
      reviewToken: "review-2",
      context: { ...firstReview.context, networkId: SECOND_NETWORK_ID },
    };
    getPendingAssetTransferMock.mockResolvedValueOnce({
      review: firstReview,
      transactionHash: "ab".repeat(32),
    });
    let finishOld!: (value: unknown) => void;
    let finishNew!: (value: unknown) => void;
    confirmAssetTransferMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finishOld = resolve;
      }),
    );
    confirmAssetTransferMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finishNew = resolve;
      }),
    );
    const wrapper = mountView();
    await flushPromises();
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    getPendingAssetTransferMock.mockResolvedValueOnce({
      review: secondReview,
      transactionHash: "cd".repeat(32),
    });
    useSessionStore().updateConnection({ networkId: SECOND_NETWORK_ID });
    await flushPromises();
    const check = wrapper.get('[data-testid="send-confirm-button"]');
    expect(check.attributes("disabled")).toBeUndefined();
    await check.trigger("click");
    finishOld({ kind: "pending", transactionHash: "ab".repeat(32) });
    await flushPromises();
    expect(check.attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("cd".repeat(32));
    expect(wrapper.text()).not.toContain("ab".repeat(32));
    finishNew({ kind: "pending", transactionHash: "cd".repeat(32) });
    await flushPromises();
    expect(check.attributes("disabled")).toBeUndefined();
    expect(confirmAssetTransferMock).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it("does not place a finalized receipt into a network selected while the success view is rendering", async () => {
    const wrapper = mountView();
    await flushPromises();
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    confirmAssetTransferMock.mockImplementationOnce(async () => {
      // Deliver the network change after the confirmation continuation starts,
      // while its switch from review to form is waiting for Vue's next frame.
      queueMicrotask(() =>
        queueMicrotask(() => {
          useSessionStore().updateConnection({ networkId: SECOND_NETWORK_ID });
        }),
      );
      return { kind: "finalized", result: finalizedResult() };
    });
    await wrapper.get('[data-testid="send-confirm-button"]').trigger("click");
    await flushPromises();
    expect(useSessionStore().connection.networkId).toBe(SECOND_NETWORK_ID);
    expect(wrapper.text()).not.toContain("Transfer finalized");
    expect(wrapper.text()).not.toContain("ab".repeat(32));
    wrapper.unmount();
  });

  it("clears the balance loading state when its account disappears during a read", async () => {
    let finishBalances!: (value: unknown) => void;
    fetchAccountAssetsMock.mockReturnValueOnce(
      new Promise((resolve) => {
        finishBalances = resolve;
      }),
    );
    const wrapper = mountView();
    await flushPromises();
    expect(wrapper.text()).toContain("Refreshing");
    useSessionStore().$patch({ accounts: [], activeAccountId: "" });
    await flushPromises();
    expect(wrapper.text()).not.toContain("Refreshing");
    finishBalances({ items: [], nextCursor: null });
    await flushPromises();
    expect(wrapper.text()).not.toContain("Refreshing");
    wrapper.unmount();
  });

  it("uses the canonical XOR holding when the default Taira asset preference is empty", async () => {
    const wrapper = mountView();
    useSessionStore().updateConnection({ assetDefinitionId: "" });
    await flushPromises();
    expect(wrapper.text()).toContain("42");
    expect(wrapper.text()).toContain("XOR");
    await destinationInput(wrapper).setValue("bob");
    await amountInput(wrapper).setValue("1");
    expect(reviewButton(wrapper).attributes("disabled")).toBeUndefined();
  });
});
