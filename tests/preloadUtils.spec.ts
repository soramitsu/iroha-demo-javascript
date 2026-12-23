// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";

const ACCOUNT_ID =
  "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";
const XOR_ASSET_DEFINITION_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const XOR_ASSET_ID = `${XOR_ASSET_DEFINITION_ID}#${ACCOUNT_ID}`;

// Load the same SDK graph that the preload will use. The SDK memoizes a failed
// first admission for the lifetime of that graph, including verifier timeouts.
const openPreload = async () => {
  const sdk = await import("@iroha/iroha-js/browser");
  sdk.decodeI105AccountAddress(ACCOUNT_ID, { expectDiscriminant: 369 });
  return import("../electron/preload-utils");
};

describe("current preload response boundary", () => {
  let preload: Awaited<ReturnType<typeof openPreload>>;

  beforeAll(async () => {
    try {
      preload = await openPreload();
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !("code" in error) ||
        error.code !== "ERR_IROHA_NATIVE_BINDING" ||
        !("sourceVerification" in error) ||
        (error.sourceVerification as { kind?: string } | null)?.kind !==
          "timeout"
      ) {
        throw error;
      }
      // A fresh graph must pass the complete SDK check before any assertion runs.
      vi.resetModules();
      preload = await openPreload();
    }
  }, 150_000);

  it("normalizes Torii base URLs", () => {
    expect(preload.normalizeBaseUrl(" https://torii.example/ ")).toBe(
      "https://torii.example",
    );
    expect(() => preload.normalizeBaseUrl("127.0.0.1:8080")).toThrow(
      "Torii URL must include http or https scheme",
    );
  });

  it("normalizes fetch headers without mutating the input", () => {
    const source = { Accept: "application/json", "x-sequence": 7 };
    expect(preload.sanitizeFetchHeaders(source)).toEqual({
      Accept: "application/json",
      "x-sequence": "7",
    });
    expect(source).toEqual({ Accept: "application/json", "x-sequence": 7 });

    const init: RequestInit = {
      method: "GET",
      headers: { Accept: "application/json", "x-sequence": "7" },
    };
    const sanitized = preload.sanitizeFetchInit(init)!;
    expect(sanitized).toMatchObject({
      method: "GET",
      headers: { Accept: "application/json", "x-sequence": "7" },
    });
    expect(init.headers).not.toBe(sanitized.headers);
  });

  it("reads structured and plain-text Torii errors", async () => {
    await expect(
      preload.readApiErrorDetail(
        new Response(JSON.stringify({ message: "request rejected" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      ),
    ).resolves.toBe("request rejected");
    await expect(
      preload.readApiErrorDetail(
        new Response("gateway unavailable", {
          status: 503,
          headers: { "content-type": "text/plain" },
        }),
      ),
    ).resolves.toBe("gateway unavailable");
  });

  it("normalizes the exact explorer account QR response", () => {
    const qr = preload.normalizeExplorerAccountQrPayload({
      canonicalId: ACCOUNT_ID,
      literal: ACCOUNT_ID,
      networkPrefix: 369,
      errorCorrection: "M",
      modules: 192,
      qrVersion: 3,
      svg: "<svg></svg>",
    });
    expect(qr).toEqual({
      canonicalId: ACCOUNT_ID,
      literal: ACCOUNT_ID,
      networkPrefix: 369,
      errorCorrection: "M",
      modules: 192,
      qrVersion: 3,
      svg: "<svg></svg>",
    });
    expect(() =>
      preload.assertExplorerAccountQrMatchesRequestedAccount(
        { ...qr },
        "testuBob",
      ),
    ).toThrow("did not match the requested account");
    expect(() =>
      preload.normalizeExplorerAccountQrPayload({
        canonical_id: "testuAlice",
        literal: "testuAlice",
        network_prefix: 369,
        error_correction: "M",
        modules: 29,
        qr_version: 3,
        svg: "<svg></svg>",
      }),
    ).toThrow("must contain exactly");
  });

  it("reports the original native startup error when validating a QR account", async () => {
    const sdk = await import("@iroha/iroha-js/browser");
    const failure = Object.assign(
      new Error("Native source verification failed"),
      {
        code: "ERR_IROHA_NATIVE_BINDING",
      },
    );
    vi.spyOn(sdk, "decodeI105AccountAddress").mockImplementationOnce(() => {
      throw failure;
    });
    expect(() =>
      preload.normalizeExplorerAccountQrPayload({
        canonicalId: ACCOUNT_ID,
        literal: ACCOUNT_ID,
        networkPrefix: 369,
        errorCorrection: "M",
        modules: 192,
        qrVersion: 3,
        svg: "<svg></svg>",
      }),
    ).toThrow(
      expect.objectContaining({ code: failure.code, message: failure.message }),
    );
  });

  it("normalizes current public-lane collections", () => {
    const validators = preload.normalizePublicLaneValidatorsPayload({
      lane_id: 4,
      total: 1,
      items: [
        {
          lane_id: 4,
          validator: ACCOUNT_ID,
          peer_id: "peer:validator",
          stake_account: ACCOUNT_ID,
          total_stake: "1000",
          self_stake: "250",
          status: { type: "Active" },
          activation_epoch: 3,
          activation_height: 120,
          last_reward_epoch: 8,
          authority_source: "staking",
          metadata: {},
        },
      ],
    });
    const stake = preload.normalizePublicLaneStakePayload({
      lane_id: 4,
      total: 1,
      items: [
        {
          lane_id: 4,
          validator: ACCOUNT_ID,
          staker: ACCOUNT_ID,
          bonded: "42",
          metadata: {},
          pending_unbonds: [],
        },
      ],
    });
    const rewards = preload.normalizePublicLaneRewardsPayload({
      lane_id: 4,
      total: 1,
      items: [
        {
          lane_id: 4,
          account: ACCOUNT_ID,
          asset: XOR_ASSET_ID,
          last_claimed_epoch: 2,
          pending_through_epoch: 5,
          amount: "7.5",
        },
      ],
    });
    expect(validators.items[0].status.type).toBe("Active");
    expect(stake.items[0].bonded).toBe("42");
    expect(rewards.items[0].amount).toBe("7.5");
  });

  it("rejects public-lane compatibility shapes and coerced numbers", () => {
    expect(() =>
      preload.normalizePublicLaneValidatorsPayload({
        lane_id: 4,
        total: 1,
        items: [
          {
            lane_id: 4,
            validator: "validator@wonderland",
            peer_id: "peer:validator",
            stake_account: "validator@wonderland",
            total_stake: "1000",
            self_stake: "250",
            status: { type: "Active" },
            activation_epoch: 3,
            activation_height: 120,
            last_reward_epoch: 8,
            authority_source: "staking",
            metadata: {},
          },
        ],
      }),
    ).toThrow("must be an exact canonical I105 account");

    expect(() =>
      preload.normalizePublicLaneStakePayload({
        lane_id: 4,
        total: 1,
        items: [
          {
            lane_id: 4,
            validator: ACCOUNT_ID,
            staker: ACCOUNT_ID,
            bonded: "42",
            metadata: {},
          },
        ],
      }),
    ).toThrow("must contain exactly");

    expect(() =>
      preload.normalizePublicLaneRewardsPayload({
        lane_id: "4",
        total: 0,
        items: [],
      }),
    ).toThrow("must be a non-negative integer number");

    expect(() =>
      preload.normalizePublicLaneRewardsPayload({
        lane_id: 4,
        total: 1,
        items: [
          {
            lane_id: 4,
            account: ACCOUNT_ID,
            asset: "xor#wonderland",
            last_claimed_epoch: 2,
            pending_through_epoch: 5,
            amount: "7.5",
          },
        ],
      }),
    ).toThrow("canonical internal AssetId literal");

    expect(() =>
      preload.normalizePublicLaneStakePayload({
        lane_id: 4,
        total: 1,
        items: [
          {
            lane_id: 4,
            validator: ACCOUNT_ID,
            staker: ACCOUNT_ID,
            bonded: "01",
            metadata: {},
            pending_unbonds: [],
          },
        ],
      }),
    ).toThrow("exact canonical Quantity");
  });

  it("normalizes the first-release Nexus lifecycle envelope", () => {
    const lifecycle = preload.normalizeNexusLifecyclePayload({
      version: 1,
      // The value is the exclusive lane-id bound; active IDs may be sparse.
      lane_count: 8,
      lanes: [
        {
          id: 7,
          shard_id: null,
          dataspace_id: "6647857470246403404",
          alias: "taira",
          description: "Public lane",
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
      ],
      incarnation_root:
        "hash:C2EC402EDAC329D36F7BF97859AE1CFA335439EF0B73354DAB8162CF139CE14D#ED0D",
    });

    expect(lifecycle.lane_count).toBe(8);
    expect(lifecycle.lanes).toHaveLength(1);
    expect(lifecycle.lanes[0]).toMatchObject({
      id: 7,
      dataspace_id: "6647857470246403404",
      alias: "taira",
    });
  });

  it("preserves exact lifecycle strings while requiring a non-blank alias", () => {
    const payload = {
      version: 1,
      lane_count: 1,
      lanes: [
        {
          id: 0,
          shard_id: null,
          dataspace_id: 0,
          alias: " lane ",
          description: "",
          visibility: "restricted",
          lane_type: " type ",
          governance: "",
          settlement: " settlement ",
          storage: "commitment_only",
          proof_scheme: "merkle_sha256",
          manifest_policy: "audit",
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
          lane_id: 0,
          incarnation:
            "hash:B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3B3#F840",
        },
      ],
      incarnation_root:
        "hash:C2EC402EDAC329D36F7BF97859AE1CFA335439EF0B73354DAB8162CF139CE14D#ED0D",
    };

    const lifecycle = preload.normalizeNexusLifecyclePayload(payload);
    expect(lifecycle.lanes[0]).toMatchObject({
      alias: " lane ",
      description: "",
      lane_type: " type ",
      governance: "",
      settlement: " settlement ",
    });
    expect(() =>
      preload.normalizeNexusLifecyclePayload({
        ...payload,
        lanes: [{ ...payload.lanes[0], alias: "   " }],
      }),
    ).toThrow("alias must be a non-empty string");
  });
});
