import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ENDPOINT_IDENTITY_TIMEOUT_MS,
  EndpointFeatureOperationUnsupportedError,
  EndpointFeatureUnsupportedError,
  EndpointWriteBlockedError,
  assertEndpointFaucetChallengeAvailable,
  assertEndpointFeatureOperationSupported,
  assertEndpointFeatureSupported,
  assertEndpointWriteAuthorized,
  authorizeEndpointWrite,
  canAttemptFaucetIdentityChallenge,
  getTrustedEndpointIdentityScope,
  inspectEndpoint,
  isEndpointFeatureOperationSupported,
  requireTrustedInspectionNetworkId,
  resolvePinnedEndpointNetworkId,
  type EndpointIdentityPins,
  type GovernanceCrossCheckRequestBuilder,
} from "../electron/endpointInspector";
import { parseGovernanceCapabilitiesV1 } from "../electron/governanceCapabilities";
import { NetworkIdentityPinStore } from "../electron/networkIdentityPinStore";
import type { EndpointFeature } from "../src/types/endpointInspection";
import {
  FINALIZED_TRANSACTION_OPERATIONS,
  endpointFeatureSubmitsTransactions,
} from "../src/utils/endpointFeatures";
import {
  GOVERNANCE_WRITE_ACTIONS,
  GOVERNANCE_WRITE_FEATURE_OPERATIONS,
} from "../src/utils/governanceWriteActions";
import type { NetworkIdentityPin } from "../src/utils/networkIdentity";
import {
  CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
  CURRENT_TORII_GOVERNANCE_ROUTES,
  currentToriiGovernanceCapabilities,
} from "./helpers/governanceCapabilitiesFixture";
import {
  TEST_PREVIOUS_TAIRA_NETWORK_ID,
  TEST_TAIRA_GENESIS_HASH,
  TEST_TAIRA_NETWORK_ID,
  testNetworkIdentityPin,
} from "./helpers/networkIdentityFixture";

const TAIRA_CHAIN_ID = "fc56984b-2be7-431d-840e-21514d1883f0";
const TEST_RESET_TAIRA_NETWORK_ID =
  "hash:CA7BEBB1579D7F490C23BCBABD27E116BF2F921A7DB69862F0AD28E22257B465#450F";
const network = {
  toriiUrl: "https://taira.sora.org",
  chainId: TAIRA_CHAIN_ID,
  networkPrefix: 369,
};

const strictObjectSchema = (
  fields: readonly string[],
  properties: Record<string, unknown> = {},
) => ({
  type: "object",
  additionalProperties: false,
  required: [...fields],
  properties: Object.fromEntries(
    fields.map((field) => [field, properties[field] ?? {}]),
  ),
});

const unitVariantSchema = (tag: string, variants: readonly string[]) => ({
  oneOf: variants.map((variant) =>
    strictObjectSchema([tag, "value"], {
      [tag]: { type: "string", const: variant },
      value: { type: "null" },
    }),
  ),
});

const nullableRef = (name: string) => ({
  anyOf: [{ $ref: `#/components/schemas/${name}` }, { type: "null" }],
});

const exactSharedLeaseSchemas = {
  SignedHfSharedLeaseJoinRequest: strictObjectSchema(
    ["payload", "provenance"],
    {
      payload: { $ref: "#/components/schemas/HfSharedLeaseJoinPayload" },
      provenance: { $ref: "#/components/schemas/ManifestProvenance" },
    },
  ),
  HfSharedLeaseJoinPayload: strictObjectSchema(
    [
      "repo_id",
      "revision",
      "service_name",
      "apartment_name",
      "storage_class",
      "lease_term_ms",
      "lease_asset_definition_id",
      "base_fee",
    ],
    {
      storage_class: { type: "string", enum: ["hot", "warm", "cold"] },
    },
  ),
  ManifestProvenance: strictObjectSchema(["signer", "signature"], {
    signer: { type: "string", minLength: 1 },
    signature: { type: "string", pattern: "^(?:[0-9A-F]{2})+$" },
  }),
  SoracloudMutationDraftResponse: strictObjectSchema(
    ["ok", "authority", "signed_by", "tx_instructions"],
    {
      ok: { type: "boolean", const: true },
      authority: { type: "string", minLength: 1 },
      signed_by: { type: "string", minLength: 1 },
      tx_instructions: {
        type: "array",
        minItems: 1,
        items: { $ref: "#/components/schemas/SoracloudTxInstruction" },
      },
    },
  ),
  SoracloudTxInstruction: strictObjectSchema(["wire_id", "payload_hex"], {
    payload_hex: { type: "string", pattern: "^(?:[0-9a-f]{2})+$" },
  }),
  HfSharedLeaseStatusResponse: strictObjectSchema(
    [
      "schema_version",
      "source",
      "pool",
      "member",
      "latest_audit_event",
      "audit_event_count",
      "storage_base_fee",
    ],
    {
      schema_version: { type: "integer", const: 1 },
      source: { $ref: "#/components/schemas/SoraHfSourceRecordV1" },
      pool: nullableRef("SoraHfSharedLeasePoolV1"),
      member: nullableRef("SoraHfSharedLeaseMemberV1"),
      latest_audit_event: nullableRef("SoraHfSharedLeaseAuditEventV1"),
      storage_base_fee: { $ref: "#/components/schemas/Quantity" },
    },
  ),
  SoraHfSourceRecordV1: strictObjectSchema(
    [
      "schema_version",
      "source_id",
      "repo_id",
      "resolved_revision",
      "created_at_ms",
      "updated_at_ms",
    ],
    {
      schema_version: { type: "integer", const: 1 },
      source_id: { $ref: "#/components/schemas/Hash" },
    },
  ),
  SoraHfSharedLeasePoolV1: strictObjectSchema(
    [
      "schema_version",
      "pool_id",
      "source_id",
      "storage_class",
      "lease_asset_definition_id",
      "base_fee",
      "lease_term_ms",
      "window_started_at_ms",
      "window_expires_at_ms",
      "active_member_count",
      "status",
      "queued_next_window",
    ],
    {
      schema_version: { type: "integer", const: 1 },
      pool_id: { $ref: "#/components/schemas/Hash" },
      source_id: { $ref: "#/components/schemas/Hash" },
      storage_class: { type: "string", enum: ["hot", "warm", "cold"] },
      base_fee: { $ref: "#/components/schemas/Quantity" },
      status: { $ref: "#/components/schemas/SoraHfSharedLeaseStatusV1" },
      queued_next_window: nullableRef("SoraHfSharedLeaseQueuedWindowV1"),
    },
  ),
  SoraHfSharedLeaseQueuedWindowV1: strictObjectSchema(
    [
      "sponsor_account_id",
      "lease_asset_definition_id",
      "base_fee",
      "sponsored_at_ms",
      "window_started_at_ms",
      "window_expires_at_ms",
      "service_name",
      "apartment_name",
    ],
    {
      base_fee: { $ref: "#/components/schemas/Quantity" },
      apartment_name: {
        anyOf: [{ type: "string" }, { type: "null" }],
      },
    },
  ),
  SoraHfSharedLeaseMemberV1: strictObjectSchema(
    [
      "schema_version",
      "pool_id",
      "source_id",
      "account_id",
      "status",
      "joined_at_ms",
      "updated_at_ms",
      "total_paid",
      "total_refunded",
      "last_charge",
      "service_bindings",
      "apartment_bindings",
    ],
    {
      schema_version: { type: "integer", const: 1 },
      pool_id: { $ref: "#/components/schemas/Hash" },
      source_id: { $ref: "#/components/schemas/Hash" },
      status: {
        $ref: "#/components/schemas/SoraHfSharedLeaseMemberStatusV1",
      },
      total_paid: { $ref: "#/components/schemas/Quantity" },
      total_refunded: { $ref: "#/components/schemas/Quantity" },
      last_charge: { $ref: "#/components/schemas/Quantity" },
      service_bindings: {
        type: "array",
        uniqueItems: true,
        items: { type: "string" },
      },
      apartment_bindings: {
        type: "array",
        uniqueItems: true,
        items: { type: "string" },
      },
    },
  ),
  SoraHfSharedLeaseAuditEventV1: strictObjectSchema(
    [
      "schema_version",
      "sequence",
      "action",
      "pool_id",
      "source_id",
      "account_id",
      "occurred_at_ms",
      "active_member_count",
      "charged",
      "refunded",
      "lease_expires_at_ms",
      "service_name",
      "apartment_name",
    ],
    {
      schema_version: { type: "integer", const: 1 },
      action: { $ref: "#/components/schemas/SoraHfSharedLeaseActionV1" },
      pool_id: { $ref: "#/components/schemas/Hash" },
      source_id: { $ref: "#/components/schemas/Hash" },
      charged: { $ref: "#/components/schemas/Quantity" },
      refunded: { $ref: "#/components/schemas/Quantity" },
      service_name: { anyOf: [{ type: "string" }, { type: "null" }] },
      apartment_name: { anyOf: [{ type: "string" }, { type: "null" }] },
    },
  ),
  SoraHfSharedLeaseStatusV1: unitVariantSchema("status", [
    "Active",
    "Draining",
    "Expired",
    "Retired",
  ]),
  SoraHfSharedLeaseMemberStatusV1: unitVariantSchema("status", [
    "Active",
    "Left",
  ]),
  SoraHfSharedLeaseActionV1: unitVariantSchema("action", [
    "CreateWindow",
    "Join",
    "Leave",
    "Renew",
    "Retire",
  ]),
};

const finalizedTransactionEvidencePaths = {
  "/v1/pipeline/transactions/status": { get: {} },
  "/v1/explorer/transactions/{hash}": { get: {} },
  "/v1/explorer/blocks/{identifier}": { get: {} },
  "/v1/explorer/metrics": { get: {} },
};

const faucetClaimPaths = {
  "/v1/accounts/faucet/policy": { get: {} },
  "/v1/accounts/faucet/puzzle": { get: {} },
  "/v1/accounts/faucet/prepare": { post: {} },
  "/v1/accounts/faucet": { post: {} },
  "/v1/pipeline/transactions/status": { get: {} },
};

const exactSharedLeaseJoinOperation = {
  "x-iroha-tool-effect": "write",
  requestBody: {
    required: true,
    content: {
      "application/json": {
        schema: {
          $ref: "#/components/schemas/SignedHfSharedLeaseJoinRequest",
        },
      },
    },
  },
  responses: {
    "200": {
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/SoracloudMutationDraftResponse",
          },
        },
      },
    },
  },
};

const exactOptionalReadAuthenticationParameters = [
  "X-Iroha-Account",
  "X-Iroha-Signature",
  "X-Iroha-Timestamp-Ms",
  "X-Iroha-Nonce",
  "X-Iroha-Witness",
].map((name) => ({
  in: "header",
  name,
  required: false,
  schema: { type: "string" },
}));

const exactSharedLeaseStatusOperation = {
  "x-iroha-tool-effect": "read",
  parameters: [
    ...exactOptionalReadAuthenticationParameters,
    {
      in: "query",
      name: "repo_id",
      required: true,
      schema: { type: "string" },
    },
    {
      in: "query",
      name: "revision",
      required: true,
      schema: { type: "string", pattern: "^[0-9a-f]{40}$" },
    },
    {
      in: "query",
      name: "storage_class",
      required: true,
      schema: { type: "string", enum: ["hot", "warm", "cold"] },
    },
    {
      in: "query",
      name: "lease_term_ms",
      required: true,
      schema: { type: "integer", format: "uint64", minimum: 0 },
    },
    {
      in: "query",
      name: "account_id",
      required: false,
      schema: { type: "string" },
    },
  ],
  responses: {
    "200": {
      content: {
        "application/json": {
          schema: {
            $ref: "#/components/schemas/HfSharedLeaseStatusResponse",
          },
        },
      },
    },
  },
};

const exactSharedLeasePaths = {
  "/v1/soracloud/hf/lease/join": { post: exactSharedLeaseJoinOperation },
  "/v1/soracloud/hf/lease/status": { get: exactSharedLeaseStatusOperation },
};

const jsonResponse = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const capabilitiesPayload = (
  input: { networkId?: string; networkPrefix?: number } = {},
) => ({
  schema_version: 1,
  network_id: input.networkId ?? TEST_TAIRA_NETWORK_ID,
  network_prefix: input.networkPrefix ?? 369,
  allowed_signing: ["bls_normal", "ed25519", "secp256k1"],
  default_signing: "ed25519",
});

const identityRoutes = (
  input: {
    capabilitiesNetworkId?: string;
    genesisHash?: string;
    networkPrefix?: number;
  } = {},
): Record<string, Response | (() => Response | Promise<Response>)> => ({
  "/v1/accounts/capabilities": jsonResponse(
    capabilitiesPayload({
      networkId: input.capabilitiesNetworkId,
      networkPrefix: input.networkPrefix,
    }),
  ),
  "/v1/explorer/blocks/1": jsonResponse({
    hash: input.genesisHash ?? TEST_TAIRA_NETWORK_ID,
    height: 1,
    created_at: "2026-10-11T15:03:56.844Z",
    prev_block_hash: null,
    transactions_hash: TEST_TAIRA_NETWORK_ID,
    transactions_rejected: 0,
    transactions_total: 0,
  }),
});

const pinDirectories: string[] = [];
afterEach(() => {
  for (const directory of pinDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

// Exercise the production persistence policy through the async IPC-shaped interface.
const memoryPins = (initial: NetworkIdentityPin[] = []) => {
  const directory = mkdtempSync(join(tmpdir(), "wallet-inspector-pins-"));
  pinDirectories.push(directory);
  const pins = new NetworkIdentityPinStore(directory, { now: () => 42 });
  writeFileSync(
    pins.filePath,
    JSON.stringify({
      schema: "iroha.wallet.network-identity-pins.v1",
      pins: initial,
    }),
  );
  const store = {
    read: vi.fn(async (toriiUrl: string) => pins.read(toriiUrl)),
    pinFirstUse: vi.fn(
      async (
        toriiUrl: string,
        identity: { networkId: string; networkPrefix: number },
      ) => {
        return pins.pinFirstUse(toriiUrl, identity);
      },
    ),
  };
  return store satisfies EndpointIdentityPins;
};

const routeFetch = (
  routes: Record<string, Response | (() => Response | Promise<Response>)>,
) =>
  vi.fn(async (input: Parameters<typeof fetch>[0]) => {
    const path = new URL(String(input)).pathname;
    const route = routes[path];
    if (!route) {
      return jsonResponse({ code: "route_not_found" }, 404);
    }
    return typeof route === "function" ? await route() : route.clone();
  });

/** OpenAPI `paths` advertising exactly the given "METHOD /route" operations. */
const operationPaths = (operations: readonly string[]) => {
  const paths: Record<string, Record<string, object>> = {};
  for (const operation of operations) {
    const [method, path] = operation.split(" ");
    paths[path] = { ...paths[path], [method.toLowerCase()]: {} };
  }
  return paths;
};

describe("endpoint inspector network identity", () => {
  it("parses current hash literals and pins a write endpoint on first use", async () => {
    const pins = memoryPins();
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      fetchImpl: routeFetch(identityRoutes()),
      now: () => 123,
    });

    expect(inspection).toMatchObject({
      identityStatus: "matched",
      accessMode: "read-write",
      checkedAtMs: 123,
      expected: { chainId: TAIRA_CHAIN_ID, networkPrefix: 369 },
      observed: {
        chainId: TAIRA_CHAIN_ID,
        networkPrefix: 369,
        networkId: TEST_TAIRA_NETWORK_ID,
        genesisHash: TEST_TAIRA_GENESIS_HASH,
      },
      networkIdentity: {
        state: "pinned-now",
        observedNetworkId: TEST_TAIRA_NETWORK_ID,
        pinned: { networkId: TEST_TAIRA_NETWORK_ID, networkPrefix: 369 },
      },
      diagnostic: { code: "endpoint_identity_matched" },
    });
    expect(inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities",
      "genesis-block",
    ]);
    expect(pins.pinFirstUse).toHaveBeenCalledTimes(1);
    expect(requireTrustedInspectionNetworkId(inspection)).toBe(
      TEST_TAIRA_NETWORK_ID,
    );
    expect(getTrustedEndpointIdentityScope(inspection)).toEqual({
      toriiUrl: "https://taira.sora.org",
      observedChainId: TAIRA_CHAIN_ID,
      observedNetworkPrefix: 369,
      observedGenesisHash: TEST_TAIRA_GENESIS_HASH,
    });
  });

  it("accepts the legacy lowercase genesis hash form and normalizes it", async () => {
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch(
        identityRoutes({ genesisHash: TEST_TAIRA_GENESIS_HASH }),
      ),
    });
    expect(inspection.identityStatus).toBe("matched");
    expect(inspection.observed?.networkId).toBe(TEST_TAIRA_NETWORK_ID);
  });

  it("keeps an existing matching pin without re-pinning", async () => {
    const pins = memoryPins([testNetworkIdentityPin()]);
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      fetchImpl: routeFetch(identityRoutes()),
    });
    expect(inspection.identityStatus).toBe("matched");
    expect(inspection.networkIdentity.state).toBe("matches-pin");
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    await expect(pins.read(network.toriiUrl)).resolves.toEqual(
      testNetworkIdentityPin(),
    );
  });

  it("automatically follows successive official TAIRA resets for writes", async () => {
    const pins = memoryPins([
      testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
    ]);
    for (const networkId of [
      TEST_TAIRA_NETWORK_ID,
      TEST_RESET_TAIRA_NETWORK_ID,
    ]) {
      const inspection = await assertEndpointWriteAuthorized(network, {
        identityPins: pins,
        fetchImpl: routeFetch(
          identityRoutes({
            capabilitiesNetworkId: networkId,
            genesisHash: networkId,
          }),
        ),
      });
      expect(inspection).toMatchObject({
        identityStatus: "matched",
        accessMode: "read-write",
        expected: { networkId },
        observed: { networkId },
        networkIdentity: {
          state: "matches-pin",
          pinned: { networkId, confirmation: "testnet-current" },
          observedNetworkId: networkId,
        },
      });
      expect(requireTrustedInspectionNetworkId(inspection)).toBe(networkId);
      await expect(pins.read(network.toriiUrl)).resolves.toMatchObject({
        networkId,
        confirmation: "testnet-current",
      });
    }
    expect(pins.pinFirstUse).toHaveBeenCalledTimes(2);
  });

  it("keeps Minamoto read-only with its stale pin unchanged", async () => {
    const minamoto = {
      toriiUrl: "https://minamoto.sora.org",
      chainId: "00000000-0000-0000-0000-000000000000",
      networkPrefix: 753,
    };
    const pins = memoryPins([
      testNetworkIdentityPin({
        toriiUrl: minamoto.toriiUrl,
        networkPrefix: minamoto.networkPrefix,
        networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      }),
    ]);
    const inspection = await inspectEndpoint(minamoto, {
      identityPins: pins,
      fetchImpl: routeFetch(identityRoutes({ networkPrefix: 753 })),
    });
    expect(inspection).toMatchObject({
      identityStatus: "unverified",
      accessMode: "read-only",
      networkIdentity: {
        pinned: { networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID },
      },
    });
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    await expect(pins.read(minamoto.toriiUrl)).resolves.toMatchObject({
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
    });
    expect(() => requireTrustedInspectionNetworkId(inspection)).toThrow(
      EndpointWriteBlockedError,
    );
    await expect(
      assertEndpointWriteAuthorized(minamoto, {
        identityPins: pins,
        fetchImpl: routeFetch(identityRoutes({ networkPrefix: 753 })),
      }),
    ).rejects.toMatchObject({ code: "endpoint_identity_unverified" });
  });

  it("fails closed when the two identity sources disagree", async () => {
    const pins = memoryPins([
      testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
    ]);
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      fetchImpl: routeFetch(
        identityRoutes({ genesisHash: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
      ),
    });
    expect(inspection.identityStatus).toBe("conflicting");
    expect(inspection.accessMode).toBe("read-only");
    expect(inspection.observed).toBeNull();
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    await expect(pins.read(network.toriiUrl)).resolves.toMatchObject({
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
    });
    expect(getTrustedEndpointIdentityScope(inspection)).toBeNull();
  });

  it("requires both public sources before trusting an identity", async () => {
    const routes = identityRoutes();
    delete routes["/v1/explorer/blocks/1"];
    const pins = memoryPins([
      testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
    ]);
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      fetchImpl: routeFetch(routes),
    });
    expect(inspection.identityStatus).toBe("unverified");
    expect(inspection.diagnostic.message).toContain("/v1/explorer/blocks/1");
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    await expect(pins.read(network.toriiUrl)).resolves.toMatchObject({
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
    });
    expect(inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities",
    ]);
  });

  it("rejects checksum-invalid and non-genesis identity projections", async () => {
    for (const routes of [
      identityRoutes({
        genesisHash: TEST_TAIRA_NETWORK_ID.replace("#44D9", "#0000"),
      }),
      identityRoutes({
        capabilitiesNetworkId: TEST_TAIRA_NETWORK_ID.toLowerCase(),
      }),
      {
        ...identityRoutes(),
        "/v1/explorer/blocks/1": jsonResponse({
          hash: TEST_TAIRA_NETWORK_ID,
          height: 2,
          prev_block_hash: TEST_PREVIOUS_TAIRA_NETWORK_ID,
        }),
      },
    ]) {
      const inspection = await inspectEndpoint(network, {
        identityPins: memoryPins(),
        fetchImpl: routeFetch(routes),
      });
      expect(inspection.identityStatus).toBe("unverified");
      expect(inspection.accessMode).toBe("read-only");
    }
  });

  it("classifies a network prefix mismatch as mismatched", async () => {
    const pins = memoryPins([
      testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
    ]);
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      fetchImpl: routeFetch(identityRoutes({ networkPrefix: 753 })),
    });
    expect(inspection.identityStatus).toBe("mismatched");
    expect(inspection.accessMode).toBe("read-only");
    expect(inspection.diagnostic.code).toBe("endpoint_identity_mismatch");
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
  });

  it("keeps custom endpoints read-only without refreshing their pins", async () => {
    for (const toriiUrl of [
      "https://example.test",
      "https://taira.sora.org:8443",
      "https://taira.sora.org/proxy",
    ]) {
      const pins = memoryPins([
        testNetworkIdentityPin({
          toriiUrl,
          networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
        }),
      ]);
      const pathPrefix = new URL(toriiUrl).pathname.replace(/\/$/u, "");
      const routes = Object.fromEntries(
        Object.entries(identityRoutes()).map(([path, response]) => [
          `${pathPrefix}${path}`,
          response,
        ]),
      );
      const inspection = await inspectEndpoint(
        { ...network, toriiUrl },
        { identityPins: pins, fetchImpl: routeFetch(routes) },
      );
      expect(inspection.identityStatus).toBe("unverified");
      expect(inspection.accessMode).toBe("read-only");
      expect(inspection.observed?.networkId).toBe(TEST_TAIRA_NETWORK_ID);
      expect(pins.pinFirstUse).not.toHaveBeenCalled();
      await expect(pins.read(toriiUrl)).resolves.toMatchObject({
        networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      });
    }
  });

  it("does not let the TAIRA origin authorize a different configured profile", async () => {
    const pins = memoryPins([
      testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
    ]);
    const inspection = await inspectEndpoint(
      { ...network, chainId: "00000000-0000-0000-0000-000000000000" },
      {
        identityPins: pins,
        fetchImpl: routeFetch(identityRoutes()),
      },
    );
    expect(inspection.identityStatus).toBe("unverified");
    expect(inspection.accessMode).toBe("read-only");
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    await expect(pins.read(network.toriiUrl)).resolves.toMatchObject({
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
    });
  });

  it("keeps the endpoint read-only when the pin store fails", async () => {
    const pins = memoryPins();
    pins.read.mockRejectedValueOnce(new Error("pin store is malformed"));
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      fetchImpl: routeFetch(identityRoutes()),
    });
    expect(inspection.identityStatus).toBe("unverified");
    expect(inspection.diagnostic.message).toContain("pin store is malformed");
  });

  it("does not trust duplicate-key or oversized identity JSON", async () => {
    const duplicate = new Response(
      `{"schema_version":1,"network_id":"${TEST_TAIRA_NETWORK_ID}","network_id":"${TEST_TAIRA_NETWORK_ID}","network_prefix":369}`,
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
    const oversized = jsonResponse({
      ...capabilitiesPayload(),
      padding: "x".repeat(70 * 1024),
    });
    for (const capabilities of [duplicate, oversized]) {
      const inspection = await inspectEndpoint(network, {
        identityPins: memoryPins(),
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/v1/accounts/capabilities": capabilities,
        }),
      });
      expect(inspection.identityStatus).toBe("unverified");
    }
  });

  it("retries a rate-limited identity source before classifying", async () => {
    let calls = 0;
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/v1/accounts/capabilities": () => {
          calls += 1;
          return calls === 1
            ? new Response("{}", {
                status: 429,
                headers: {
                  "Content-Type": "application/json",
                  "Retry-After": "0",
                },
              })
            : jsonResponse(capabilitiesPayload());
        },
      }),
    });
    expect(calls).toBe(2);
    expect(inspection.identityStatus).toBe("matched");
  });

  it("rejects invalid inspection clocks and timeouts before probing", async () => {
    const fetchImpl = vi.fn();
    const identityPins = memoryPins();
    await expect(
      inspectEndpoint(network, { identityPins, fetchImpl, now: () => -1 }),
    ).rejects.toThrow("clock");
    await expect(
      inspectEndpoint(network, { identityPins, fetchImpl, timeoutMs: 0 }),
    ).rejects.toThrow("timeout");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("allows only the faucet challenge on an identity-verified read-only endpoint", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({ paths: faucetClaimPaths }),
    });
    const custom = { ...network, toriiUrl: "https://example.test" };
    const inspection = await assertEndpointFaucetChallengeAvailable(custom, {
      identityPins: memoryPins(),
      fetchImpl,
    });
    expect(inspection.identityStatus).toBe("unverified");
    expect(canAttemptFaucetIdentityChallenge(inspection)).toBe(true);
    await expect(
      assertEndpointWriteAuthorized(custom, {
        identityPins: memoryPins(),
        fetchImpl,
      }),
    ).rejects.toBeInstanceOf(EndpointWriteBlockedError);
  });

  it("does not attempt the faucet challenge without the prepared-flow routes", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/accounts/faucet/puzzle": { get: {} },
          "/v1/accounts/faucet": { post: {} },
        },
      }),
    });
    await expect(
      assertEndpointFaucetChallengeAvailable(network, {
        identityPins: memoryPins(),
        fetchImpl,
      }),
    ).rejects.toMatchObject({ feature: "faucetClaim" });
  });

  it("resolves the pinned NetworkId without reading OpenAPI", async () => {
    const pins = memoryPins();
    const fetchImpl = routeFetch(identityRoutes());
    await expect(
      resolvePinnedEndpointNetworkId(network, {
        identityPins: pins,
        fetchImpl,
      }),
    ).resolves.toBe(TEST_TAIRA_NETWORK_ID);
    expect(
      fetchImpl.mock.calls.some(([url]) =>
        String(url).endsWith("/openapi.json"),
      ),
    ).toBe(false);
    for (const networkId of [
      TEST_TAIRA_NETWORK_ID,
      TEST_RESET_TAIRA_NETWORK_ID,
    ]) {
      const stalePins = memoryPins([
        testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
      ]);
      await expect(
        resolvePinnedEndpointNetworkId(network, {
          identityPins: stalePins,
          fetchImpl: routeFetch(
            identityRoutes({
              capabilitiesNetworkId: networkId,
              genesisHash: networkId,
            }),
          ),
        }),
      ).resolves.toBe(networkId);
      await expect(stalePins.read(network.toriiUrl)).resolves.toMatchObject({
        networkId,
        confirmation: "testnet-current",
      });
    }
    await expect(
      resolvePinnedEndpointNetworkId(
        { ...network, toriiUrl: "https://example.test" },
        { identityPins: pins, fetchImpl },
      ),
    ).rejects.toThrow("not a release write target");
  });

  it("distinguishes an unreachable endpoint from an unverified one", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("offline");
    });
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });
    expect(inspection.identityStatus).toBe("unreachable");
    expect(inspection.accessMode).toBe("offline");
  });

  it("requires a pin store", async () => {
    await expect(
      inspectEndpoint(
        network,
        {} as unknown as Parameters<typeof inspectEndpoint>[1],
      ),
    ).rejects.toThrow("pin store");
  });
});

describe("endpoint inspector OpenAPI features", () => {
  it("builds feature availability from advertised exact OpenAPI routes", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/fees/quote": { post: {} },
          "/v1/pipeline/transactions": { post: {} },
          ...finalizedTransactionEvidencePaths,
          ...exactSharedLeasePaths,
          "/v1/vpn/quotes": { post: {} },
          "/v1/vpn/sessions": { post: {} },
          "/v1/vpn/sessions/{session_id}": { delete: {} },
        },
        components: { schemas: exactSharedLeaseSchemas },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.soraCloudHfSharedLease.supported).toBe(true);
    expect(inspection.features.vpnSessions.supported).toBe(true);
    expect(inspection.features.subscriptionWrites.supported).toBe(false);
    expect(() =>
      assertEndpointFeatureSupported(inspection, "subscriptionWrites"),
    ).toThrowError(
      expect.objectContaining({
        code: "endpoint_feature_unsupported",
        feature: "subscriptionWrites",
      }),
    );
  });

  it("recognizes the current sibling Torii shared-lease OpenAPI contract", async () => {
    const currentOpenApi = JSON.parse(
      readFileSync(
        resolve(
          process.cwd(),
          "../iroha/artifacts/openapi/versions/current/torii.json",
        ),
        "utf8",
      ),
    );
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse(currentOpenApi),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.soraCloudHfSharedLease.supported).toBe(true);
  });

  it("rejects the obsolete SoraCloud deploy route", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/soracloud/hf/deploy": { post: {} },
        },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.soraCloudHfSharedLease.supported).toBe(false);
    expect(
      inspection.features.soraCloudHfSharedLease.missingOperations,
    ).toContain("CONTRACT /v1/soracloud/hf/lease exact-v1");
  });

  it("fails closed when a shared-lease response schema accepts unknown fields", async () => {
    const permissiveSchemas = structuredClone(exactSharedLeaseSchemas);
    permissiveSchemas.HfSharedLeaseStatusResponse.additionalProperties = true;
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: exactSharedLeasePaths,
        components: { schemas: permissiveSchemas },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.soraCloudHfSharedLease.supported).toBe(false);
    expect(
      inspection.features.soraCloudHfSharedLease.missingOperations,
    ).toContain("CONTRACT /v1/soracloud/hf/lease exact-v1");
  });

  it("fails closed when a shared-lease operation adds a non-contract parameter", async () => {
    const fetchImpl = routeFetch({
      "/openapi.json": jsonResponse({
        paths: {
          ...exactSharedLeasePaths,
          "/v1/soracloud/hf/lease/status": {
            get: {
              ...exactSharedLeaseStatusOperation,
              parameters: [
                ...exactSharedLeaseStatusOperation.parameters,
                {
                  in: "header",
                  name: "x-legacy-mode",
                  required: false,
                  schema: { type: "string" },
                },
              ],
            },
          },
        },
        components: { schemas: exactSharedLeaseSchemas },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.soraCloudHfSharedLease.supported).toBe(false);
    expect(
      inspection.features.soraCloudHfSharedLease.missingOperations,
    ).toContain("CONTRACT /v1/soracloud/hf/lease exact-v1");
  });

  it("fails closed when exact OpenAPI string sets contain duplicates", async () => {
    const duplicateRequiredSchemas = structuredClone(exactSharedLeaseSchemas);
    duplicateRequiredSchemas.SignedHfSharedLeaseJoinRequest.required = [
      "payload",
      "payload",
    ];
    const duplicateEnumSchemas = structuredClone(exactSharedLeaseSchemas);
    const duplicateJoinStorageClass = duplicateEnumSchemas
      .HfSharedLeaseJoinPayload.properties.storage_class as {
      enum: string[];
    };
    const duplicatePoolStorageClass = duplicateEnumSchemas
      .SoraHfSharedLeasePoolV1.properties.storage_class as {
      enum: string[];
    };
    duplicateJoinStorageClass.enum = ["hot", "hot", "cold"];
    duplicatePoolStorageClass.enum = ["hot", "hot", "cold"];

    for (const schemas of [duplicateRequiredSchemas, duplicateEnumSchemas]) {
      const fetchImpl = routeFetch({
        "/openapi.json": jsonResponse({
          paths: exactSharedLeasePaths,
          components: { schemas },
        }),
      });

      const inspection = await inspectEndpoint(network, {
        identityPins: memoryPins(),
        fetchImpl,
      });

      expect(inspection.features.soraCloudHfSharedLease.supported).toBe(false);
      expect(
        inspection.features.soraCloudHfSharedLease.missingOperations,
      ).toContain("CONTRACT /v1/soracloud/hf/lease exact-v1");
    }
  });

  it("checks subscription write routes independently", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          ...operationPaths(FINALIZED_TRANSACTION_OPERATIONS),
          "/v1/subscriptions/plans": { get: {} },
          "/v1/subscriptions/{subscription_id}": { get: {} },
          "/v1/subscriptions": { post: {} },
          "/v1/subscriptions/{subscription_id}/pause": { post: {} },
          "/v1/subscriptions/{subscription_id}/resume": { post: {} },
          "/v1/subscriptions/{subscription_id}/cancel": { post: {} },
          "/v1/subscriptions/{subscription_id}/keep": { post: {} },
        },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.subscriptionWrites.supported).toBe(false);
    expect(
      isEndpointFeatureOperationSupported(
        inspection,
        "subscriptionWrites",
        "POST /v1/subscriptions",
      ),
    ).toBe(true);
    expect(
      isEndpointFeatureOperationSupported(
        inspection,
        "subscriptionWrites",
        "POST /v1/subscriptions/{subscription_id}/pause",
      ),
    ).toBe(true);
    expect(() =>
      assertEndpointFeatureOperationSupported(
        inspection,
        "subscriptionWrites",
        "POST /v1/subscriptions/{subscription_id}/charge-now",
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "endpoint_feature_operation_unsupported",
        feature: "subscriptionWrites",
        operation: "POST /v1/subscriptions/{subscription_id}/charge-now",
      }) satisfies Partial<EndpointFeatureOperationUnsupportedError>,
    );
  });

  it("does not count a subscription route advertised without its quote, submission and finality routes", async () => {
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/openapi.json": jsonResponse({
          paths: {
            "/v1/subscriptions": { post: {} },
            "/v1/subscriptions/{subscription_id}/pause": { post: {} },
          },
        }),
      }),
    });

    for (const operation of [
      "POST /v1/subscriptions",
      "POST /v1/subscriptions/{subscription_id}/pause",
    ]) {
      expect(
        isEndpointFeatureOperationSupported(
          inspection,
          "subscriptionWrites",
          operation,
        ),
      ).toBe(false);
    }
  });

  it("requires the subscription draft, quote, submission, detail and finality routes for a pause", async () => {
    const pause = "POST /v1/subscriptions/{subscription_id}/pause";
    const operations = [
      pause,
      "GET /v1/subscriptions/{subscription_id}",
      ...FINALIZED_TRANSACTION_OPERATIONS,
    ];
    for (const omitted of [null, ...operations]) {
      const inspection = await assertEndpointWriteAuthorized(network, {
        identityPins: memoryPins(),
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/openapi.json": jsonResponse({
            paths: operationPaths(
              operations.filter((operation) => operation !== omitted),
            ),
          }),
        }),
      });
      const check = () =>
        assertEndpointFeatureOperationSupported(
          inspection,
          "subscriptionWrites",
          pause,
        );
      if (omitted) {
        expect(check, `without ${omitted}`).toThrow(
          /endpoint_feature_operation_unsupported/u,
        );
      } else {
        expect(check).not.toThrow();
      }
    }
  });

  it("requires the plan listing only for subscription creation", async () => {
    const create = "POST /v1/subscriptions";
    const pause = "POST /v1/subscriptions/{subscription_id}/pause";
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/openapi.json": jsonResponse({
          paths: operationPaths([
            create,
            pause,
            "GET /v1/subscriptions/{subscription_id}",
            ...FINALIZED_TRANSACTION_OPERATIONS,
          ]),
        }),
      }),
    });
    expect(
      isEndpointFeatureOperationSupported(
        inspection,
        "subscriptionWrites",
        pause,
      ),
    ).toBe(true);
    expect(
      isEndpointFeatureOperationSupported(
        inspection,
        "subscriptionWrites",
        create,
      ),
    ).toBe(false);
  });

  it("blocks a governance draft advertised without its quote or finality operations", async () => {
    const draft = GOVERNANCE_WRITE_ACTIONS["register-citizen"].operation;
    const inspect = async (operations: readonly string[]) =>
      assertEndpointWriteAuthorized(network, {
        identityPins: memoryPins(),
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/openapi.json": jsonResponse({ paths: operationPaths(operations) }),
        }),
      });

    const draftOnly = await inspect([draft]);
    expect(() =>
      assertEndpointFeatureOperationSupported(
        draftOnly,
        "governanceWrites",
        draft,
      ),
    ).toThrow(/endpoint_feature_operation_unsupported/u);

    // The draft also re-reads the capabilities it is authorized against.
    const withoutCapabilitiesRead = await inspect([
      draft,
      ...FINALIZED_TRANSACTION_OPERATIONS,
    ]);
    expect(() =>
      assertEndpointFeatureOperationSupported(
        withoutCapabilitiesRead,
        "governanceWrites",
        draft,
      ),
    ).toThrow(/endpoint_feature_operation_unsupported/u);

    const complete = await inspect([
      draft,
      "GET /v1/gov/capabilities",
      ...FINALIZED_TRANSACTION_OPERATIONS,
    ]);
    expect(() =>
      assertEndpointFeatureOperationSupported(
        complete,
        "governanceWrites",
        draft,
      ),
    ).not.toThrow();
    // The other governance write still answers for its own routes.
    expect(
      isEndpointFeatureOperationSupported(
        complete,
        "governanceWrites",
        GOVERNANCE_WRITE_ACTIONS["propose-validation-fee-policy"].operation,
      ),
    ).toBe(false);
    expect(complete.features.governanceWrites.supported).toBe(false);
  });

  it("requests only the governance operations of the writes the wallet implements", async () => {
    // Everything the current Torii OpenAPI lists under governance drafts,
    // plus the retired private-ballot routes.
    const advertised = [
      ...GOVERNANCE_WRITE_FEATURE_OPERATIONS,
      ...FINALIZED_TRANSACTION_OPERATIONS,
      "POST /v1/gov/ballots/plain",
      "POST /v1/gov/ballots/zk-v1",
      "POST /v1/gov/ballots/zk-v1/ballot-proof",
      "POST /v1/gov/anonymous-ballots",
      "POST /v1/gov/parliament/attempts/draft",
      "GET /v1/gov/parliament/attempts/{governance_attempt_id}",
      "GET /v1/gov/parliament/attempts/{governance_attempt_id}/plan",
      "POST /v1/gov/parliament/transitions/draft",
      "GET /v1/gov/parliament/ballots/{ballot_attempt_id}/casting-context",
      "POST /v1/gov/parliament/ballots/{ballot_attempt_id}/casting-proof",
      "GET /v1/gov/parliament/ballots/{ballot_attempt_id}/release-context",
      "POST /v1/gov/parliament/ballots/{ballot_attempt_id}/partial-release",
    ];
    const inspection = await assertEndpointWriteAuthorized(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/openapi.json": jsonResponse({ paths: operationPaths(advertised) }),
      }),
    });

    expect(inspection.features.governanceWrites).toMatchObject({
      supported: true,
      requiredOperations: [
        "GET /v1/gov/capabilities",
        "POST /v1/gov/citizens/draft",
        "GET /v1/gov/citizens/{account_id}",
        "POST /v1/validation-fee/proposals/draft",
        ...FINALIZED_TRANSACTION_OPERATIONS,
      ],
      missingOperations: [],
    });
    for (const action of Object.values(GOVERNANCE_WRITE_ACTIONS)) {
      assertEndpointFeatureOperationSupported(
        inspection,
        "governanceWrites",
        action.operation,
      );
    }
    // Advertised or not, no ballot, attempt or transition route is a write
    // this wallet can be authorized for.
    for (const operation of advertised.filter(
      (candidate) =>
        candidate.startsWith("POST /v1/gov/") &&
        candidate !== "POST /v1/gov/citizens/draft",
    )) {
      expect(() =>
        assertEndpointFeatureOperationSupported(
          inspection,
          "governanceWrites",
          operation,
        ),
      ).toThrow(EndpointFeatureOperationUnsupportedError);
    }
  });

  it("requires the full transaction route set exactly for the features that submit transactions", async () => {
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/openapi.json": jsonResponse({ paths: {} }),
      }),
    });
    for (const [feature, availability] of Object.entries(inspection.features)) {
      expect(
        FINALIZED_TRANSACTION_OPERATIONS.every((operation) =>
          availability.requiredOperations.includes(operation),
        ),
        feature,
      ).toBe(endpointFeatureSubmitsTransactions(feature as EndpointFeature));
    }
    // An IrohaConnect session is opened by Torii and needs no transaction routes.
    const connect = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/openapi.json": jsonResponse({
          paths: operationPaths(["POST /v1/connect/session"]),
        }),
      }),
    });
    expect(
      isEndpointFeatureOperationSupported(
        connect,
        "irohaConnectSessions",
        "POST /v1/connect/session",
      ),
    ).toBe(true);
  });

  it("reports an unreadable operation inventory independently of a matched identity", async () => {
    for (const openApi of [
      jsonResponse({ paths: null }),
      jsonResponse({ openapi: "3.1.0" }),
      jsonResponse([]),
      new Response("not json", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ]) {
      const inspection = await assertEndpointWriteAuthorized(network, {
        identityPins: memoryPins(),
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/openapi.json": openApi,
        }),
      });
      expect(inspection.identityStatus).toBe("matched");
      expect(inspection.features.kaigiMeetings.source).toBe("unavailable");
      expect(() =>
        assertEndpointFeatureSupported(inspection, "kaigiMeetings"),
      ).toThrow(/inventory is unavailable for kaigiMeetings/u);
      expect(() =>
        assertEndpointFeatureOperationSupported(
          inspection,
          "subscriptionWrites",
          "POST /v1/subscriptions",
        ),
      ).toThrow(/inventory is unavailable for POST \/v1\/subscriptions/u);
    }

    // A readable document without routes is an answer, not a missing inventory.
    const empty = await assertEndpointWriteAuthorized(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/openapi.json": jsonResponse({ paths: {} }),
      }),
    });
    expect(empty.features.kaigiMeetings.source).toBe("openapi");
    expect(() =>
      assertEndpointFeatureSupported(empty, "kaigiMeetings"),
    ).toThrow(/does not advertise the required kaigiMeetings/u);
  });

  it("does not let aliased path parameters satisfy current route contracts", async () => {
    const fetchImpl = routeFetch({
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/subscriptions": { post: {} },
          "/v1/subscriptions/{id}/pause": { post: {} },
          "/v1/subscriptions/{id}/resume": { post: {} },
          "/v1/subscriptions/{id}/cancel": { post: {} },
          "/v1/subscriptions/{id}/keep": { post: {} },
          "/v1/subscriptions/{id}/charge-now": { post: {} },
        },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.subscriptionWrites.supported).toBe(false);
    expect(inspection.features.subscriptionWrites.missingOperations).toContain(
      "POST /v1/subscriptions/{subscription_id}/pause",
    );
    expect(
      isEndpointFeatureOperationSupported(
        inspection,
        "subscriptionWrites",
        "POST /v1/subscriptions/{subscription_id}/pause",
      ),
    ).toBe(false);
  });

  it("does not advertise signing features when the fee quote route is missing", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/pipeline/transactions": { post: {} },
        },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.accountRegistration.supported).toBe(false);
    expect(inspection.features.assetTransfers.supported).toBe(false);
    expect(inspection.features.assetTransfers.missingOperations).toContain(
      "POST /v1/fees/quote",
    );
  });

  it("does not treat empty OpenAPI method placeholders as write routes", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/fees/quote": { post: null },
          "/v1/pipeline/transactions": { post: "unresolved" },
        },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(inspection.features.assetTransfers.supported).toBe(false);
    expect(inspection.features.assetTransfers.missingOperations).toEqual([
      "POST /v1/fees/quote",
      "POST /v1/pipeline/transactions",
      "GET /v1/pipeline/transactions/status",
      "GET /v1/explorer/transactions/{hash}",
      "GET /v1/explorer/blocks/{identifier}",
      "GET /v1/explorer/metrics",
    ]);
  });

  it("requires the complete first-release write-route contract for every feature", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": jsonResponse({
        paths: {
          "/v1/fees/quote": { post: {} },
          "/v1/accounts/onboard": { post: {} },
          ...faucetClaimPaths,
          ...finalizedTransactionEvidencePaths,
          "/v1/pipeline/transactions": { post: {} },
          "/v1/kaigi/calls/{call_id}": { get: {} },
          "/v1/kaigi/calls/{call_id}/signals": { get: {} },
          "/v1/gov/capabilities": { get: {} },
          "/v1/gov/citizens/draft": { post: {} },
          "/v1/gov/citizens/{account_id}": { get: {} },
          "/v1/validation-fee/proposals/draft": { post: {} },
          "/v1/subscriptions/plans": { get: {} },
          "/v1/subscriptions/{subscription_id}": { get: {} },
          "/v1/subscriptions": { post: {} },
          "/v1/subscriptions/{subscription_id}/pause": { post: {} },
          "/v1/subscriptions/{subscription_id}/resume": { post: {} },
          "/v1/subscriptions/{subscription_id}/cancel": { post: {} },
          "/v1/subscriptions/{subscription_id}/keep": { post: {} },
          "/v1/subscriptions/{subscription_id}/charge-now": { post: {} },
          ...exactSharedLeasePaths,
          "/v1/vpn/quotes": { post: {} },
          "/v1/vpn/sessions": { post: {} },
          "/v1/vpn/sessions/{session_id}": { delete: {} },
          "/v1/connect/session": { post: {} },
        },
        components: { schemas: exactSharedLeaseSchemas },
      }),
    });

    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });

    expect(
      Object.entries(inspection.features)
        .filter(([, feature]) => !feature.supported)
        .map(([name, feature]) => [name, feature.missingOperations]),
    ).toEqual([]);
  });

  it("classifies the live Taira identity and route inventory as read-write", async () => {
    // Snapshot of the identity sources and routes served by
    // https://taira.sora.org on 2026-10-13 (after the 2026-10-11 reset).
    const liveRoutes: Record<string, Record<string, object>> = {};
    for (const route of [
      "POST /v1/fees/quote",
      "POST /v1/pipeline/transactions",
      "GET /v1/pipeline/transactions/status",
      "GET /v1/explorer/transactions/{hash}",
      "GET /v1/explorer/blocks/{identifier}",
      "GET /v1/explorer/metrics",
      "GET /v1/accounts/faucet/policy",
      "GET /v1/accounts/faucet/puzzle",
      "POST /v1/accounts/faucet/prepare",
      "POST /v1/accounts/faucet",
      "POST /v1/connect/session",
      "GET /v1/gov/capabilities",
    ]) {
      const [method, path] = route.split(" ");
      liveRoutes[path] = { ...liveRoutes[path], [method.toLowerCase()]: {} };
    }
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        // Live governance capabilities now require canonical request auth.
        "/v1/gov/capabilities": jsonResponse(
          { code: "canonical_authentication_required" },
          401,
        ),
        "/v1/chain/metadata": jsonResponse({ code: "route_not_found" }, 404),
        "/openapi.json": jsonResponse({ paths: liveRoutes }),
      }),
    });
    expect(inspection.identityStatus).toBe("matched");
    expect(inspection.accessMode).toBe("read-write");
    expect(inspection.features.assetTransfers.supported).toBe(true);
    expect(inspection.features.faucetClaim.supported).toBe(true);
    expect(inspection.features.irohaConnectSessions.supported).toBe(true);
    expect(inspection.features.governanceWrites.supported).toBe(false);
  });
});

// The 21-field projection the pinned sibling Torii serves today
// (crates/iroha_torii/src/gov.rs), which `parseGovernanceCapabilitiesV1`
// accepts for the endpoint's pinned NetworkId.
const governanceCapabilitiesPayload = (
  networkId = TEST_TAIRA_NETWORK_ID,
  overrides: Record<string, unknown> = {},
) => currentToriiGovernanceCapabilities(networkId, overrides);

// Preload builds these headers with the account's key; the inspector only
// forwards them, so a marker is enough to prove the request is the caller's.
const governanceRequestInit = {
  method: "GET",
  headers: { "X-Iroha-Account": "canonical-authentication-marker" },
  redirect: "error",
} as const;

// Stands in for preload's vault signer.
const governanceSigner = () => vi.fn(async () => governanceRequestInit);

const transactionOpenApi = (extraOperations: readonly string[] = []) =>
  jsonResponse({
    paths: operationPaths([
      ...FINALIZED_TRANSACTION_OPERATIONS,
      ...extraOperations,
    ]),
  });

const requestedPaths = (fetchImpl: ReturnType<typeof routeFetch>) =>
  fetchImpl.mock.calls.map(([input]) => new URL(String(input)).pathname).sort();

describe("endpoint inspector governance cross-check", () => {
  it("cannot authorize from governance and genesis without public account identity", async () => {
    const routes = identityRoutes();
    delete routes["/v1/accounts/capabilities"];
    const fetchImpl = routeFetch({
      ...routes,
      "/v1/gov/capabilities": jsonResponse(governanceCapabilitiesPayload()),
    });
    const pins = memoryPins();
    await expect(
      assertEndpointWriteAuthorized(network, {
        identityPins: pins,
        governanceRequestBuilder: governanceSigner(),
        fetchImpl,
      }),
    ).rejects.toMatchObject({ code: "endpoint_identity_unverified" });
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    // Without a public identity there is nothing to compare, so the
    // authenticated request is not sent at all.
    expect(requestedPaths(fetchImpl)).not.toContain("/v1/gov/capabilities");
  });

  it("authorizes from public account capabilities when governance capabilities break", async () => {
    for (const broken of [
      jsonResponse({
        ...governanceCapabilitiesPayload(),
        schema: "iroha.governance.capabilities.v2",
      }),
      jsonResponse({ ...governanceCapabilitiesPayload(), version: 2 }),
      jsonResponse({
        ...governanceCapabilitiesPayload(),
        network_id: TEST_TAIRA_GENESIS_HASH,
      }),
      jsonResponse({
        ...governanceCapabilitiesPayload(),
        network_id: TEST_TAIRA_NETWORK_ID.replace("#44D9", "#0000"),
      }),
      jsonResponse({ ...governanceCapabilitiesPayload(), network_prefix: 369 }),
      jsonResponse({
        ...governanceCapabilitiesPayload(),
        network_prefix: "0369",
      }),
      jsonResponse([governanceCapabilitiesPayload()]),
      new Response("{", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
      new Response(JSON.stringify(governanceCapabilitiesPayload()), {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      }),
    ]) {
      const inspection = await assertEndpointWriteAuthorized(network, {
        identityPins: memoryPins(),
        governanceRequestBuilder: governanceSigner(),
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/v1/gov/capabilities": broken,
        }),
      });
      expect(inspection).toMatchObject({
        identityStatus: "matched",
        accessMode: "read-write",
        observed: { networkId: TEST_TAIRA_NETWORK_ID, networkPrefix: 369 },
      });
      expect(inspection.evidence.map((entry) => entry.source)).toEqual([
        "account-capabilities",
        "genesis-block",
      ]);
      expect(getTrustedEndpointIdentityScope(inspection)).toMatchObject({
        observedNetworkPrefix: 369,
        observedGenesisHash: TEST_TAIRA_GENESIS_HASH,
      });
    }
  });

  it("obtains a cross-checked public identity before an account exists", async () => {
    const fetchImpl = routeFetch(identityRoutes());
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl,
    });
    expect(inspection).toMatchObject({
      identityStatus: "matched",
      accessMode: "read-write",
      observed: {
        networkId: TEST_TAIRA_NETWORK_ID,
        networkPrefix: 369,
        genesisHash: TEST_TAIRA_GENESIS_HASH,
      },
    });
    // No account means no authenticated governance request.
    expect(requestedPaths(fetchImpl)).toEqual([
      "/openapi.json",
      "/v1/accounts/capabilities",
      "/v1/explorer/blocks/1",
    ]);
  });

  it.each([
    ["a missing block", null],
    ["height two", { height: 2, prev_block_hash: null }],
    ["a parent hash", { prev_block_hash: TEST_PREVIOUS_TAIRA_NETWORK_ID }],
    ["an omitted parent", { prev_block_hash: undefined }],
    ["an omitted height", { height: undefined }],
  ] as const)(
    "requires a genesis block at height one: rejects %s",
    async (_label, override) => {
      const pins = memoryPins();
      await expect(
        assertEndpointWriteAuthorized(network, {
          identityPins: pins,
          fetchImpl: routeFetch({
            ...identityRoutes(),
            "/v1/explorer/blocks/1": override
              ? jsonResponse({
                  hash: TEST_TAIRA_NETWORK_ID,
                  height: 1,
                  prev_block_hash: null,
                  ...override,
                })
              : jsonResponse({ code: "not_found" }, 404),
          }),
        }),
      ).rejects.toMatchObject({ code: "endpoint_identity_unverified" });
      expect(pins.pinFirstUse).not.toHaveBeenCalled();
    },
  );

  it("keeps feature prerequisites independent of upgraded governance inventory", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/v1/gov/capabilities": jsonResponse(
        governanceCapabilitiesPayload(TEST_TAIRA_NETWORK_ID, {
          supported_routes: [...CURRENT_TORII_GOVERNANCE_ROUTES, "/v1/gov/new"],
          supported_proposal_kinds: [
            ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
            "FUTURE_KIND",
          ],
        }),
      ),
      "/openapi.json": transactionOpenApi(),
    });
    const inspection = await assertEndpointWriteAuthorized(network, {
      identityPins: memoryPins(),
      governanceRequestBuilder: governanceSigner(),
      fetchImpl,
    });
    // The upgraded inventory is still a cross-check, never an identity source.
    expect(inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities",
      "genesis-block",
      "governance-capabilities",
    ]);
    expect(inspection.observed?.networkId).toBe(TEST_TAIRA_NETWORK_ID);

    // Each feature answers only for its own advertised operations.
    assertEndpointFeatureSupported(inspection, "assetTransfers");
    expect(() =>
      assertEndpointFeatureSupported(inspection, "kaigiMeetings"),
    ).toThrow(/signals/u);
    expect(() =>
      assertEndpointFeatureOperationSupported(
        inspection,
        "governanceWrites",
        "POST /v1/gov/citizens/draft",
      ),
    ).toThrow(/citizens\/draft/u);
    expect(() =>
      assertEndpointFeatureSupported(inspection, "governanceWrites"),
    ).toThrow(EndpointFeatureUnsupportedError);
  });

  it("keeps governance and account capabilities consistent when both verify", async () => {
    // Two valid capability observations with different NetworkIds. No genesis
    // response is needed to see that the endpoint contradicts itself. The
    // signed request binds to the NetworkId this wallet already trusts (the
    // origin/master pin plays the role of the archived configured NetworkId).
    const routes = identityRoutes();
    delete routes["/v1/explorer/blocks/1"];
    const pins = memoryPins([testNetworkIdentityPin()]);
    const inspection = await inspectEndpoint(network, {
      identityPins: pins,
      governanceRequestBuilder: governanceSigner(),
      fetchImpl: routeFetch({
        ...routes,
        "/v1/gov/capabilities": jsonResponse(
          governanceCapabilitiesPayload(TEST_PREVIOUS_TAIRA_NETWORK_ID),
        ),
      }),
    });
    expect(inspection.identityStatus).toBe("conflicting");
    expect(inspection.accessMode).toBe("read-only");
    expect(inspection.observed).toBeNull();
    expect(inspection.diagnostic.code).toBe("endpoint_identity_conflict");
    expect(inspection.diagnostic.message).toContain(
      "Governance capabilities report",
    );
    expect(inspection.evidence).toEqual([
      expect.objectContaining({
        source: "account-capabilities",
        identity: expect.objectContaining({
          networkId: TEST_TAIRA_NETWORK_ID,
        }),
      }),
      expect.objectContaining({
        source: "governance-capabilities",
        identity: expect.objectContaining({
          networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
        }),
      }),
    ]);
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    expect(getTrustedEndpointIdentityScope(inspection)).toBeNull();
  });

  it("treats a conflicting governance network prefix as a conflict", async () => {
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      governanceRequestBuilder: governanceSigner(),
      fetchImpl: routeFetch({
        ...identityRoutes(),
        "/v1/gov/capabilities": jsonResponse(
          governanceCapabilitiesPayload(TEST_TAIRA_NETWORK_ID, {
            network_prefix: "753",
          }),
        ),
      }),
    });
    expect(inspection.identityStatus).toBe("conflicting");
  });

  it("forwards the caller's authenticated request once and without retrying", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/v1/gov/capabilities": new Response("{}", {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": "0" },
      }),
    });
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      governanceRequestBuilder: governanceSigner(),
      fetchImpl,
    });
    // The canonical authentication nonce is single-use.
    const governanceCalls = fetchImpl.mock.calls.filter(
      ([input]) => new URL(String(input)).pathname === "/v1/gov/capabilities",
    );
    expect(governanceCalls).toHaveLength(1);
    const init = (governanceCalls[0] as unknown as [unknown, RequestInit])[1];
    expect(init).toMatchObject({
      method: "GET",
      headers: governanceRequestInit.headers,
      redirect: "error",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(inspection.identityStatus).toBe("matched");
  });

  it("uses the longer identity budget by default", () => {
    expect(ENDPOINT_IDENTITY_TIMEOUT_MS).toBe(15_000);
  });
});

describe("endpoint write authorization through the wallet gate", () => {
  const authorize = (
    input: {
      feature: EndpointFeature;
      operation?: string;
    },
    options: {
      routes: Parameters<typeof routeFetch>[0];
      pins?: ReturnType<typeof memoryPins>;
      governance?: boolean;
      timeoutMs?: number;
    },
  ) =>
    authorizeEndpointWrite(
      { ...network, ...input },
      {
        identityPins: options.pins ?? memoryPins(),
        fetchImpl: routeFetch(options.routes),
        ...(options.governance === false
          ? {}
          : { governanceRequestBuilder: governanceSigner() }),
        ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
      },
    );

  it("agreement: allows a write whose exact operations are advertised", async () => {
    const pause = "POST /v1/subscriptions/{subscription_id}/pause";
    const routes = {
      ...identityRoutes(),
      "/v1/gov/capabilities": jsonResponse(governanceCapabilitiesPayload()),
      "/openapi.json": transactionOpenApi([
        pause,
        "GET /v1/subscriptions/{subscription_id}",
      ]),
    };
    const pins = memoryPins();
    const transfer = await authorize(
      { feature: "assetTransfers" },
      { routes, pins },
    );
    expect(transfer.networkId).toBe(TEST_TAIRA_NETWORK_ID);
    expect(transfer.endpointScope).toMatchObject({
      observedNetworkPrefix: 369,
      observedGenesisHash: TEST_TAIRA_GENESIS_HASH,
    });
    expect(transfer.inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities",
      "genesis-block",
      "governance-capabilities",
    ]);
    await expect(pins.read(network.toriiUrl)).resolves.toMatchObject({
      networkId: TEST_TAIRA_NETWORK_ID,
    });

    await expect(
      authorize(
        { feature: "subscriptionWrites", operation: pause },
        { routes },
      ),
    ).resolves.toMatchObject({ networkId: TEST_TAIRA_NETWORK_ID });

    // Agreement about identity does not lend a feature operations it lacks.
    await expect(
      authorize({ feature: "subscriptionWrites" }, { routes }),
    ).rejects.toBeInstanceOf(EndpointFeatureUnsupportedError);
    await expect(
      authorize(
        { feature: "subscriptionWrites", operation: "POST /v1/subscriptions" },
        { routes },
      ),
    ).rejects.toBeInstanceOf(EndpointFeatureOperationUnsupportedError);
    await expect(
      authorize({ feature: "governanceWrites" }, { routes }),
    ).rejects.toBeInstanceOf(EndpointFeatureUnsupportedError);
  });

  it("agreement: reads the projection the pinned Torii serves today", async () => {
    const authorization = await authorize(
      { feature: "assetTransfers" },
      {
        routes: {
          ...identityRoutes(),
          "/v1/gov/capabilities": jsonResponse(governanceCapabilitiesPayload()),
          "/openapi.json": transactionOpenApi(),
        },
      },
    );
    expect(
      authorization.inspection.evidence.map((entry) => entry.source),
    ).toContain("governance-capabilities");
    // The cross-checked document is also the full write contract.
    expect(
      parseGovernanceCapabilitiesV1(
        governanceCapabilitiesPayload(),
        authorization.networkId,
      ).supportedRoutes,
    ).toEqual([...CURRENT_TORII_GOVERNANCE_ROUTES]);
  });

  it("agreement: authorizes each governance write for its own operations only", async () => {
    const citizenDraft = GOVERNANCE_WRITE_ACTIONS["register-citizen"].operation;
    const proposalDraft =
      GOVERNANCE_WRITE_ACTIONS["propose-validation-fee-policy"].operation;
    // Citizen registration is complete; the proposal lacks its citizenship
    // read, and the endpoint also advertises the refused ZK ballot draft.
    const routes = {
      ...identityRoutes(),
      "/v1/gov/capabilities": jsonResponse(governanceCapabilitiesPayload()),
      "/openapi.json": transactionOpenApi([
        "GET /v1/gov/capabilities",
        citizenDraft,
        proposalDraft,
        "POST /v1/gov/ballots/zk-v1",
      ]),
    };
    await expect(
      authorize(
        { feature: "governanceWrites", operation: citizenDraft },
        { routes },
      ),
    ).resolves.toMatchObject({ networkId: TEST_TAIRA_NETWORK_ID });
    for (const operation of [proposalDraft, "POST /v1/gov/ballots/zk-v1"]) {
      await expect(
        authorize({ feature: "governanceWrites", operation }, { routes }),
      ).rejects.toBeInstanceOf(EndpointFeatureOperationUnsupportedError);
    }
    await expect(
      authorize({ feature: "governanceWrites" }, { routes }),
    ).rejects.toBeInstanceOf(EndpointFeatureUnsupportedError);
  });

  it("disagreement: blocks every write when governance reports another NetworkId", async () => {
    for (const governance of [
      governanceCapabilitiesPayload(TEST_PREVIOUS_TAIRA_NETWORK_ID),
    ]) {
      const routes = {
        ...identityRoutes(),
        "/v1/gov/capabilities": jsonResponse(governance),
        "/openapi.json": transactionOpenApi(),
      };
      // The same endpoint is writable when the cross-check is not available.
      await expect(
        authorize({ feature: "assetTransfers" }, { routes, governance: false }),
      ).resolves.toMatchObject({ networkId: TEST_TAIRA_NETWORK_ID });

      const pins = memoryPins([
        testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
      ]);
      for (const feature of ["assetTransfers", "stakingWrites"] as const) {
        const blocked = await authorize({ feature }, { routes, pins }).catch(
          (error: unknown) => error,
        );
        expect(blocked).toBeInstanceOf(EndpointWriteBlockedError);
        expect(blocked).toMatchObject({
          code: "endpoint_identity_conflict",
          inspection: { identityStatus: "conflicting", observed: null },
        });
      }
      // A contradicted identity never replaces the trusted one.
      expect(pins.pinFirstUse).not.toHaveBeenCalled();
      await expect(pins.read(network.toriiUrl)).resolves.toMatchObject({
        networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      });
    }
  });

  it.each([
    [
      "401",
      () => jsonResponse({ code: "canonical_authentication_required" }, 401),
    ],
    ["404", () => jsonResponse({ code: "route_not_found" }, 404)],
    ["503", () => jsonResponse({ code: "unavailable" }, 503)],
    [
      "a transport failure",
      () => {
        throw new Error("socket hang up");
      },
    ],
  ] as const)(
    "unavailability: keeps the public identity when governance answers %s",
    async (_label, governance) => {
      const routes = {
        ...identityRoutes(),
        "/v1/gov/capabilities": governance,
        "/openapi.json": transactionOpenApi(),
      };
      const transfer = await authorize(
        { feature: "assetTransfers" },
        { routes },
      );
      expect(transfer.networkId).toBe(TEST_TAIRA_NETWORK_ID);
      expect(transfer.inspection.identityStatus).toBe("matched");
      expect(transfer.inspection.evidence.map((entry) => entry.source)).toEqual(
        ["account-capabilities", "genesis-block"],
      );
      // Writes depend only on the feature's own contract.
      await expect(
        authorize({ feature: "governanceWrites" }, { routes }),
      ).rejects.toMatchObject({
        code: "endpoint_feature_unsupported",
        feature: "governanceWrites",
      });
    },
  );

  it("unavailability: keeps the public identity when governance times out", async () => {
    let governanceSignal: AbortSignal | undefined;
    const base = routeFetch({
      ...identityRoutes(),
      "/openapi.json": transactionOpenApi(),
    });
    const fetchImpl = vi.fn(
      async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
        if (new URL(String(input)).pathname !== "/v1/gov/capabilities") {
          return base(input);
        }
        governanceSignal = init?.signal ?? undefined;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(init.signal?.reason),
          );
        });
      },
    );
    const authorization = await authorizeEndpointWrite(
      { ...network, feature: "assetTransfers" },
      {
        identityPins: memoryPins(),
        governanceRequestBuilder: governanceSigner(),
        fetchImpl,
        timeoutMs: 50,
      },
    );
    expect(governanceSignal?.aborted).toBe(true);
    expect(authorization.networkId).toBe(TEST_TAIRA_NETWORK_ID);
    expect(
      authorization.inspection.evidence.map((entry) => entry.source),
    ).toEqual(["account-capabilities", "genesis-block"]);
  });

  it("harmless upgrade: stays allowed and keeps the cross-check when governance adds routes, kinds and fields", async () => {
    const upgraded = (networkId: string) =>
      governanceCapabilitiesPayload(networkId, {
        supported_routes: [
          ...CURRENT_TORII_GOVERNANCE_ROUTES,
          "/v1/gov/future/{id}",
        ],
        supported_proposal_kinds: [
          ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
          "FUTURE_PROPOSAL_KIND",
        ],
        future_governance_field: "added by a network upgrade",
      });
    const routes = (networkId: string) => ({
      ...identityRoutes(),
      "/v1/gov/capabilities": jsonResponse(upgraded(networkId)),
      "/openapi.json": transactionOpenApi(),
    });

    const allowed = await authorize(
      { feature: "assetTransfers" },
      { routes: routes(TEST_TAIRA_NETWORK_ID) },
    );
    expect(allowed.networkId).toBe(TEST_TAIRA_NETWORK_ID);
    expect(allowed.inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities",
      "genesis-block",
      "governance-capabilities",
    ]);

    // The upgrade does not buy the endpoint a way around the cross-check.
    await expect(
      authorize(
        { feature: "assetTransfers" },
        { routes: routes(TEST_PREVIOUS_TAIRA_NETWORK_ID) },
      ),
    ).rejects.toMatchObject({ code: "endpoint_identity_conflict" });
  });

  it("changed genesis: blocks writes when block 1 is not the advertised NetworkId", async () => {
    const pins = memoryPins([testNetworkIdentityPin()]);
    const routes = {
      ...identityRoutes({ genesisHash: TEST_RESET_TAIRA_NETWORK_ID }),
      // Governance agreeing with account capabilities cannot outvote genesis.
      "/v1/gov/capabilities": jsonResponse(governanceCapabilitiesPayload()),
      "/openapi.json": transactionOpenApi(),
    };
    for (const governance of [true, false]) {
      const blocked = await authorize(
        { feature: "assetTransfers" },
        { routes, pins, governance },
      ).catch((error: unknown) => error);
      expect(blocked).toBeInstanceOf(EndpointWriteBlockedError);
      expect(blocked).toMatchObject({
        code: "endpoint_identity_conflict",
        inspection: { identityStatus: "conflicting", observed: null },
      });
    }
    expect(pins.pinFirstUse).not.toHaveBeenCalled();
    await expect(pins.read(network.toriiUrl)).resolves.toEqual(
      testNetworkIdentityPin(),
    );
  });

  it("requires a feature for every write", async () => {
    await expect(
      authorizeEndpointWrite(
        network as unknown as Parameters<typeof authorizeEndpointWrite>[0],
        {
          identityPins: memoryPins(),
          fetchImpl: routeFetch({
            ...identityRoutes(),
            "/openapi.json": transactionOpenApi(),
          }),
        },
      ),
    ).rejects.toThrow();
  });
});

describe("vault-signed governance cross-check through the wallet gate", () => {
  // Stands in for preload's vault signer: it records when it is asked to sign
  // and returns headers bound to the NetworkId it was given.
  const signer = (result: "sign" | "skip" | Error = "sign") =>
    vi.fn<GovernanceCrossCheckRequestBuilder>(async (context) => {
      if (result instanceof Error) throw result;
      if (result === "skip") return null;
      return {
        ...governanceRequestInit,
        headers: { "X-Iroha-Network": context.networkId },
      };
    });

  const governanceCalls = (fetchImpl: ReturnType<typeof routeFetch>) =>
    fetchImpl.mock.calls.filter(
      ([input]) => new URL(String(input)).pathname === "/v1/gov/capabilities",
    ) as unknown as Array<[unknown, RequestInit]>;

  it("agreement: signs after identity and feature checks pass, bound to the verified NetworkId", async () => {
    const sign = signer();
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/v1/gov/capabilities": jsonResponse(governanceCapabilitiesPayload()),
      "/openapi.json": transactionOpenApi(),
    });
    const authorization = await authorizeEndpointWrite(
      { ...network, feature: "assetTransfers" },
      {
        identityPins: memoryPins([testNetworkIdentityPin()]),
        fetchImpl,
        governanceRequestBuilder: sign,
      },
    );
    expect(sign).toHaveBeenCalledTimes(1);
    expect(sign.mock.calls[0]?.[0]).toMatchObject({
      toriiUrl: network.toriiUrl,
      networkId: TEST_TAIRA_NETWORK_ID,
      networkPrefix: 369,
    });
    const [[, init]] = governanceCalls(fetchImpl);
    expect(init.headers).toEqual({ "X-Iroha-Network": TEST_TAIRA_NETWORK_ID });
    expect(authorization.networkId).toBe(TEST_TAIRA_NETWORK_ID);
    expect(
      authorization.inspection.evidence.map((entry) => entry.source),
    ).toEqual([
      "account-capabilities",
      "genesis-block",
      "governance-capabilities",
    ]);
  });

  it("disagreement: blocks the write and never adopts the contradicted identity", async () => {
    for (const initialPins of [[], [testNetworkIdentityPin()]]) {
      const pins = memoryPins(initialPins);
      const blocked = await authorizeEndpointWrite(
        { ...network, feature: "assetTransfers" },
        {
          identityPins: pins,
          fetchImpl: routeFetch({
            ...identityRoutes(),
            "/v1/gov/capabilities": jsonResponse(
              governanceCapabilitiesPayload(TEST_PREVIOUS_TAIRA_NETWORK_ID),
            ),
            "/openapi.json": transactionOpenApi(),
          }),
          governanceRequestBuilder: signer(),
        },
      ).catch((error: unknown) => error);
      expect(blocked).toBeInstanceOf(EndpointWriteBlockedError);
      expect(blocked).toMatchObject({
        code: "endpoint_identity_conflict",
        inspection: { identityStatus: "conflicting", observed: null },
      });
      expect(pins.pinFirstUse).not.toHaveBeenCalled();
    }
  });

  it.each([
    ["401", () => jsonResponse({ code: "unauthorized" }, 401)],
    ["404", () => jsonResponse({ code: "route_not_found" }, 404)],
  ] as const)(
    "unavailability: governance %s leaves the public identity and the feature's own contract in charge",
    async (_label, governance) => {
      const routes = {
        ...identityRoutes(),
        "/v1/gov/capabilities": governance,
        "/openapi.json": transactionOpenApi(),
      };
      const transfer = await authorizeEndpointWrite(
        { ...network, feature: "assetTransfers" },
        {
          identityPins: memoryPins(),
          fetchImpl: routeFetch(routes),
          governanceRequestBuilder: signer(),
        },
      );
      expect(transfer.networkId).toBe(TEST_TAIRA_NETWORK_ID);
      expect(transfer.inspection.evidence.map((entry) => entry.source)).toEqual(
        ["account-capabilities", "genesis-block"],
      );
      const sign = signer();
      await expect(
        authorizeEndpointWrite(
          { ...network, feature: "kaigiMeetings" },
          {
            identityPins: memoryPins(),
            fetchImpl: routeFetch(routes),
            governanceRequestBuilder: sign,
          },
        ),
      ).rejects.toMatchObject({
        code: "endpoint_feature_unsupported",
        feature: "kaigiMeetings",
      });
      // A write the endpoint cannot serve never reaches the vault.
      expect(sign).not.toHaveBeenCalled();
    },
  );

  it("harmless upgrade: a governance inventory with extra routes, kinds and fields keeps writes allowed", async () => {
    const upgraded = {
      ...governanceCapabilitiesPayload(),
      supported_routes: [...CURRENT_TORII_GOVERNANCE_ROUTES, "/v1/gov/new"],
      supported_proposal_kinds: [
        ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
        "FUTURE_KIND",
      ],
      future_governance_field: { added: true },
    };
    const authorization = await authorizeEndpointWrite(
      { ...network, feature: "stakingWrites" },
      {
        identityPins: memoryPins([testNetworkIdentityPin()]),
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/v1/gov/capabilities": jsonResponse(upgraded),
          "/openapi.json": transactionOpenApi(),
        }),
        governanceRequestBuilder: signer(),
      },
    );
    expect(authorization.networkId).toBe(TEST_TAIRA_NETWORK_ID);
    expect(
      authorization.inspection.evidence.map((entry) => entry.source),
    ).toContain("governance-capabilities");
  });

  it.each([
    [
      "a changed genesis hash",
      identityRoutes({ genesisHash: TEST_RESET_TAIRA_NETWORK_ID }),
      network,
    ],
    [
      "a missing genesis block",
      (() => {
        const routes = identityRoutes();
        delete routes["/v1/explorer/blocks/1"];
        return routes;
      })(),
      network,
    ],
    ["a mismatched prefix", identityRoutes({ networkPrefix: 753 }), network],
    [
      "a custom endpoint",
      identityRoutes(),
      { ...network, toriiUrl: "https://torii.example.test" },
    ],
  ] as const)(
    "blocks %s before the vault is asked to sign",
    async (_label, routes, target) => {
      const sign = signer();
      const pins = memoryPins([testNetworkIdentityPin()]);
      await expect(
        authorizeEndpointWrite(
          { ...target, feature: "assetTransfers" },
          {
            identityPins: pins,
            fetchImpl: routeFetch({
              ...routes,
              "/v1/gov/capabilities": jsonResponse(
                governanceCapabilitiesPayload(),
              ),
              "/openapi.json": transactionOpenApi(),
            }),
            governanceRequestBuilder: sign,
          },
        ),
      ).rejects.toBeInstanceOf(EndpointWriteBlockedError);
      expect(sign).not.toHaveBeenCalled();
      expect(pins.pinFirstUse).not.toHaveBeenCalled();
    },
  );

  it("does not sign for an operation the endpoint does not advertise", async () => {
    const sign = signer();
    await expect(
      authorizeEndpointWrite(
        {
          ...network,
          feature: "subscriptionWrites",
          operation: "POST /v1/subscriptions",
        },
        {
          identityPins: memoryPins(),
          fetchImpl: routeFetch({
            ...identityRoutes(),
            "/openapi.json": transactionOpenApi([
              "POST /v1/subscriptions",
              "GET /v1/subscriptions/{subscription_id}",
            ]),
          }),
          governanceRequestBuilder: sign,
        },
      ),
    ).rejects.toBeInstanceOf(EndpointFeatureOperationUnsupportedError);
    expect(sign).not.toHaveBeenCalled();
  });

  it("skips the cross-check when the account cannot sign, but rethrows a native binding fault", async () => {
    const routes = () =>
      routeFetch({
        ...identityRoutes(),
        "/v1/gov/capabilities": jsonResponse(
          governanceCapabilitiesPayload(TEST_PREVIOUS_TAIRA_NETWORK_ID),
        ),
        "/openapi.json": transactionOpenApi(),
      });
    for (const sign of [signer("skip"), signer(new Error("vault locked"))]) {
      const fetchImpl = routes();
      const authorization = await authorizeEndpointWrite(
        { ...network, feature: "assetTransfers" },
        {
          identityPins: memoryPins(),
          fetchImpl,
          governanceRequestBuilder: sign,
        },
      );
      expect(sign).toHaveBeenCalledTimes(1);
      expect(governanceCalls(fetchImpl)).toHaveLength(0);
      expect(authorization.networkId).toBe(TEST_TAIRA_NETWORK_ID);
    }
    const nativeFailure = Object.assign(
      new Error("Native binding required; source verification failed."),
      { code: "ERR_IROHA_NATIVE_BINDING" },
    );
    await expect(
      authorizeEndpointWrite(
        { ...network, feature: "assetTransfers" },
        {
          identityPins: memoryPins(),
          fetchImpl: routes(),
          governanceRequestBuilder: signer(nativeFailure),
        },
      ),
    ).rejects.toBe(nativeFailure);
  });

  it("never signs without an identity this wallet trusts", async () => {
    const routes = identityRoutes();
    delete routes["/v1/explorer/blocks/1"];
    const governance = jsonResponse(
      governanceCapabilitiesPayload(TEST_PREVIOUS_TAIRA_NETWORK_ID),
    );
    // No pin and no genesis: nothing trusted to bind canonical auth to.
    const unbound = signer();
    const inspection = await inspectEndpoint(network, {
      identityPins: memoryPins(),
      fetchImpl: routeFetch({ ...routes, "/v1/gov/capabilities": governance }),
      governanceRequestBuilder: unbound,
    });
    expect(unbound).not.toHaveBeenCalled();
    expect(inspection.identityStatus).toBe("unverified");

    // A pin for another network is not trusted for this endpoint's identity.
    const foreign = signer();
    await inspectEndpoint(network, {
      identityPins: memoryPins([
        testNetworkIdentityPin({ networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID }),
      ]),
      fetchImpl: routeFetch({ ...routes, "/v1/gov/capabilities": governance }),
      governanceRequestBuilder: foreign,
    });
    expect(foreign).not.toHaveBeenCalled();

    // The pinned identity still reported by account capabilities is trusted.
    const pinned = signer();
    await inspectEndpoint(network, {
      identityPins: memoryPins([testNetworkIdentityPin()]),
      fetchImpl: routeFetch({ ...routes, "/v1/gov/capabilities": governance }),
      governanceRequestBuilder: pinned,
    });
    expect(pinned.mock.calls[0]?.[0]).toMatchObject({
      networkId: TEST_TAIRA_NETWORK_ID,
      publicSourcesAgree: false,
    });
  });

  it("gives the OpenAPI inventory its own response budget", async () => {
    const fetchImpl = routeFetch({
      ...identityRoutes(),
      "/openapi.json": transactionOpenApi(),
    });
    await inspectEndpoint(network, { identityPins: memoryPins(), fetchImpl });
    const budgets = Object.fromEntries(
      fetchImpl.mock.calls.map((call) => [
        new URL(String(call[0])).pathname,
        (call as unknown[])[2],
      ]),
    );
    expect(budgets["/openapi.json"]).toEqual({
      maxResponseBytes: 32 * 1024 * 1024,
    });
    expect(budgets["/v1/accounts/capabilities"]).toBeUndefined();
    expect(budgets["/v1/explorer/blocks/1"]).toBeUndefined();
  });

  it.each([
    ["omitted", undefined],
    ["empty", []],
    ["duplicated", ["ed25519", "ed25519"]],
    ["unknown", ["ed25519", "rsa"]],
    ["non-canonical", ["Ed25519"]],
  ] as const)(
    "does not accept account capabilities with %s allowed_signing",
    async (_label, allowedSigning) => {
      const pins = memoryPins();
      const inspection = await inspectEndpoint(network, {
        identityPins: pins,
        fetchImpl: routeFetch({
          ...identityRoutes(),
          "/v1/accounts/capabilities": jsonResponse({
            schema_version: 1,
            network_id: TEST_TAIRA_NETWORK_ID,
            network_prefix: 369,
            ...(allowedSigning === undefined
              ? {}
              : { allowed_signing: allowedSigning }),
          }),
        }),
      });
      expect(inspection.identityStatus).toBe("unverified");
      expect(pins.pinFirstUse).not.toHaveBeenCalled();
    },
  );
});
