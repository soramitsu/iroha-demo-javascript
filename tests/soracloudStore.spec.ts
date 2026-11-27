import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import {
  getSoraCloudHfLeaseStatus,
  joinSoraCloudHfLease,
  leaveSoraCloudHfLease,
  renewSoraCloudHfLease,
} from "@/services/iroha";
import {
  SORACLOUD_STORAGE_KEY,
  useSoraCloudStore,
  type SoraCloudHfLeaseJoinInput,
  type SoraCloudHfLeaseReadInput,
} from "@/stores/soracloud";
import type { SoraCloudHfLeaseStatusResponseView } from "@/types/iroha";

vi.mock("@/services/iroha", () => ({
  getSoraCloudHfLeaseStatus: vi.fn(),
  joinSoraCloudHfLease: vi.fn(),
  leaveSoraCloudHfLease: vi.fn(),
  renewSoraCloudHfLease: vi.fn(),
}));

const REVISION = "0123456789abcdef0123456789abcdef01234567";
const readInput = (overrides = {}): SoraCloudHfLeaseReadInput => ({
  toriiUrl: "https://taira.sora.org",
  networkId:
    "hash:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA1#0000",
  networkPrefix: 369,
  accountId: "testu4soracloudwallet",
  repoId: "openai/gpt-oss",
  revision: REVISION,
  storageClass: "warm",
  leaseTermMs: 604_800_000,
  ...overrides,
});

const joinInput = (overrides = {}): SoraCloudHfLeaseJoinInput => ({
  ...readInput(),
  chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
  serviceName: "gpt_oss_service",
  apartmentName: null,
  leaseAssetDefinitionId: "61CtjvNd9T3THAR65GsMVHr82Bjc",
  baseFee: "1",
  ...overrides,
});

const status = (accountId = readInput().accountId) =>
  ({
    schema_version: 1,
    source: {
      schema_version: 1,
      source_id:
        "hash:1111111111111111111111111111111111111111111111111111111111111111#0000",
      repo_id: "openai/gpt-oss",
      resolved_revision: REVISION,
      created_at_ms: 1,
      updated_at_ms: 1,
    },
    pool: null,
    member: accountId
      ? {
          schema_version: 1,
          pool_id:
            "hash:2111111111111111111111111111111111111111111111111111111111111111#0000",
          source_id:
            "hash:1111111111111111111111111111111111111111111111111111111111111111#0000",
          account_id: accountId,
          status: { status: "Active", value: null },
          joined_at_ms: 1,
          updated_at_ms: 1,
          total_paid: "1",
          total_refunded: "0",
          last_charge: "1",
          service_bindings: ["gpt_oss_service"],
          apartment_bindings: [],
        }
      : null,
    latest_audit_event: null,
    audit_event_count: 0,
    storage_base_fee: "0",
  }) as SoraCloudHfLeaseStatusResponseView;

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

describe("SoraCloud lease store", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(getSoraCloudHfLeaseStatus).mockResolvedValue(status());
    vi.mocked(joinSoraCloudHfLease).mockResolvedValue(submission);
  });

  it("discards the retired local deployment cache on hydrate", () => {
    localStorage.setItem(SORACLOUD_STORAGE_KEY, "legacy-deployments");
    const store = useSoraCloudStore();
    store.hydrate();
    expect(store.hydrated).toBe(true);
    expect(localStorage.getItem(SORACLOUD_STORAGE_KEY)).toBeNull();
  });

  it("loads only the exact authenticated lease selector", async () => {
    const store = useSoraCloudStore();
    const input = readInput();
    await store.refreshLeaseStatus(input);
    expect(getSoraCloudHfLeaseStatus).toHaveBeenCalledWith(readInput());
    expect(store.status?.source.repo_id).toBe("openai/gpt-oss");
    expect(store.error).toBe("");
  });

  it("drops a stale status response when lease coordinates change", async () => {
    let resolveFirst!: (value: SoraCloudHfLeaseStatusResponseView) => void;
    vi.mocked(getSoraCloudHfLeaseStatus)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockResolvedValueOnce(status("testu4newwallet"));
    const store = useSoraCloudStore();
    const first = store.refreshLeaseStatus(readInput());
    const secondInput = readInput({ accountId: "testu4newwallet" });
    await store.refreshLeaseStatus(secondInput);
    resolveFirst(status());
    await first;
    expect(store.status?.member?.account_id).toBe("testu4newwallet");
  });

  it("joins with both stable chainId and exact NetworkId, then refreshes", async () => {
    const store = useSoraCloudStore();
    const input = joinInput();
    const result = await store.joinLease(input);
    expect(joinSoraCloudHfLease).toHaveBeenCalledWith(input);
    expect(getSoraCloudHfLeaseStatus).toHaveBeenCalledWith(readInput());
    expect(result).toEqual(submission);
    expect(store.lastMutation).toEqual(submission);
    expect(store.mutationError).toBe("");
  });

  it("rejects aliases and mutable revisions before calling the bridge", async () => {
    const store = useSoraCloudStore();
    await expect(
      store.joinLease(
        joinInput({
          revision: "main",
          leaseAssetDefinitionId: "xor#universal",
        }),
      ),
    ).rejects.toThrow(/revision|asset definition/);
    expect(joinSoraCloudHfLease).not.toHaveBeenCalled();
  });

  it("keeps leave and renew fail-closed until typed SDK codecs exist", async () => {
    const store = useSoraCloudStore();
    await expect(
      store.leaveLease({
        ...readInput(),
        chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
        serviceName: "gpt_oss_service",
        apartmentName: null,
      }),
    ).rejects.toThrow(/no typed HF lease leave\/renew provenance/);
    await expect(store.renewLease(joinInput())).rejects.toThrow(
      /no typed HF lease leave\/renew provenance/,
    );
    expect(leaveSoraCloudHfLease).not.toHaveBeenCalled();
    expect(renewSoraCloudHfLease).not.toHaveBeenCalled();
  });
});
