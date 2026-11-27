import type {
  ExplorerAssetDefinitionEconometricsResponse,
  ExplorerAssetDefinitionSnapshotResponse,
  ExplorerMetricsResponse,
  NexusLifecycleView,
  NetworkGovernanceStats,
  NetworkRuntimeStats,
} from "../src/types/iroha";
import {
  NumericV1,
  decodeI105AccountAddress,
  normalizeAssetDefinitionId,
} from "@iroha/iroha-js/browser";

const requireString = (value: unknown, label: string): string => {
  if (typeof value !== "string" || !value || value !== value.trim()) {
    throw new Error(`${label} must be a non-empty string.`);
  }
  return value;
};

const requireNumber = (value: unknown, label: string): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${label} must be a non-negative JSON number.`);
  }
  return value;
};

const requireSafeInteger = (value: unknown, label: string): number => {
  const normalized = requireNumber(value, label);
  if (!Number.isSafeInteger(normalized)) {
    throw new Error(`${label} must be a non-negative safe integer.`);
  }
  return normalized;
};

const requireUnitIntervalNumber = (value: unknown, label: string): number => {
  const normalized = requireNumber(value, label);
  if (normalized > 1) {
    throw new Error(`${label} must be between 0 and 1.`);
  }
  return normalized;
};

const requireArray = (value: unknown, label: string): unknown[] => {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array.`);
  }
  return value;
};

const requireRecord = (
  value: unknown,
  label: string,
): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
};

const assertExactObjectKeys = (
  record: Record<string, unknown>,
  expectedKeys: readonly string[],
  label: string,
): void => {
  const actual = Object.keys(record).sort();
  const expected = [...expectedKeys].sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    throw new Error(`${label} must contain exactly ${expected.join(", ")}.`);
  }
};

const requireCanonicalQuantity = (value: unknown, label: string): string => {
  const literal = requireString(value, label);
  try {
    if (NumericV1.decodeQuantityJson(literal).toString() !== literal) {
      throw new Error("non-canonical quantity");
    }
  } catch {
    throw new Error(`${label} must be an exact canonical Quantity.`);
  }
  return literal;
};

const requireNullableCanonicalQuantity = (
  value: unknown,
  label: string,
): string | null =>
  value === null ? null : requireCanonicalQuantity(value, label);

const requireCanonicalSignedNumeric = (
  value: unknown,
  label: string,
): string => {
  const literal = requireString(value, label);
  try {
    if (NumericV1.decodeDecimalJson(literal).toString() !== literal) {
      throw new Error("non-canonical numeric");
    }
  } catch {
    throw new Error(`${label} must be an exact canonical signed Numeric.`);
  }
  return literal;
};

const requireCanonicalAssetDefinitionId = (
  value: unknown,
  label: string,
): string => {
  const literal = requireString(value, label);
  try {
    if (normalizeAssetDefinitionId(literal, label) !== literal) {
      throw new Error("non-canonical asset definition ID");
    }
  } catch {
    throw new Error(
      `${label} must be an exact canonical Base58 asset definition ID.`,
    );
  }
  return literal;
};

const requireCanonicalI105Account = (value: unknown, label: string): string => {
  const literal = requireString(value, label);
  try {
    decodeI105AccountAddress(literal);
  } catch {
    throw new Error(`${label} must be an exact canonical I105 account.`);
  }
  return literal;
};

export const normalizeExplorerAssetDefinitionSnapshotPayload = (
  payload: unknown,
): ExplorerAssetDefinitionSnapshotResponse => {
  const record = requireRecord(payload, "Explorer asset definition snapshot");
  assertExactObjectKeys(
    record,
    [
      "definition_id",
      "computed_at_ms",
      "holders_total",
      "total_supply",
      "top_holders",
      "distribution",
    ],
    "Explorer asset definition snapshot",
  );
  const distributionRecord = requireRecord(
    record.distribution,
    "Explorer asset definition distribution",
  );
  assertExactObjectKeys(
    distributionRecord,
    [
      "gini",
      "hhi",
      "theil",
      "entropy",
      "entropy_normalized",
      "nakamoto_33",
      "nakamoto_51",
      "nakamoto_67",
      "top1",
      "top5",
      "top10",
      "median",
      "p90",
      "p99",
      "lorenz",
    ],
    "Explorer asset definition distribution",
  );
  const topHolderItems = requireArray(
    record.top_holders,
    "Explorer asset definition top_holders",
  );

  return {
    definitionId: requireCanonicalAssetDefinitionId(
      record.definition_id,
      "definition_id",
    ),
    computedAtMs: requireSafeInteger(record.computed_at_ms, "computed_at_ms"),
    holdersTotal: requireSafeInteger(record.holders_total, "holders_total"),
    totalSupply: requireCanonicalQuantity(record.total_supply, "total_supply"),
    topHolders: topHolderItems.map((item, index) => {
      const holderRecord = requireRecord(item, `top_holders[${index}]`);
      assertExactObjectKeys(
        holderRecord,
        ["account_id", "balance"],
        `top_holders[${index}]`,
      );
      return {
        accountId: requireCanonicalI105Account(
          holderRecord.account_id,
          `top_holders[${index}].account_id`,
        ),
        balance: requireCanonicalQuantity(
          holderRecord.balance,
          `top_holders[${index}].balance`,
        ),
      };
    }),
    distribution: {
      gini: requireUnitIntervalNumber(
        distributionRecord.gini,
        "distribution.gini",
      ),
      hhi: requireUnitIntervalNumber(
        distributionRecord.hhi,
        "distribution.hhi",
      ),
      theil: requireNumber(distributionRecord.theil, "distribution.theil"),
      entropy: requireNumber(
        distributionRecord.entropy,
        "distribution.entropy",
      ),
      entropyNormalized: requireUnitIntervalNumber(
        distributionRecord.entropy_normalized,
        "distribution.entropy_normalized",
      ),
      nakamoto33: requireSafeInteger(
        distributionRecord.nakamoto_33,
        "distribution.nakamoto_33",
      ),
      nakamoto51: requireSafeInteger(
        distributionRecord.nakamoto_51,
        "distribution.nakamoto_51",
      ),
      nakamoto67: requireSafeInteger(
        distributionRecord.nakamoto_67,
        "distribution.nakamoto_67",
      ),
      top1: requireUnitIntervalNumber(
        distributionRecord.top1,
        "distribution.top1",
      ),
      top5: requireUnitIntervalNumber(
        distributionRecord.top5,
        "distribution.top5",
      ),
      top10: requireUnitIntervalNumber(
        distributionRecord.top10,
        "distribution.top10",
      ),
      median: requireNullableCanonicalQuantity(
        distributionRecord.median,
        "distribution.median",
      ),
      p90: requireNullableCanonicalQuantity(
        distributionRecord.p90,
        "distribution.p90",
      ),
      p99: requireNullableCanonicalQuantity(
        distributionRecord.p99,
        "distribution.p99",
      ),
      lorenz: requireArray(
        distributionRecord.lorenz,
        "distribution.lorenz",
      ).map((item, index) => {
        const point = requireRecord(item, `distribution.lorenz[${index}]`);
        assertExactObjectKeys(
          point,
          ["population", "share"],
          `distribution.lorenz[${index}]`,
        );
        return {
          population: requireUnitIntervalNumber(
            point.population,
            `distribution.lorenz[${index}].population`,
          ),
          share: requireUnitIntervalNumber(
            point.share,
            `distribution.lorenz[${index}].share`,
          ),
        };
      }),
    },
  };
};

export const normalizeExplorerAssetDefinitionEconometricsPayload = (
  payload: unknown,
): ExplorerAssetDefinitionEconometricsResponse => {
  const record = requireRecord(
    payload,
    "Explorer asset definition econometrics",
  );
  assertExactObjectKeys(
    record,
    [
      "definition_id",
      "computed_at_ms",
      "velocity_windows",
      "issuance_windows",
      "issuance_series",
    ],
    "Explorer asset definition econometrics",
  );

  return {
    definitionId: requireCanonicalAssetDefinitionId(
      record.definition_id,
      "definition_id",
    ),
    computedAtMs: requireSafeInteger(record.computed_at_ms, "computed_at_ms"),
    velocityWindows: requireArray(
      record.velocity_windows,
      "velocity_windows",
    ).map((item, index) => {
      const windowRecord = requireRecord(item, `velocity_windows[${index}]`);
      assertExactObjectKeys(
        windowRecord,
        [
          "key",
          "start_ms",
          "end_ms",
          "transfers",
          "unique_senders",
          "unique_receivers",
          "amount",
        ],
        `velocity_windows[${index}]`,
      );
      return {
        key: requireString(windowRecord.key, `velocity_windows[${index}].key`),
        startMs: requireSafeInteger(
          windowRecord.start_ms,
          `velocity_windows[${index}].start_ms`,
        ),
        endMs: requireSafeInteger(
          windowRecord.end_ms,
          `velocity_windows[${index}].end_ms`,
        ),
        transfers: requireSafeInteger(
          windowRecord.transfers,
          `velocity_windows[${index}].transfers`,
        ),
        uniqueSenders: requireSafeInteger(
          windowRecord.unique_senders,
          `velocity_windows[${index}].unique_senders`,
        ),
        uniqueReceivers: requireSafeInteger(
          windowRecord.unique_receivers,
          `velocity_windows[${index}].unique_receivers`,
        ),
        amount: requireCanonicalQuantity(
          windowRecord.amount,
          `velocity_windows[${index}].amount`,
        ),
      };
    }),
    issuanceWindows: requireArray(
      record.issuance_windows,
      "issuance_windows",
    ).map((item, index) => {
      const windowRecord = requireRecord(item, `issuance_windows[${index}]`);
      assertExactObjectKeys(
        windowRecord,
        [
          "key",
          "start_ms",
          "end_ms",
          "mint_count",
          "burn_count",
          "minted",
          "burned",
          "net",
        ],
        `issuance_windows[${index}]`,
      );
      return {
        key: requireString(windowRecord.key, `issuance_windows[${index}].key`),
        startMs: requireSafeInteger(
          windowRecord.start_ms,
          `issuance_windows[${index}].start_ms`,
        ),
        endMs: requireSafeInteger(
          windowRecord.end_ms,
          `issuance_windows[${index}].end_ms`,
        ),
        mintCount: requireSafeInteger(
          windowRecord.mint_count,
          `issuance_windows[${index}].mint_count`,
        ),
        burnCount: requireSafeInteger(
          windowRecord.burn_count,
          `issuance_windows[${index}].burn_count`,
        ),
        minted: requireCanonicalQuantity(
          windowRecord.minted,
          `issuance_windows[${index}].minted`,
        ),
        burned: requireCanonicalQuantity(
          windowRecord.burned,
          `issuance_windows[${index}].burned`,
        ),
        net: requireCanonicalSignedNumeric(
          windowRecord.net,
          `issuance_windows[${index}].net`,
        ),
      };
    }),
    issuanceSeries: requireArray(record.issuance_series, "issuance_series").map(
      (item, index) => {
        const pointRecord = requireRecord(item, `issuance_series[${index}]`);
        assertExactObjectKeys(
          pointRecord,
          ["bucket_start_ms", "minted", "burned", "net"],
          `issuance_series[${index}]`,
        );
        return {
          bucketStartMs: requireSafeInteger(
            pointRecord.bucket_start_ms,
            `issuance_series[${index}].bucket_start_ms`,
          ),
          minted: requireCanonicalQuantity(
            pointRecord.minted,
            `issuance_series[${index}].minted`,
          ),
          burned: requireCanonicalQuantity(
            pointRecord.burned,
            `issuance_series[${index}].burned`,
          ),
          net: requireCanonicalSignedNumeric(
            pointRecord.net,
            `issuance_series[${index}].net`,
          ),
        };
      },
    ),
  };
};

export const extractRuntimeStatsFromExplorerMetrics = (
  explorerMetrics: ExplorerMetricsResponse | null,
): NetworkRuntimeStats => {
  const currentBlockHeight = explorerMetrics?.blockHeight ?? null;
  const finalizedBlockHeight = explorerMetrics?.finalizedBlockHeight ?? null;
  const queueCapacity = null;
  const queueSize = null;

  return {
    queueSize,
    queueCapacity,
    commitTimeMs: explorerMetrics?.averageCommitTimeMs ?? null,
    effectiveBlockTimeMs: explorerMetrics?.averageBlockTimeMs ?? null,
    txQueueSaturated:
      queueSize !== null && queueCapacity !== null && queueCapacity > 0
        ? queueSize >= queueCapacity
        : null,
    highestQcHeight: null,
    lockedQcHeight: null,
    currentBlockHeight,
    finalizedBlockHeight,
    finalizationLag:
      currentBlockHeight !== null && finalizedBlockHeight !== null
        ? Math.max(0, currentBlockHeight - finalizedBlockHeight)
        : null,
  };
};

export const extractGovernanceStats = (
  lifecycle: NexusLifecycleView | null = null,
): NetworkGovernanceStats => {
  const laneIds = lifecycle
    ? new Set(lifecycle.lanes.map((lane) => lane.id))
    : null;
  const dataspaceIds = lifecycle
    ? new Set(lifecycle.lanes.map((lane) => lane.dataspace_id))
    : null;

  return {
    laneCount: laneIds?.size ?? null,
    dataspaceCount: dataspaceIds?.size ?? null,
    validatorCount: null,
  };
};
