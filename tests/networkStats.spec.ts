import { describe, expect, it } from "vitest";
import {
  extractGovernanceStats,
  extractRuntimeStatsFromExplorerMetrics,
  normalizeExplorerAssetDefinitionEconometricsPayload,
  normalizeExplorerAssetDefinitionSnapshotPayload,
} from "../electron/networkStats";

const XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const ACCOUNT_ID =
  "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";

describe("network stats helpers", () => {
  it("normalizes explorer asset definition snapshot payloads", () => {
    const snapshot = normalizeExplorerAssetDefinitionSnapshotPayload({
      definition_id: XOR_ASSET_DEFINITION_ID,
      computed_at_ms: 1710000000000,
      holders_total: 42,
      total_supply: "1234567.89",
      top_holders: [
        {
          account_id: ACCOUNT_ID,
          balance: "1000000",
        },
      ],
      distribution: {
        gini: 0.73,
        hhi: 0.19,
        theil: 1.4,
        entropy: 0.88,
        entropy_normalized: 0.61,
        nakamoto_33: 1,
        nakamoto_51: 2,
        nakamoto_67: 4,
        top1: 0.42,
        top5: 0.77,
        top10: 0.91,
        median: "7",
        p90: "300",
        p99: "9000",
        lorenz: [
          {
            population: 0.5,
            share: 0.1,
          },
        ],
      },
    });

    expect(snapshot).toEqual({
      definitionId: XOR_ASSET_DEFINITION_ID,
      computedAtMs: 1710000000000,
      holdersTotal: 42,
      totalSupply: "1234567.89",
      topHolders: [
        {
          accountId: ACCOUNT_ID,
          balance: "1000000",
        },
      ],
      distribution: {
        gini: 0.73,
        hhi: 0.19,
        theil: 1.4,
        entropy: 0.88,
        entropyNormalized: 0.61,
        nakamoto33: 1,
        nakamoto51: 2,
        nakamoto67: 4,
        top1: 0.42,
        top5: 0.77,
        top10: 0.91,
        median: "7",
        p90: "300",
        p99: "9000",
        lorenz: [
          {
            population: 0.5,
            share: 0.1,
          },
        ],
      },
    });
  });

  it("normalizes explorer econometrics payloads", () => {
    const econometrics = normalizeExplorerAssetDefinitionEconometricsPayload({
      definition_id: XOR_ASSET_DEFINITION_ID,
      computed_at_ms: 1710000000000,
      velocity_windows: [
        {
          key: "24h",
          start_ms: 1710000000000,
          end_ms: 1710086400000,
          transfers: 33,
          unique_senders: 9,
          unique_receivers: 12,
          amount: "2048",
        },
      ],
      issuance_windows: [
        {
          key: "24h",
          start_ms: 1710000000000,
          end_ms: 1710086400000,
          mint_count: 2,
          burn_count: 1,
          minted: "12",
          burned: "5",
          net: "7",
        },
      ],
      issuance_series: [
        {
          bucket_start_ms: 1710000000000,
          minted: "3",
          burned: "1",
          net: "2",
        },
      ],
    });

    expect(econometrics).toEqual({
      definitionId: XOR_ASSET_DEFINITION_ID,
      computedAtMs: 1710000000000,
      velocityWindows: [
        {
          key: "24h",
          startMs: 1710000000000,
          endMs: 1710086400000,
          transfers: 33,
          uniqueSenders: 9,
          uniqueReceivers: 12,
          amount: "2048",
        },
      ],
      issuanceWindows: [
        {
          key: "24h",
          startMs: 1710000000000,
          endMs: 1710086400000,
          mintCount: 2,
          burnCount: 1,
          minted: "12",
          burned: "5",
          net: "7",
        },
      ],
      issuanceSeries: [
        {
          bucketStartMs: 1710000000000,
          minted: "3",
          burned: "1",
          net: "2",
        },
      ],
    });
  });

  it("rejects legacy identifiers, response extras, and numeric coercions", () => {
    expect(() =>
      normalizeExplorerAssetDefinitionSnapshotPayload({
        definition_id: "xor#universal",
        computed_at_ms: 1,
        holders_total: 0,
        total_supply: "0",
        top_holders: [],
        distribution: {
          gini: 0,
          hhi: 0,
          theil: 0,
          entropy: 0,
          entropy_normalized: 0,
          nakamoto_33: 0,
          nakamoto_51: 0,
          nakamoto_67: 0,
          top1: 0,
          top5: 0,
          top10: 0,
          median: null,
          p90: null,
          p99: null,
          lorenz: [],
        },
      }),
    ).toThrow("canonical Base58 asset definition ID");

    expect(() =>
      normalizeExplorerAssetDefinitionEconometricsPayload({
        definition_id: XOR_ASSET_DEFINITION_ID,
        computed_at_ms: "1",
        velocity_windows: [],
        issuance_windows: [],
        issuance_series: [],
      }),
    ).toThrow("JSON number");
  });

  it("uses public explorer telemetry without operator Sumeragi access", () => {
    const runtime = extractRuntimeStatsFromExplorerMetrics({
      peers: 4,
      domains: 3,
      accounts: 20,
      assets: 5,
      transactionsAccepted: 80,
      transactionsRejected: 2,
      blockHeight: 99,
      blockCreatedAt: null,
      finalizedBlockHeight: 94,
      averageCommitTimeMs: 1300,
      averageBlockTimeMs: 1200,
    });

    expect(runtime).toEqual({
      queueSize: null,
      queueCapacity: null,
      commitTimeMs: 1300,
      effectiveBlockTimeMs: 1200,
      txQueueSaturated: null,
      highestQcHeight: null,
      lockedQcHeight: null,
      currentBlockHeight: 99,
      finalizedBlockHeight: 94,
      finalizationLag: 5,
    });
  });

  it("derives public lane and dataspace counts without operator telemetry", () => {
    const governance = extractGovernanceStats({
      version: 1,
      lane_count: 12,
      lanes: [
        {
          id: 7,
          shard_id: null,
          dataspace_id: "2",
          alias: "primary",
          description: "",
          visibility: "public",
          lane_type: "default_public",
          governance: null,
          settlement: null,
          storage: "full_replica",
          proof_scheme: "merkle_sha256",
          manifest_policy: "strict",
          confidential_compute: null,
          scheduler: null,
          settlement_buffer: null,
          metadata: {},
        },
        {
          id: 9,
          shard_id: null,
          dataspace_id: "2",
          alias: "secondary",
          description: "",
          visibility: "public",
          lane_type: "default_public",
          governance: null,
          settlement: null,
          storage: "full_replica",
          proof_scheme: "merkle_sha256",
          manifest_policy: "strict",
          confidential_compute: null,
          scheduler: null,
          settlement_buffer: null,
          metadata: {},
        },
        {
          id: 11,
          shard_id: null,
          dataspace_id: "5",
          alias: "private",
          description: "",
          visibility: "restricted",
          lane_type: "private",
          governance: null,
          settlement: null,
          storage: "full_replica",
          proof_scheme: "merkle_sha256",
          manifest_policy: "strict",
          confidential_compute: null,
          scheduler: null,
          settlement_buffer: null,
          metadata: {},
        },
      ],
      catalog_hash:
        "hash:59121A39E8EADD78D47F29F8E0DC978971ADA23E08D595D5AE24933768B5EAF1#7396",
      incarnations: [
        {
          lane_id: 7,
          incarnation:
            "hash:B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3#F840",
        },
        {
          lane_id: 9,
          incarnation:
            "hash:C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3C3#064B",
        },
        {
          lane_id: 11,
          incarnation:
            "hash:D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5D5#A393",
        },
      ],
      incarnation_root:
        "hash:C2EC402EDAC329D36F7BF97859AE1CFA335439EF0B73354DAB8162CF139CE14D#ED0D",
    });

    expect(governance).toEqual({
      laneCount: 3,
      dataspaceCount: 2,
      validatorCount: null,
    });
  });

  it("marks independently unavailable governance telemetry as null", () => {
    expect(extractGovernanceStats(null)).toEqual({
      laneCount: null,
      dataspaceCount: null,
      validatorCount: null,
    });
  });
});
