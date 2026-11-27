import { describe, expect, it } from "vitest";
import {
  buildSoraCloudHfLeaseStatusQuery,
  isActiveSoraCloudHfLeaseMember,
  normalizeSoraCloudHfLeaseSelector,
  normalizeSoraCloudHfLeaseStatusPayload,
  SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES,
  validateSoraCloudBaseFee,
  validateSoraCloudLeaseAssetDefinitionId,
  validateSoraCloudServiceName,
} from "@/utils/soracloud";

const checksum = (body: string): string => {
  let crc = 0xffff;
  const consume = (byte: number) => {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc =
        (crc & 0x8000) !== 0
          ? ((crc << 1) ^ 0x1021) & 0xffff
          : (crc << 1) & 0xffff;
    }
  };
  for (const byte of new TextEncoder().encode(`hash:${body}`)) consume(byte);
  return crc.toString(16).toUpperCase().padStart(4, "0");
};

const canonicalHash = (byte: string): string => {
  const body = `${byte.repeat(31)}${Number.parseInt(byte, 16) % 2 ? byte : "01"}`;
  return `hash:${body}#${checksum(body)}`;
};

const SOURCE_ID = canonicalHash("11");
const POOL_ID = canonicalHash("21");
const ACCOUNT_ID = "testu4soracloudwallet";
const ASSET_ID = "61CtjvNd9T3THAR65GsMVHr82Bjc";
const REVISION = "0123456789abcdef0123456789abcdef01234567";

const statusFixture = () => ({
  schema_version: 1,
  source: {
    schema_version: 1,
    source_id: SOURCE_ID,
    repo_id: "openai/gpt-oss",
    resolved_revision: REVISION,
    created_at_ms: 1_760_000_000_000,
    updated_at_ms: 1_760_000_001_000,
  },
  pool: {
    schema_version: 1,
    pool_id: POOL_ID,
    source_id: SOURCE_ID,
    storage_class: "warm",
    lease_asset_definition_id: ASSET_ID,
    base_fee: "1.25",
    lease_term_ms: 604_800_000,
    window_started_at_ms: 1_760_000_000_000,
    window_expires_at_ms: 1_760_604_800_000,
    active_member_count: 1,
    status: { status: "Active", value: null },
    queued_next_window: null,
  },
  member: {
    schema_version: 1,
    pool_id: POOL_ID,
    source_id: SOURCE_ID,
    account_id: ACCOUNT_ID,
    status: { status: "Active", value: null },
    joined_at_ms: 1_760_000_000_000,
    updated_at_ms: 1_760_000_001_000,
    total_paid: "1.25",
    total_refunded: "0",
    last_charge: "1.25",
    service_bindings: ["gpt_oss_service"],
    apartment_bindings: [],
  },
  latest_audit_event: {
    schema_version: 1,
    sequence: 9,
    action: { action: "CreateWindow", value: null },
    pool_id: POOL_ID,
    source_id: SOURCE_ID,
    account_id: ACCOUNT_ID,
    occurred_at_ms: 1_760_000_000_000,
    active_member_count: 1,
    charged: "1.25",
    refunded: "0",
    lease_expires_at_ms: 1_760_604_800_000,
    service_name: "gpt_oss_service",
    apartment_name: null,
  },
  audit_event_count: 9,
  storage_base_fee: "1.25",
});

describe("current SoraCloud HF shared-lease contract", () => {
  it("builds the exact immutable status selector", () => {
    const selector = normalizeSoraCloudHfLeaseSelector({
      repoId: "openai/gpt-oss",
      revision: REVISION,
      storageClass: "warm",
      leaseTermMs: 604_800_000,
      accountId: ACCOUNT_ID,
    });
    expect(selector).toEqual({
      repoId: "openai/gpt-oss",
      revision: REVISION,
      storageClass: "warm",
      leaseTermMs: 604_800_000,
      accountId: ACCOUNT_ID,
    });
    expect(buildSoraCloudHfLeaseStatusQuery(selector).toString()).toBe(
      `repo_id=openai%2Fgpt-oss&revision=${REVISION}&storage_class=warm&lease_term_ms=604800000&account_id=${ACCOUNT_ID}`,
    );
  });

  it("rejects mutable refs and ambiguous repositories", () => {
    expect(() =>
      normalizeSoraCloudHfLeaseSelector({
        repoId: "gpt-oss",
        revision: "main",
        storageClass: "warm",
        leaseTermMs: 1,
      }),
    ).toThrow(/namespace\/repository/);
    expect(() =>
      normalizeSoraCloudHfLeaseSelector({
        repoId: "openai/gpt-oss.git",
        revision: REVISION,
        storageClass: "warm",
        leaseTermMs: 1,
      }),
    ).toThrow(/namespace\/repository/);
  });

  it("normalizes one exact closed V1 status response", () => {
    const status = normalizeSoraCloudHfLeaseStatusPayload(statusFixture(), {
      repoId: "openai/gpt-oss",
      revision: REVISION,
      storageClass: "warm",
      leaseTermMs: 604_800_000,
      accountId: ACCOUNT_ID,
    });
    expect(status.source.source_id).toBe(SOURCE_ID);
    expect(status.pool?.status).toEqual({ status: "Active", value: null });
    expect(status.member?.service_bindings).toEqual(["gpt_oss_service"]);
    expect(status.latest_audit_event?.action.action).toBe("CreateWindow");
    expect(isActiveSoraCloudHfLeaseMember(status)).toBe(true);
  });

  it("accepts a source without a pool or wallet membership", () => {
    const fixture = statusFixture();
    fixture.pool = null as never;
    fixture.member = null as never;
    fixture.latest_audit_event = null as never;
    fixture.audit_event_count = 0;
    fixture.storage_base_fee = "0";
    const status = normalizeSoraCloudHfLeaseStatusPayload(fixture);
    expect(status.pool).toBeNull();
    expect(status.member).toBeNull();
    expect(isActiveSoraCloudHfLeaseMember(status)).toBe(false);
  });

  it("rejects aliases, unexpected fields, identity drift, and bad hash CRCs", () => {
    expect(() =>
      normalizeSoraCloudHfLeaseStatusPayload({
        ...statusFixture(),
        deployments: [],
      }),
    ).toThrow(/unexpected deployments/);

    const mismatched = statusFixture();
    mismatched.member.source_id = canonicalHash("31");
    expect(() => normalizeSoraCloudHfLeaseStatusPayload(mismatched)).toThrow(
      /member identity/,
    );

    const badHash = statusFixture();
    badHash.source.source_id = `${SOURCE_ID.slice(0, -4)}0000`;
    expect(() => normalizeSoraCloudHfLeaseStatusPayload(badHash)).toThrow(
      /canonical Norito hash/,
    );
  });

  it("keeps leave and renew visibly unavailable without typed SDK codecs", () => {
    expect(SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES).toMatchObject({
      status: true,
      join: true,
      leave: false,
      renew: false,
    });
    expect(SORACLOUD_HF_LEASE_CLIENT_CAPABILITIES.unavailableReason).toContain(
      "no typed HF lease leave/renew provenance and instruction codecs",
    );
  });

  it("validates current join fields without accepting asset aliases", () => {
    expect(validateSoraCloudServiceName("gpt_oss_service")).toBe(true);
    expect(validateSoraCloudServiceName("gpt oss service")).toBe(false);
    expect(validateSoraCloudLeaseAssetDefinitionId(ASSET_ID)).toBe(true);
    expect(validateSoraCloudLeaseAssetDefinitionId("xor#universal")).toBe(
      false,
    );
    expect(validateSoraCloudBaseFee("0.000000001")).toBe(true);
    expect(validateSoraCloudBaseFee("0")).toBe(false);
    expect(validateSoraCloudBaseFee("01")).toBe(false);
  });
});
