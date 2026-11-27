import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { AccountAddress } from "@iroha/iroha-js/browser";
import { createPinia, setActivePinia } from "pinia";
import ParliamentView from "@/views/ParliamentView.vue";
import { useSessionStore } from "@/stores/session";
import type { GovernanceCapabilitiesV1 } from "@/types/iroha";
import {
  GOVERNANCE_BODY_KEYS,
  GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
  GOVERNANCE_SUPPORTED_ROUTES,
} from "../electron/governanceCapabilities";

const getGovernanceCapabilitiesMock = vi.fn();
const TORII_URL = "https://torii.example";
const NETWORK_ID =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
const SECOND_NETWORK_ID =
  "hash:59121A39E8EADD78D47F29F8E0DC978971ADA23E08D595D5AE24933768B5EAF1#7396";
const NETWORK_PREFIX = 369;

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  getGovernanceCapabilities: (input: unknown) =>
    getGovernanceCapabilitiesMock(input),
}));

const publicKeyHex =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const accountId = AccountAddress.fromAccount({
  publicKey: Uint8Array.from(publicKeyHex.match(/.{2}/gu) ?? [], (part) =>
    Number.parseInt(part, 16),
  ),
  algorithm: "ed25519",
}).toI105(NETWORK_PREFIX);
const account = {
  displayName: "Alice",
  domain: "default",
  accountId,
  publicKeyHex,
  signingAlgorithm: "ed25519",
  hasStoredSecret: true,
  localOnly: false,
};

const capabilities = (
  networkId = NETWORK_ID,
  currentHeight = "1234",
  networkPrefix = NETWORK_PREFIX,
): GovernanceCapabilitiesV1 => ({
  schema: "iroha.governance.capabilities.v1",
  version: 1,
  networkId,
  currentHeight,
  networkPrefix,
  abiVersion: 1,
  dataModelVersion: 4,
  proposalBackedReferendumBallotsSupported: false,
  standalonePlainBallotsSupported: false,
  standaloneZkBallotsSupported: false,
  citizenshipAssetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  citizenshipBondAmount: "1",
  citizenshipEscrowAccount: accountId,
  votingAssetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  minBondAmount: "10",
  bondEscrowAccount: accountId,
  minEnactmentDelay: "20",
  invitationPhaseBlocks: "11",
  targetBodySizes: Object.fromEntries(
    GOVERNANCE_BODY_KEYS.map((body) => [body, "3"]),
  ) as GovernanceCapabilitiesV1["targetBodySizes"],
  supportedProposalKinds: [...GOVERNANCE_SUPPORTED_PROPOSAL_KINDS],
  supportedRoutes: [...GOVERNANCE_SUPPORTED_ROUTES],
});

describe("ParliamentView", () => {
  beforeEach(() => {
    localStorage.clear();
    getGovernanceCapabilitiesMock.mockReset();
    getGovernanceCapabilitiesMock.mockResolvedValue(capabilities());
    setActivePinia(createPinia());
  });

  const mountView = () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        toriiUrl: TORII_URL,
        chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
        networkId: NETWORK_ID,
        assetDefinitionId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        networkPrefix: NETWORK_PREFIX,
      },
      accounts: [account],
      activeAccountId: account.accountId,
    });
    return {
      wrapper: mount(ParliamentView, { global: { plugins: [pinia] } }),
      session,
    };
  };

  it("requests and renders the authenticated current governance contract", async () => {
    const { wrapper } = mountView();
    await flushPromises();

    expect(getGovernanceCapabilitiesMock).toHaveBeenCalledWith({
      toriiUrl: TORII_URL,
      networkId: NETWORK_ID,
      networkPrefix: NETWORK_PREFIX,
      accountId,
    });
    expect(wrapper.text()).toContain("Contract verified");
    expect(wrapper.text()).toContain(NETWORK_ID);
    expect(wrapper.text()).toContain("1234");
    expect(wrapper.text()).toContain("Governance");
    expect(wrapper.text()).not.toContain("PARLIAMENT_ATTEMPT_TIMED_OVN_V1");
    expect(wrapper.text()).not.toContain("TIMED_OVN_TLE_THRESHOLD_BLS_V1");
    expect(wrapper.text()).toContain("RUNTIME_UPGRADE");
    expect(wrapper.text()).toContain("/v1/gov/capabilities");
    expect(wrapper.text()).toContain("11 blocks");
  });

  it("fails closed when Torii reports a different NetworkId", async () => {
    getGovernanceCapabilitiesMock.mockResolvedValueOnce(
      capabilities(SECOND_NETWORK_ID),
    );

    const { wrapper } = mountView();
    await flushPromises();

    expect(wrapper.text()).toContain(
      "Governance NetworkId does not match the active wallet connection.",
    );
    expect(wrapper.text()).not.toContain("Contract verified");
    expect(wrapper.text()).not.toContain(SECOND_NETWORK_ID);
  });

  it("fails closed when Torii reports a different I105 network prefix", async () => {
    getGovernanceCapabilitiesMock.mockResolvedValueOnce(
      capabilities(NETWORK_ID, "1234", 42),
    );

    const { wrapper } = mountView();
    await flushPromises();

    expect(wrapper.text()).toContain("Active session context mismatch");
    expect(wrapper.text()).not.toContain("Contract verified");
    expect(wrapper.text()).not.toContain("1234");
  });

  it("surfaces authenticated capability errors", async () => {
    getGovernanceCapabilitiesMock.mockRejectedValueOnce(
      new Error("governance capabilities unavailable"),
    );

    const { wrapper } = mountView();
    await flushPromises();

    expect(wrapper.text()).toContain("governance capabilities unavailable");
    expect(wrapper.text()).not.toContain("Contract verified");
  });

  it("clears loaded capabilities while a replacement network read is pending", async () => {
    let resolveReplacement!: (value: GovernanceCapabilitiesV1) => void;
    getGovernanceCapabilitiesMock
      .mockReset()
      .mockResolvedValueOnce(capabilities(NETWORK_ID, "1234"))
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveReplacement = resolve;
        }),
      );

    const { wrapper, session } = mountView();
    await flushPromises();
    expect(wrapper.text()).toContain("Contract verified");
    expect(wrapper.text()).toContain("1234");

    session.updateConnection({ networkId: SECOND_NETWORK_ID });
    await flushPromises();

    expect(wrapper.text()).not.toContain("Contract verified");
    expect(wrapper.text()).not.toContain(NETWORK_ID);
    expect(wrapper.text()).not.toContain("1234");

    resolveReplacement(capabilities(SECOND_NETWORK_ID, "2000"));
    await flushPromises();
  });

  it("ignores a stale capability response after the active network changes", async () => {
    let resolveOld!: (value: GovernanceCapabilitiesV1) => void;
    getGovernanceCapabilitiesMock
      .mockReset()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
      )
      .mockResolvedValueOnce(capabilities(SECOND_NETWORK_ID, "2000"));

    const { wrapper, session } = mountView();
    await flushPromises();
    session.updateConnection({ networkId: SECOND_NETWORK_ID });
    await flushPromises();

    expect(getGovernanceCapabilitiesMock).toHaveBeenLastCalledWith({
      toriiUrl: TORII_URL,
      networkId: SECOND_NETWORK_ID,
      networkPrefix: NETWORK_PREFIX,
      accountId,
    });
    expect(wrapper.text()).toContain(SECOND_NETWORK_ID);
    expect(wrapper.text()).toContain("2000");

    resolveOld(capabilities(NETWORK_ID, "9999"));
    await flushPromises();

    expect(wrapper.text()).toContain(SECOND_NETWORK_ID);
    expect(wrapper.text()).toContain("2000");
    expect(wrapper.text()).not.toContain("9999");
    expect(wrapper.text()).not.toContain(NETWORK_ID);
  });
});
