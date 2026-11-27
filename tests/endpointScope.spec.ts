import { NetworkId } from "@iroha/iroha-js";
import { describe, expect, it } from "vitest";
import {
  buildEndpointDerivedStorageKey,
  buildEndpointIdentityScope,
  buildTrustedEndpointIdentityScope,
} from "@/utils/endpointScope";
import type { EndpointInspection } from "@/types/endpointInspection";

const networkId = NetworkId.fromBytes(new Uint8Array(32).fill(7)).literal;
const endpoint = {
  toriiUrl: "https://TAIRA.sora.org",
  observedNetworkId: networkId,
  observedNetworkPrefix: 369,
};

const inspection = (
  identityStatus: EndpointInspection["identityStatus"] = "matched",
): EndpointInspection => ({
  schema: "iroha.wallet.endpoint-inspection.v1",
  toriiUrl: endpoint.toriiUrl,
  expected: { networkId, networkPrefix: 369 },
  observed: { networkId, networkPrefix: 369 },
  identityStatus,
  accessMode: identityStatus === "matched" ? "read-write" : "read-only",
  checkedAtMs: 1,
  evidence: [
    {
      source: "account-capabilities-v1",
      identity: { networkId, networkPrefix: 369 },
      observedAtMs: 1,
    },
  ],
  features: {} as EndpointInspection["features"],
  diagnostic: {
    code:
      identityStatus === "matched"
        ? "endpoint_identity_matched"
        : "endpoint_identity_unverified",
    message: "fixture",
  },
});

describe("endpoint-derived storage scope", () => {
  it("binds storage to origin, exact NetworkId, and I105 prefix", () => {
    const scope = buildEndpointIdentityScope(endpoint);
    expect(scope).toEqual({
      origin: "https://taira.sora.org",
      networkId,
      networkPrefix: 369,
      storageSegment: `v3:https%3A%2F%2Ftaira.sora.org:${encodeURIComponent(networkId)}:369`,
    });
  });

  it("isolates NetworkIds, prefixes, and opaque dimensions", () => {
    const otherNetworkId = NetworkId.fromBytes(
      new Uint8Array(32).fill(9),
    ).literal;
    const keys = [
      buildEndpointDerivedStorageKey("wallet", endpoint, ["Alice"]),
      buildEndpointDerivedStorageKey(
        "wallet",
        { ...endpoint, observedNetworkId: otherNetworkId },
        ["Alice"],
      ),
      buildEndpointDerivedStorageKey(
        "wallet",
        { ...endpoint, observedNetworkPrefix: 753 },
        ["Alice"],
      ),
      buildEndpointDerivedStorageKey("wallet", endpoint, ["alice"]),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("rejects incomplete or non-canonical identity input", () => {
    expect(() =>
      buildEndpointIdentityScope({
        ...endpoint,
        toriiUrl: endpoint.toriiUrl + "?ignored=true",
      }),
    ).toThrow("query or fragment");
    expect(() =>
      buildEndpointIdentityScope({ ...endpoint, observedNetworkId: "" }),
    ).toThrow("Observed NetworkId is required");
    expect(() =>
      buildEndpointDerivedStorageKey("wallet", endpoint, [""]),
    ).toThrow("Storage dimension 1 is required");
    expect(() =>
      buildEndpointIdentityScope({
        ...endpoint,
        toriiUrl: "https://user:secret@taira.sora.org",
      }),
    ).toThrow("Endpoint URL must not include credentials");
  });

  it("trusts only a matched exact public account identity", () => {
    expect(buildTrustedEndpointIdentityScope(inspection())).toMatchObject({
      networkId,
      networkPrefix: 369,
    });
    expect(
      buildTrustedEndpointIdentityScope(inspection("unverified")),
    ).toBeNull();
    const withoutAccountEvidence = inspection();
    withoutAccountEvidence.evidence[0]!.source = "governance-capabilities-v1";
    expect(
      buildTrustedEndpointIdentityScope(withoutAccountEvidence),
    ).toBeNull();
  });
});
