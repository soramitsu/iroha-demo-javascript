import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import SoraCloudView from "@/views/SoraCloudView.vue";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";
import {
  getSoraCloudHfLeaseStatus,
  joinSoraCloudHfLease,
  leaveSoraCloudHfLease,
  renewSoraCloudHfLease,
} from "@/services/iroha";
import type {
  EndpointInspection,
  EndpointFeatureMap,
} from "@/types/endpointInspection";
import type { SoraCloudHfLeaseStatusResponseView } from "@/types/iroha";

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  getSoraCloudHfLeaseStatus: vi.fn(),
  joinSoraCloudHfLease: vi.fn(),
  leaveSoraCloudHfLease: vi.fn(),
  renewSoraCloudHfLease: vi.fn(),
}));

const REVISION = "0123456789abcdef0123456789abcdef01234567";
const ACCOUNT_ID = "testu4soracloudwallet";
const ASSET_ID = "61CtjvNd9T3THAR65GsMVHr82Bjc";
const NETWORK_ID =
  "hash:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA1#0000";

const status = (): SoraCloudHfLeaseStatusResponseView => ({
  schema_version: 1,
  source: {
    schema_version: 1,
    source_id:
      "hash:1111111111111111111111111111111111111111111111111111111111111111#0000",
    repo_id: "openai/gpt-oss",
    resolved_revision: REVISION,
    created_at_ms: 1_760_000_000_000,
    updated_at_ms: 1_760_000_001_000,
  },
  pool: {
    schema_version: 1,
    pool_id:
      "hash:2111111111111111111111111111111111111111111111111111111111111111#0000",
    source_id:
      "hash:1111111111111111111111111111111111111111111111111111111111111111#0000",
    storage_class: "warm",
    lease_asset_definition_id: ASSET_ID,
    base_fee: "1",
    lease_term_ms: 604_800_000,
    window_started_at_ms: 1_760_000_000_000,
    window_expires_at_ms: 1_760_604_800_000,
    active_member_count: 1,
    status: { status: "Active", value: null },
    queued_next_window: null,
  },
  member: {
    schema_version: 1,
    pool_id:
      "hash:2111111111111111111111111111111111111111111111111111111111111111#0000",
    source_id:
      "hash:1111111111111111111111111111111111111111111111111111111111111111#0000",
    account_id: ACCOUNT_ID,
    status: { status: "Active", value: null },
    joined_at_ms: 1_760_000_000_000,
    updated_at_ms: 1_760_000_001_000,
    total_paid: "1",
    total_refunded: "0",
    last_charge: "1",
    service_bindings: ["gpt_oss_service"],
    apartment_bindings: [],
  },
  latest_audit_event: {
    schema_version: 1,
    sequence: 1,
    action: { action: "Join", value: null },
    pool_id:
      "hash:2111111111111111111111111111111111111111111111111111111111111111#0000",
    source_id:
      "hash:1111111111111111111111111111111111111111111111111111111111111111#0000",
    account_id: ACCOUNT_ID,
    occurred_at_ms: 1_760_000_001_000,
    active_member_count: 1,
    charged: "1",
    refunded: "0",
    lease_expires_at_ms: 1_760_604_800_000,
    service_name: "gpt_oss_service",
    apartment_name: null,
  },
  audit_event_count: 1,
  storage_base_fee: "1",
});

const submission = {
  hash: "ab".repeat(32),
  finality: {
    status: "finalized" as const,
    transactionHash: "ab".repeat(32),
    blockHeight: 42,
    blockHash: "cd".repeat(32),
    finalizedBlockHeight: 42,
  },
};

const endpointInspection = (writeAllowed: boolean): EndpointInspection => ({
  schema: "iroha.wallet.endpoint-inspection.v1",
  toriiUrl: "https://taira.sora.org",
  expected: {
    chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
    networkId: NETWORK_ID,
    networkPrefix: 369,
  },
  observed: {
    chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
    networkId: NETWORK_ID,
    networkPrefix: 369,
  },
  identityStatus: writeAllowed ? "matched" : "mismatched",
  accessMode: writeAllowed ? "read-write" : "read-only",
  checkedAtMs: Date.now(),
  evidence: [],
  features: {} as EndpointFeatureMap,
  diagnostic: {
    code: writeAllowed
      ? "endpoint_identity_matched"
      : "endpoint_identity_mismatch",
    message: writeAllowed
      ? "Endpoint identity matched."
      : "Endpoint identity does not match this wallet.",
  },
});

const mountView = (writeAllowed = true) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const session = useSessionStore();
  session.$patch({
    hydrated: true,
    connection: {
      toriiUrl: "https://taira.sora.org",
      chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
      networkId: NETWORK_ID,
      networkPrefix: 369,
      assetDefinitionId: ASSET_ID,
    },
    accounts: [
      {
        displayName: "SoraCloud tester",
        domain: "default",
        accountId: ACCOUNT_ID,
        publicKeyHex: "11".repeat(32),
        signingAlgorithm: "ed25519",
        hasStoredSecret: true,
        localOnly: false,
      },
    ],
    activeAccountId: ACCOUNT_ID,
  });
  useEndpointStore().adoptInspection(endpointInspection(writeAllowed));
  const header = document.createElement("div");
  header.id = "route-header-actions";
  document.body.append(header);
  return mount(SoraCloudView, { global: { plugins: [pinia] } });
};

const fillLease = async (wrapper: ReturnType<typeof mount>) => {
  await wrapper
    .get('[data-testid="soracloud-repo"]')
    .setValue("openai/gpt-oss");
  await wrapper.get('[data-testid="soracloud-revision"]').setValue(REVISION);
  await wrapper
    .get('[data-testid="soracloud-service"]')
    .setValue("gpt_oss_service");
  await wrapper.get('[data-testid="soracloud-fee"]').setValue("1");
};

describe("SoraCloudView current lease surface", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(getSoraCloudHfLeaseStatus).mockResolvedValue(status());
    vi.mocked(joinSoraCloudHfLease).mockResolvedValue(submission);
  });

  it("shows only the four current HF lease routes", () => {
    const wrapper = mountView();
    const text = wrapper.text();
    expect(text).toContain("/v1/soracloud/hf/lease/status");
    expect(text).toContain("/v1/soracloud/hf/lease/join");
    expect(text).toContain("/v1/soracloud/hf/lease/leave");
    expect(text).toContain("/v1/soracloud/hf/lease/renew");
    expect(text).not.toContain("/v1/soracloud/status");
    expect(text).not.toContain("/v1/soracloud/hf/deploy");
    expect(text).not.toContain("Reconcile");
  });

  it("shows leave and renew as unavailable for the exact SDK reason", () => {
    const wrapper = mountView();
    const buttons = wrapper.findAll("button");
    expect(
      buttons
        .find((button) => button.text() === "Leave")
        ?.attributes("disabled"),
    ).toBeDefined();
    expect(
      buttons
        .find((button) => button.text() === "Renew")
        ?.attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.text()).toContain(
      "no typed HF lease leave/renew provenance and instruction codecs",
    );
    expect(leaveSoraCloudHfLease).not.toHaveBeenCalled();
    expect(renewSoraCloudHfLease).not.toHaveBeenCalled();
  });

  it("reads and renders the exact authoritative lease", async () => {
    const wrapper = mountView();
    await fillLease(wrapper);
    await wrapper.get(".soracloud-form button[type='button']").trigger("click");
    await flushPromises();
    expect(getSoraCloudHfLeaseStatus).toHaveBeenCalledWith({
      toriiUrl: "https://taira.sora.org",
      networkId: NETWORK_ID,
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
      repoId: "openai/gpt-oss",
      revision: REVISION,
      storageClass: "warm",
      leaseTermMs: 604_800_000,
    });
    expect(wrapper.text()).toContain("Wallet membership");
    expect(wrapper.text()).toContain("gpt_oss_service");
    expect(wrapper.text()).toContain("Join");
  });

  it("joins with stable chainId and exact NetworkId", async () => {
    const wrapper = mountView();
    await fillLease(wrapper);
    expect(
      wrapper.get('[data-testid="soracloud-join"]').attributes("disabled"),
    ).toBeUndefined();
    await wrapper.get(".soracloud-form").trigger("submit");
    await flushPromises();
    expect(joinSoraCloudHfLease).toHaveBeenCalledWith({
      toriiUrl: "https://taira.sora.org",
      chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
      networkId: NETWORK_ID,
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
      repoId: "openai/gpt-oss",
      revision: REVISION,
      serviceName: "gpt_oss_service",
      apartmentName: null,
      storageClass: "warm",
      leaseTermMs: 604_800_000,
      leaseAssetDefinitionId: ASSET_ID,
      baseFee: "1",
    });
    expect(wrapper.text()).toContain("Join finalized");
    expect(wrapper.text()).toContain("block 42");
  });

  it("blocks join when endpoint identity is read-only", async () => {
    const wrapper = mountView(false);
    await fillLease(wrapper);
    expect(
      wrapper.get('[data-testid="soracloud-join"]').attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.text()).toContain(
      "Endpoint identity does not match this wallet.",
    );
    expect(joinSoraCloudHfLease).not.toHaveBeenCalled();
  });
});
