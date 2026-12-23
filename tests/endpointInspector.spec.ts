// @vitest-environment node
import { NetworkId } from "@iroha/iroha-js";
import { describe, expect, it, vi } from "vitest";
import {
  EndpointWriteBlockedError,
  assertEndpointFeatureSupported,
  assertEndpointFeatureOperationSupported,
  assertEndpointWriteAuthorized,
  getTrustedEndpointIdentityScope,
  inspectEndpoint,
} from "../electron/endpointInspector";
import {
  GOVERNANCE_BODY_KEYS,
  GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
  GOVERNANCE_SUPPORTED_ROUTES,
} from "../electron/governanceCapabilities";

const networkId = NetworkId.fromBytes(new Uint8Array(32).fill(9)).literal;
const otherNetworkId = NetworkId.fromBytes(new Uint8Array(32).fill(11)).literal;
const chainId = "fc56984b-2be7-431d-840e-21514d1883f0";
const archivedGenesis =
  "hash:CC62233AC63EC4131207A35C28B84D5FB22F0C954BD7B2D0F2EDC50541117121#1C42";
const escrow =
  "testQｹｷWFDZyﾊ3jhfYvﾄ3ﾄNSrｱiﾘﾋw8ｽrｸNYﾊﾖｽ6ETﾋQkhﾄﾂｵﾗMｽaHnｿ5ﾛ1ﾘpｾ597M2EB";

const network = {
  toriiUrl: "https://taira.sora.org",
  chainId,
  networkId,
  networkPrefix: 369,
};

const governanceCapabilities = (id = networkId) => ({
  schema: "iroha.governance.capabilities.v1",
  version: 1,
  network_id: id,
  current_height: "42000",
  network_prefix: "369",
  abi_version: "1",
  data_model_version: "5",
  proposal_backed_referendum_ballots_supported: false,
  standalone_plain_ballots_supported: true,
  standalone_zk_ballots_supported: false,
  citizenship_asset_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  citizenship_bond_amount: "10000",
  citizenship_escrow_account: escrow,
  voting_asset_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  min_bond_amount: "150",
  bond_escrow_account: escrow,
  min_enactment_delay: "600",
  invitation_phase_blocks: "10",
  target_body_sizes: Object.fromEntries(
    GOVERNANCE_BODY_KEYS.map((body) => [body, "3"]),
  ),
  supported_proposal_kinds: [...GOVERNANCE_SUPPORTED_PROPOSAL_KINDS],
  supported_routes: [...GOVERNANCE_SUPPORTED_ROUTES],
});

const accountCapabilities = (id = networkId, prefix = 369) => ({
  schema_version: 1,
  network_id: id,
  network_prefix: prefix,
  allowed_signing: ["ed25519", "secp256k1"],
  future_metadata: { ignored: true },
});

const jsonResponse = (payload: unknown, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const routeFetch = (
  routes: Record<string, Response | (() => Response | Promise<Response>)>,
) =>
  vi.fn(async (input: Parameters<typeof fetch>[0]) => {
    const path = new URL(String(input)).pathname;
    const route = routes[path];
    if (!route) return jsonResponse({ code: "route_not_found" }, 404);
    return typeof route === "function" ? await route() : route.clone();
  });

const governanceRequestInit = {
  method: "GET",
  headers: {},
  redirect: "error",
} as const;
const genesis = { hash: networkId, height: 1, prev_block_hash: null };

describe("endpoint inspector", () => {
  it("cannot authorize from governance and genesis without public account identity", async () => {
    await expect(
      assertEndpointWriteAuthorized(network, {
        governanceRequestInit,
        fetchImpl: routeFetch({
          "/v1/gov/capabilities": jsonResponse(governanceCapabilities()),
          "/v1/explorer/blocks/1": jsonResponse(genesis),
        }),
      }),
    ).rejects.toMatchObject({ code: "endpoint_identity_unverified" });
  });

  it("authorizes from public account capabilities when governance capabilities break", async () => {
    const inspection = await assertEndpointWriteAuthorized(network, {
      governanceRequestInit,
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
        "/v1/explorer/blocks/1": jsonResponse(genesis),
        "/v1/gov/capabilities": jsonResponse({
          ...governanceCapabilities(),
          future_governance_field: "added by a network upgrade",
        }),
      }),
    });
    expect(inspection).toMatchObject({
      identityStatus: "matched",
      accessMode: "read-write",
      observed: { networkId, networkPrefix: 369 },
    });
    expect(inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities-v1",
    ]);
    expect(getTrustedEndpointIdentityScope(inspection)).toMatchObject({
      observedNetworkId: networkId,
      observedNetworkPrefix: 369,
    });
  });

  it.each([
    { ...network, toriiUrl: "https://custom.example" },
    { ...network, toriiUrl: "https://taira.sora.org/proxy" },
    { ...network, chainId: "00000000-0000-0000-0000-000000000000" },
  ])(
    "refuses writes on non-release profiles even when identity sources agree",
    async (profile) => {
      await expect(
        assertEndpointWriteAuthorized(profile, {
          fetchImpl: routeFetch({
            [new URL(profile.toriiUrl).pathname.replace(/\/$/, "") +
            "/v1/accounts/capabilities"]: jsonResponse(accountCapabilities()),
            [new URL(profile.toriiUrl).pathname.replace(/\/$/, "") +
            "/v1/explorer/blocks/1"]: jsonResponse(genesis),
          }),
        }),
      ).rejects.toMatchObject({ code: "endpoint_read_only" });
    },
  );

  it("obtains a cross-checked public identity before an account exists", async () => {
    const fetchImpl = routeFetch({
      "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
      "/v1/explorer/blocks/1": jsonResponse(genesis),
    });
    const inspection = await inspectEndpoint(network, { fetchImpl });
    expect(inspection).toMatchObject({
      identityStatus: "matched",
      accessMode: "read-write",
      observed: {
        networkId,
        networkPrefix: 369,
        genesisHash: networkId.slice(5, 69).toLowerCase(),
      },
    });
    expect(
      fetchImpl.mock.calls
        .map(([input]) => new URL(String(input)).pathname)
        .sort(),
    ).toEqual([
      "/openapi.json",
      "/v1/accounts/capabilities",
      "/v1/explorer/blocks/1",
    ]);
  });

  it.each([
    null,
    { ...genesis, height: 2 },
    { ...genesis, prev_block_hash: otherNetworkId },
    { hash: networkId },
  ])("requires a genesis block at height one", async (block) => {
    await expect(
      assertEndpointWriteAuthorized(network, {
        fetchImpl: routeFetch({
          "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
          "/v1/explorer/blocks/1": jsonResponse(block, block ? 200 : 404),
        }),
      }),
    ).rejects.toMatchObject({ code: "endpoint_identity_unverified" });
  });

  it("keeps feature prerequisites independent of upgraded governance inventory", async () => {
    const inspection = await assertEndpointWriteAuthorized(network, {
      governanceRequestInit,
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
        "/v1/explorer/blocks/1": jsonResponse(genesis),
        "/v1/gov/capabilities": jsonResponse({
          ...governanceCapabilities(),
          supported_routes: [...GOVERNANCE_SUPPORTED_ROUTES, "/v1/gov/new"],
          supported_proposal_kinds: [
            ...GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
            "FUTURE_KIND",
          ],
        }),
        "/openapi.json": jsonResponse({
          paths: {
            "/v1/fees/quote": { post: {} },
            "/v1/pipeline/transactions": { post: {} },
            "/v1/pipeline/transactions/status": { get: {} },
            "/v1/explorer/transactions/{hash}": { get: {} },
            "/v1/explorer/blocks/{identifier}": { get: {} },
          },
        }),
      }),
    });
    expect(inspection.evidence.map((entry) => entry.source)).toEqual([
      "account-capabilities-v1",
      "governance-capabilities-v1",
    ]);
    assertEndpointFeatureSupported(inspection, "assetTransfers");
    expect(() =>
      assertEndpointFeatureSupported(inspection, "kaigiMeetings"),
    ).toThrow(/signals/u);
    expect(() =>
      assertEndpointFeatureOperationSupported(
        inspection,
        "governanceWrites",
        "POST /v1/gov/parliament/attempts/draft",
      ),
    ).toThrow(/attempts/u);
  });

  it("reports an unreadable operation inventory independently of a matched identity", async () => {
    const inspection = await assertEndpointWriteAuthorized(network, {
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
        "/v1/explorer/blocks/1": jsonResponse(genesis),
        "/openapi.json": jsonResponse({ paths: null }),
      }),
    });
    expect(inspection.features.kaigiMeetings.source).toBe("unavailable");
    expect(() =>
      assertEndpointFeatureSupported(inspection, "kaigiMeetings"),
    ).toThrow(/inventory is unavailable/);
  });

  it("blocks a governance draft advertised without its quote or finality operations", async () => {
    const inspection = await assertEndpointWriteAuthorized(network, {
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
        "/v1/explorer/blocks/1": jsonResponse(genesis),
        "/openapi.json": jsonResponse({
          paths: { "/v1/gov/parliament/attempts/draft": { post: {} } },
        }),
      }),
    });
    expect(() =>
      assertEndpointFeatureOperationSupported(
        inspection,
        "governanceWrites",
        "POST /v1/gov/parliament/attempts/draft",
      ),
    ).toThrow(/endpoint_feature_operation_unsupported/);
  });

  it("requires the subscription draft, quote, submission, detail and finality routes for a pause", async () => {
    const operations = [
      ["post", "/v1/subscriptions/{subscription_id}/pause"],
      ["post", "/v1/fees/quote"],
      ["post", "/v1/pipeline/transactions"],
      ["get", "/v1/subscriptions/{subscription_id}"],
      ["get", "/v1/pipeline/transactions/status"],
      ["get", "/v1/explorer/transactions/{hash}"],
      ["get", "/v1/explorer/blocks/{identifier}"],
    ] as const;
    const pause = "POST /v1/subscriptions/{subscription_id}/pause";
    for (const omitted of [null, ...operations]) {
      const inspection = await assertEndpointWriteAuthorized(network, {
        fetchImpl: routeFetch({
          "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
          "/v1/explorer/blocks/1": jsonResponse(genesis),
          "/openapi.json": jsonResponse({
            paths: Object.fromEntries(
              operations
                .filter((op) => op !== omitted)
                .map(([method, route]) => [route, { [method]: {} }]),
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
      if (omitted)
        expect(check).toThrow(/endpoint_feature_operation_unsupported/u);
      else expect(check).not.toThrow();
    }
  });

  it("keeps governance and account capabilities consistent when both verify", async () => {
    const inspection = await inspectEndpoint(network, {
      governanceRequestInit,
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
        "/v1/gov/capabilities": jsonResponse(
          governanceCapabilities(otherNetworkId),
        ),
      }),
    });
    expect(inspection.identityStatus).toBe("conflicting");
    expect(inspection.accessMode).toBe("read-only");
  });

  it("blocks when the genesis block contradicts account capabilities", async () => {
    const inspection = await inspectEndpoint(network, {
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(accountCapabilities()),
        "/v1/explorer/blocks/1": jsonResponse({
          ...genesis,
          hash: otherNetworkId,
        }),
      }),
    });
    expect(inspection.identityStatus).toBe("conflicting");
    expect(inspection.diagnostic.code).toBe("endpoint_identity_conflict");
  });

  it.each([
    ["NetworkId", accountCapabilities(otherNetworkId)],
    ["network prefix", accountCapabilities(networkId, 753)],
  ])("blocks a mismatched account capabilities %s", async (_label, payload) => {
    const inspection = await inspectEndpoint(network, {
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(payload),
      }),
    });
    expect(inspection.identityStatus).toBe("mismatched");
    expect(inspection.accessMode).toBe("read-only");
  });

  it("does not accept account capabilities missing required fields", async () => {
    const { network_prefix: _omitted, ...incomplete } = accountCapabilities();
    void _omitted;
    const inspection = await inspectEndpoint(network, {
      fetchImpl: routeFetch({
        "/v1/accounts/capabilities": jsonResponse(incomplete),
      }),
    });
    expect(inspection.identityStatus).toBe("unverified");
    expect(inspection.evidence).toEqual([]);
  });

  it("blocks a mismatched NetworkId", async () => {
    await expect(
      assertEndpointWriteAuthorized(network, {
        fetchImpl: routeFetch({
          "/v1/accounts/capabilities": jsonResponse(
            accountCapabilities(otherNetworkId),
          ),
          "/v1/explorer/blocks/1": jsonResponse({
            ...genesis,
            hash: otherNetworkId,
          }),
        }),
      }),
    ).rejects.toBeInstanceOf(EndpointWriteBlockedError);
  });

  it("keeps reachable endpoints without public account identity read-only", async () => {
    const inspection = await inspectEndpoint(network, {
      fetchImpl: routeFetch({}),
    });
    expect(inspection.identityStatus).toBe("unverified");
    expect(inspection.observed).toBeNull();
    expect(getTrustedEndpointIdentityScope(inspection)).toBeNull();
  });

  it("always blocks the archived deployment fingerprint", async () => {
    const inspection = await inspectEndpoint(network, {
      fetchImpl: routeFetch({
        "/v1/explorer/blocks/1": jsonResponse({ hash: archivedGenesis }),
      }),
    });
    expect(inspection.identityStatus).toBe("blocked");
    expect(inspection.diagnostic.code).toBe("endpoint_deployment_blocked");
  });

  it.each([
    archivedGenesis.slice(5, 69).toLowerCase(),
    archivedGenesis.replace("#1C42", "#0000"),
    `${archivedGenesis}\n`,
  ])("rejects a noncanonical genesis hash: %s", async (hash) => {
    const inspection = await inspectEndpoint(network, {
      fetchImpl: routeFetch({
        "/v1/explorer/blocks/1": jsonResponse({ hash }),
      }),
    });
    expect(inspection.identityStatus).toBe("unverified");
    expect(inspection.accessMode).toBe("read-only");
    expect(inspection.evidence).toEqual([]);
  });

  it("limits concurrent probes", async () => {
    let active = 0;
    let maximum = 0;
    const fetchImpl = vi.fn(async () => {
      active += 1;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return jsonResponse({ code: "route_not_found" }, 404);
    });
    await inspectEndpoint(network, { fetchImpl, governanceRequestInit });
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    expect(maximum).toBeLessThanOrEqual(2);
  });
});
