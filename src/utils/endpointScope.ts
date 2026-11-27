import { normalizeEndpointUrl } from "./endpoint";
import { normalizeNetworkIdLiteral } from "./networkId";
import type {
  EndpointIdentityEvidenceSource,
  EndpointInspection,
} from "../types/endpointInspection";

export const ENDPOINT_DERIVED_STORAGE_VERSION = "v3";

export interface EndpointIdentityScopeInput {
  toriiUrl: string;
  observedNetworkId: string;
  observedNetworkPrefix: number;
}

export interface EndpointIdentityScope {
  origin: string;
  networkId: string;
  networkPrefix: number;
  storageSegment: string;
}

const normalizeStorageDimension = (value: string, label: string) => {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`${label} is required for endpoint-derived storage.`);
  }
  return encodeURIComponent(normalized);
};

export const buildEndpointIdentityScope = (
  input: EndpointIdentityScopeInput,
): EndpointIdentityScope => {
  const endpoint = new URL(normalizeEndpointUrl(input.toriiUrl));
  if (endpoint.username || endpoint.password) {
    throw new Error(
      "Endpoint credentials are not allowed in endpoint-derived storage scope.",
    );
  }
  const origin = endpoint.origin;
  const networkId = normalizeNetworkIdLiteral(
    input.observedNetworkId,
    "Observed NetworkId",
  );
  if (
    !Number.isInteger(input.observedNetworkPrefix) ||
    input.observedNetworkPrefix < 0 ||
    input.observedNetworkPrefix > 0xffff
  ) {
    throw new Error(
      "Observed network prefix must be an integer between 0 and 65535.",
    );
  }
  return {
    origin,
    networkId,
    networkPrefix: input.observedNetworkPrefix,
    storageSegment: [
      ENDPOINT_DERIVED_STORAGE_VERSION,
      encodeURIComponent(origin),
      encodeURIComponent(networkId),
      String(input.observedNetworkPrefix),
    ].join(":"),
  };
};

export const buildEndpointDerivedStorageKey = (
  namespace: string,
  input: EndpointIdentityScopeInput,
  dimensions: string[] = [],
): string => {
  const normalizedNamespace = namespace.trim().replace(/:+$/u, "");
  if (!normalizedNamespace) {
    throw new Error("Storage namespace is required.");
  }
  const scope = buildEndpointIdentityScope(input);
  const suffix = dimensions.map((value, index) =>
    normalizeStorageDimension(value, `Storage dimension ${index + 1}`),
  );
  return [normalizedNamespace, scope.storageSegment, ...suffix].join(":");
};

// Only the public account bootstrap supplies the identity used to scope wallet data.
export const isAuthoritativeEndpointIdentitySource = (
  source: EndpointIdentityEvidenceSource,
): boolean => source === "account-capabilities-v1";

export const getTrustedEndpointIdentityScopeInput = (
  inspection: EndpointInspection,
): EndpointIdentityScopeInput | null => {
  if (
    !inspection.observed?.networkId ||
    inspection.identityStatus !== "matched"
  ) {
    return null;
  }
  const hasMatchingAuthoritativeEvidence = inspection.evidence.some(
    (entry) =>
      isAuthoritativeEndpointIdentitySource(entry.source) &&
      entry.identity.networkId === inspection.observed?.networkId &&
      entry.identity.networkPrefix === inspection.observed?.networkPrefix,
  );
  if (!hasMatchingAuthoritativeEvidence) {
    return null;
  }
  return {
    toriiUrl: inspection.toriiUrl,
    observedNetworkId: inspection.observed.networkId,
    observedNetworkPrefix: inspection.observed.networkPrefix,
  };
};

export const buildTrustedEndpointIdentityScope = (
  inspection: EndpointInspection,
): EndpointIdentityScope | null => {
  const input = getTrustedEndpointIdentityScopeInput(inspection);
  return input ? buildEndpointIdentityScope(input) : null;
};
