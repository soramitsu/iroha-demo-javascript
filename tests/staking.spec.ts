import { describe, expect, it } from "vitest";
import type { NexusLifecycleView } from "@/types/iroha";
import {
  calculateRewardApyEstimate,
  chooseDefaultDataspaceId,
  compareDecimalStrings,
  collectDataspaceOptions,
  extractValidatorCommissionBps,
  hasClaimableRewards,
  pickDefaultValidator,
  readValidatorEndpoint,
  resolveLaneForDataspace,
  resolveRewardEpochSpan,
  sumRewardAmounts,
  sumStakeShares,
} from "@/utils/staking";

const LIFECYCLE_CATALOG_HASH =
  "hash:59121A39E8EADD78D47F29F8E0DC978971ADA23E08D595D5AE24933768B5EAF1#7396";
const LIFECYCLE_INCARNATION_ROOT =
  "hash:C2EC402EDAC329D36F7BF97859AE1CFA335439EF0B73354DAB8162CF139CE14D#ED0D";
const LIFECYCLE_INCARNATIONS = [
  "hash:B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3#F840",
  "hash:C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3#064B",
  "hash:D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5#A393",
] as const;

const lifecycleLane = (
  id: number,
  dataspace_id: string,
  alias = `Lane ${id}`,
): NexusLifecycleView["lanes"][number] => ({
  id,
  shard_id: null,
  dataspace_id,
  alias,
  description: "",
  visibility: "public",
  lane_type: "default_public",
  governance: null,
  settlement: "xor",
  storage: "full_replica",
  proof_scheme: "merkle_sha256",
  manifest_policy: "strict",
  confidential_compute: null,
  scheduler: null,
  settlement_buffer: null,
  metadata: {},
});

const lifecycleFixture = (
  lanes: NexusLifecycleView["lanes"],
): NexusLifecycleView => {
  if (!lanes.length) {
    throw new Error("Lifecycle fixtures require at least one active lane.");
  }
  const orderedLanes = [...lanes].sort((left, right) => left.id - right.id);
  return {
    version: 1,
    lane_count: orderedLanes.at(-1)!.id + 1,
    lanes: orderedLanes,
    catalog_hash: LIFECYCLE_CATALOG_HASH,
    incarnations: orderedLanes.map((lane, index) => ({
      lane_id: lane.id,
      incarnation:
        LIFECYCLE_INCARNATIONS[index % LIFECYCLE_INCARNATIONS.length],
    })),
    incarnation_root: LIFECYCLE_INCARNATION_ROOT,
  };
};

describe("staking utilities", () => {
  it("collects dataspaces from the current Nexus lifecycle catalog", () => {
    const options = collectDataspaceOptions(
      lifecycleFixture([
        lifecycleLane(1, "1", "Core"),
        lifecycleLane(3, "2", "Public Lane A"),
        lifecycleLane(9, "2", "Public Lane B"),
      ]),
    );

    expect(options.map((option) => option.dataspaceId)).toEqual(["1", "2"]);
    expect(options[1].lanes.map((lane) => lane.laneId)).toEqual([3, 9]);
    expect(options[1].totalValidators).toBe(0);

    const defaultDataspace = chooseDefaultDataspaceId(options, null);
    expect(defaultDataspace).toBe("1");

    const lane = resolveLaneForDataspace(options, "2");
    expect(lane?.laneId).toBe(3);
    expect(lane?.alias).toBe("Public Lane A");
  });

  it("prefers existing validator selection and falls back to active", () => {
    const validators = [
      {
        validator: "validator-1",
        status: { type: "PendingActivation" },
      },
      {
        validator: "validator-2",
        status: { type: "Active" },
      },
    ] as any;

    expect(pickDefaultValidator(validators, "validator-1")).toBe("validator-1");
    expect(pickDefaultValidator(validators, "")).toBe("validator-2");
  });

  it("returns no options when the lifecycle is unavailable", () => {
    const options = collectDataspaceOptions(null);

    expect(options).toEqual([]);
  });

  it("keeps large dataspace identifiers exact while sorting and selecting", () => {
    const options = collectDataspaceOptions(
      lifecycleFixture([
        lifecycleLane(1, "2"),
        lifecycleLane(2, "10"),
        lifecycleLane(3, "6647857470246403404"),
      ]),
    );

    expect(options.map((option) => option.dataspaceId)).toEqual([
      "2",
      "10",
      "6647857470246403404",
    ]);
    expect(chooseDefaultDataspaceId(options, "6647857470246403404")).toBe(
      "6647857470246403404",
    );
    expect(
      resolveLaneForDataspace(options, "6647857470246403404")?.laneId,
    ).toBe(3);
  });

  it("compares decimal strings without floating precision issues", () => {
    expect(compareDecimalStrings("1.200", "1.2")).toBe(0);
    expect(compareDecimalStrings("10", "2.99")).toBe(1);
    expect(compareDecimalStrings("0.099", "0.1")).toBe(-1);
    expect(compareDecimalStrings("0003.000", "3")).toBe(0);

    expect(() => compareDecimalStrings("3e2", "300")).toThrow(
      "decimal numeric string",
    );
  });

  it("detects whether rewards include a positive claimable amount", () => {
    expect(hasClaimableRewards([])).toBe(false);
    expect(
      hasClaimableRewards([
        {
          amount: "0",
        } as any,
        {
          amount: "0.000",
        } as any,
      ]),
    ).toBe(false);
    expect(
      hasClaimableRewards([
        {
          amount: "0",
        } as any,
        {
          amount: "0.0100",
        } as any,
      ]),
    ).toBe(true);
    expect(
      hasClaimableRewards([
        {
          amount: "not-a-number",
        } as any,
      ]),
    ).toBe(false);
  });

  it("summarizes bonded stake, rewards, and epoch spans for APY estimates", () => {
    const shares = [
      { bonded: "10.5" },
      { bonded: "2" },
      { bonded: "not-a-number" },
    ] as any;
    const rewards = [
      {
        amount: "1.5",
        last_claimed_epoch: 4,
        pending_through_epoch: 6,
      },
      {
        amount: "0.5",
        last_claimed_epoch: 5,
        pending_through_epoch: 7,
      },
    ] as any;

    expect(sumStakeShares(shares)).toBe(12.5);
    expect(sumRewardAmounts(rewards)).toBe(2);
    expect(resolveRewardEpochSpan(rewards)).toBe(3);

    expect(
      calculateRewardApyEstimate({
        rewards,
        bondedAmount: "100",
        epochDurationHours: 24,
      })?.apyPercent,
    ).toBeCloseTo(243.333, 3);
  });

  it("returns null APY estimates when observed reward data is incomplete", () => {
    expect(
      calculateRewardApyEstimate({
        rewards: [],
        bondedAmount: "100",
        epochDurationHours: 24,
      }),
    ).toBeNull();
    expect(
      calculateRewardApyEstimate({
        rewards: [
          {
            amount: "1",
            last_claimed_epoch: 1,
            pending_through_epoch: 2,
          } as any,
        ],
        bondedAmount: "0",
        epochDurationHours: 24,
      }),
    ).toBeNull();
    expect(
      calculateRewardApyEstimate({
        rewards: [
          {
            amount: "1",
            last_claimed_epoch: 1,
            pending_through_epoch: 2,
          } as any,
        ],
        bondedAmount: "100",
        epochDurationHours: 0,
      }),
    ).toBeNull();
  });

  it("reads validator operator metadata for fee commission and endpoint", () => {
    expect(
      extractValidatorCommissionBps({
        commission_bps: 250,
      }),
    ).toBe(250);
    expect(
      extractValidatorCommissionBps({
        commission_bps: 10_001,
      }),
    ).toBeNull();
    expect(
      readValidatorEndpoint({
        endpoint: "https://validator.example",
      }),
    ).toBe("https://validator.example");
  });

  it("rejects compatibility aliases and non-canonical validator metadata", () => {
    for (const metadata of [
      { commissionBps: 250 },
      { commission_percent: 2.5 },
      { commissionPercent: 2.5 },
      { commission_bps: "250" },
    ]) {
      expect(extractValidatorCommissionBps(metadata)).toBeNull();
    }

    for (const metadata of [
      { rpc_url: "https://validator.example" },
      { rpcUrl: "https://validator.example" },
      { p2p_endpoint: "https://validator.example" },
      { p2pEndpoint: "https://validator.example" },
      { endpoint: " https://validator.example " },
      { endpoint: 42 },
    ]) {
      expect(readValidatorEndpoint(metadata)).toBe("");
    }
  });
});
