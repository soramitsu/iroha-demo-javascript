import { isReleaseWriteProfile } from "../src/utils/firstReleaseNetworkIdentity";
import { ToriiClient } from "@iroha/iroha-js";
import { parseGovernanceCapabilitiesV1 } from "./governanceCapabilities";
import { parseRetryAfterMs, withBoundedHttpGetRetry } from "./httpReadRetry";
import { nodeFetch, type NodeFetchOptions } from "./nodeFetch";
import { explorerHashHex } from "./transactionFinality";
import { normalizeChainMetadata } from "../src/utils/chainMetadata";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import { normalizeOptionalNetworkIdLiteral } from "../src/utils/networkId";
import {
  FINALIZED_TRANSACTION_OPERATIONS,
  isEndpointFeatureOperationSupported,
  normalizeEndpointOperation,
} from "../src/utils/endpointFeatures";
export { isEndpointFeatureOperationSupported } from "../src/utils/endpointFeatures";
import type {
  EndpointChainIdentity,
  EndpointDiagnostic,
  EndpointFeature,
  EndpointFeatureMap,
  EndpointIdentityEvidence,
  EndpointInspection,
  EndpointNetworkContext,
} from "../src/types/endpointInspection";
import {
  getTrustedEndpointIdentityScopeInput,
  isAuthoritativeEndpointIdentitySource,
  type EndpointIdentityScopeInput,
} from "../src/utils/endpointScope";

type FetchLike = (
  input: Parameters<typeof fetch>[0],
  init?: RequestInit,
  options?: NodeFetchOptions,
) => Promise<Response>;

type EndpointInspectorOptions = {
  fetchImpl?: FetchLike;
  now?: () => number;
  timeoutMs?: number;
  governanceRequestInit?: Readonly<{
    method: "GET";
    headers: HeadersInit;
    redirect: "error";
  }>;
};

type ProbeResult = {
  reachedEndpoint: boolean;
  evidence: EndpointIdentityEvidence[];
  openApiOperations?: string[];
  genesisNetworkId?: string;
};

export const ENDPOINT_IDENTITY_TIMEOUT_MS = 15_000;
// The public OpenAPI document is several MiB on TAIRA.
const OPENAPI_TIMEOUT_MS = 45_000;
const OPENAPI_MAX_BYTES = 32 * 1024 * 1024;
const ENDPOINT_PROBE_CONCURRENCY = 2;
const HTTP_DISCOVERY_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
] as const;
const FEATURE_OPERATION_REQUIREMENTS: Record<
  EndpointFeature,
  readonly string[]
> = {
  accountRegistration: FINALIZED_TRANSACTION_OPERATIONS,
  assetTransfers: FINALIZED_TRANSACTION_OPERATIONS,
  kaigiMeetings: [
    "GET /v1/kaigi/calls/{call_id}",
    "GET /v1/kaigi/calls/{call_id}/signals",
    ...FINALIZED_TRANSACTION_OPERATIONS,
  ],
  governanceWrites: [
    "POST /v1/gov/citizens/draft",
    "POST /v1/gov/parliament/attempts/draft",
    "POST /v1/gov/parliament/transitions/draft",
    ...FINALIZED_TRANSACTION_OPERATIONS,
  ],
  stakingWrites: FINALIZED_TRANSACTION_OPERATIONS,
  subscriptionWrites: [
    "GET /v1/subscriptions/plans",
    "GET /v1/subscriptions/{subscription_id}",
    "POST /v1/subscriptions",
    "POST /v1/subscriptions/{subscription_id}/pause",
    "POST /v1/subscriptions/{subscription_id}/resume",
    "POST /v1/subscriptions/{subscription_id}/cancel",
    "POST /v1/subscriptions/{subscription_id}/keep",
    "POST /v1/subscriptions/{subscription_id}/charge-now",
    ...FINALIZED_TRANSACTION_OPERATIONS,
  ],
  soraCloudLeases: [
    "POST /v1/soracloud/hf/lease/join",
    "GET /v1/soracloud/hf/lease/status",
    ...FINALIZED_TRANSACTION_OPERATIONS,
  ],
  vpnSessions: [
    "GET /v1/vpn/profile",
    "POST /v1/vpn/quotes",
    "POST /v1/vpn/sessions",
    "GET /v1/vpn/sessions/{session_id}",
    "GET /v1/vpn/receipts",
    "POST /v1/vpn/receipts",
    ...FINALIZED_TRANSACTION_OPERATIONS,
  ],
  irohaConnectSessions: ["POST /v1/connect/session"],
};

// This retained archived-deployment fingerprint can only deny a connection.
// It must never be used to authorize a write.
const BLOCKED_DEPLOYMENT_FINGERPRINTS: ReadonlyArray<{
  genesisHash: string;
  identity: EndpointChainIdentity;
}> = [
  {
    genesisHash:
      "cc62233ac63ec4131207a35c28b84d5fb22f0c954bd7b2d0f2edc50541117121",
    identity: {
      chainId: "809574f5-fee7-5e69-bfcf-52451e42d50f",
      networkPrefix: 369,
      genesisHash:
        "cc62233ac63ec4131207a35c28b84d5fb22f0c954bd7b2d0f2edc50541117121",
    },
  },
];

const evidenceFor = (
  source: EndpointIdentityEvidence["source"],
  identity: EndpointChainIdentity,
  observedAtMs: number,
): EndpointIdentityEvidence => ({
  source,
  identity,
  observedAtMs,
});

const fetchWithTimeout = async (
  fetchImpl: FetchLike,
  endpoint: string,
  timeoutMs: number,
  fetchOptions?: NodeFetchOptions,
): Promise<Response> => {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("Endpoint probe timed out.")),
    timeoutMs,
  );
  try {
    let lastRateLimitedResponse: Response | null = null;
    try {
      return await withBoundedHttpGetRetry(
        async () => {
          const response = await fetchImpl(
            endpoint,
            {
              method: "GET",
              headers: { Accept: "application/json" },
              signal: controller.signal,
            },
            fetchOptions,
          );
          if (response.status !== 429) {
            return response;
          }
          lastRateLimitedResponse = response;
          throw Object.assign(new Error("Endpoint probe was rate limited."), {
            status: 429,
            retryAfterMs: parseRetryAfterMs(
              response.headers.get("retry-after"),
            ),
          });
        },
        { signal: controller.signal },
      );
    } catch (error) {
      if (lastRateLimitedResponse) {
        return lastRateLimitedResponse;
      }
      throw error;
    }
  } finally {
    clearTimeout(timeout);
  }
};

const fetchCanonicalWithTimeout = async (
  fetchImpl: FetchLike,
  endpoint: string,
  timeoutMs: number,
  requestInit: NonNullable<EndpointInspectorOptions["governanceRequestInit"]>,
): Promise<Response> => {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new Error("Endpoint probe timed out.")),
    timeoutMs,
  );
  try {
    return await fetchImpl(endpoint, {
      ...requestInit,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
};

const runEndpointProbes = async (
  probes: Array<() => Promise<ProbeResult>>,
): Promise<ProbeResult[]> => {
  const results = new Array<ProbeResult>(probes.length);
  let nextProbe = 0;
  const worker = async () => {
    while (nextProbe < probes.length) {
      const index = nextProbe;
      nextProbe += 1;
      results[index] = await probes[index]();
    }
  };
  await Promise.all(
    Array.from(
      { length: Math.min(ENDPOINT_PROBE_CONCURRENCY, probes.length) },
      () => worker(),
    ),
  );
  return results;
};

const parseJsonResponse = async (response: Response): Promise<unknown> => {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("json")) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const readOpenApiWriteOperations = (payload: unknown): string[] | undefined => {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    !("paths" in payload)
  ) {
    return undefined;
  }
  const paths = (payload as { paths?: unknown }).paths;
  if (!paths || typeof paths !== "object" || Array.isArray(paths)) {
    return undefined;
  }
  const operations: string[] = [];
  for (const [path, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== "object" || Array.isArray(pathItem)) {
      continue;
    }
    for (const method of HTTP_DISCOVERY_METHODS) {
      const operation = (pathItem as Record<string, unknown>)[method];
      if (
        operation &&
        typeof operation === "object" &&
        !Array.isArray(operation)
      ) {
        operations.push(`${method.toUpperCase()} ${path}`);
      }
    }
  }
  return operations;
};

const probeOpenApi = async (
  baseUrl: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
): Promise<ProbeResult> => {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      fetchImpl,
      `${baseUrl}/openapi.json`,
      timeoutMs,
      { maxResponseBytes: OPENAPI_MAX_BYTES },
    );
  } catch {
    return { reachedEndpoint: false, evidence: [] };
  }
  if (!response.ok) {
    return { reachedEndpoint: true, evidence: [] };
  }
  return {
    reachedEndpoint: true,
    evidence: [],
    openApiOperations: readOpenApiWriteOperations(
      await parseJsonResponse(response),
    ),
  };
};

const featureMapFor = (
  openApiOperations: string[] | null,
): EndpointFeatureMap => {
  const advertised = new Set(
    (openApiOperations ?? []).map(normalizeEndpointOperation),
  );
  return Object.fromEntries(
    Object.entries(FEATURE_OPERATION_REQUIREMENTS).map(
      ([feature, requiredOperations]) => {
        const missingOperations = requiredOperations.filter(
          (operation) => !advertised.has(normalizeEndpointOperation(operation)),
        );
        return [
          feature,
          {
            supported:
              openApiOperations !== null && missingOperations.length === 0,
            source: openApiOperations === null ? "unavailable" : "openapi",
            requiredOperations: [...requiredOperations],
            missingOperations:
              openApiOperations === null
                ? [...requiredOperations]
                : missingOperations,
          },
        ];
      },
    ),
  ) as EndpointFeatureMap;
};

// Public account-bootstrap capabilities are the SDK's endpoint identity source
// (see `discoverNetworkIdentity`). The SDK reader validates the four required
// V1 fields and ignores unrelated metadata, so additive network upgrades keep
// identity verifiable. Governance contract changes must never block writes.
const probeAccountCapabilities = async (
  baseUrl: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
  observedAtMs: number,
): Promise<ProbeResult> => {
  let reachedEndpoint = false;
  const signal = AbortSignal.timeout(timeoutMs);
  const client = new ToriiClient(baseUrl, {
    fetchImpl: (input: Parameters<typeof fetch>[0], init?: RequestInit) =>
      withBoundedHttpGetRetry(
        async () => {
          const response = await fetchImpl(input, init);
          reachedEndpoint = true;
          if (response.status !== 429) {
            return response;
          }
          throw Object.assign(new Error("Endpoint probe was rate limited."), {
            status: 429,
            retryAfterMs: parseRetryAfterMs(
              response.headers.get("retry-after"),
            ),
          });
        },
        { signal },
      ),
    maxRetries: 0,
  });
  try {
    const capabilities = await client.getAccountCapabilities({ signal });
    return {
      reachedEndpoint: true,
      evidence: [
        evidenceFor(
          "account-capabilities-v1",
          {
            networkId: capabilities.network_id,
            networkPrefix: capabilities.network_prefix,
          },
          observedAtMs,
        ),
      ],
    };
  } catch {
    return { reachedEndpoint, evidence: [] };
  }
};

const probeGovernanceCapabilities = async (
  baseUrl: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
  observedAtMs: number,
  requestInit: NonNullable<EndpointInspectorOptions["governanceRequestInit"]>,
): Promise<ProbeResult> => {
  let response: Response;
  try {
    const endpoint = `${baseUrl}/v1/gov/capabilities`;
    response = await fetchCanonicalWithTimeout(
      fetchImpl,
      endpoint,
      timeoutMs,
      requestInit,
    );
  } catch {
    return { reachedEndpoint: false, evidence: [] };
  }
  if (!response.ok) {
    return { reachedEndpoint: true, evidence: [] };
  }
  try {
    const payload = await parseJsonResponse(response);
    const capabilities = parseGovernanceCapabilitiesV1(payload);
    return {
      reachedEndpoint: true,
      evidence: [
        evidenceFor(
          "governance-capabilities-v1",
          {
            networkId: capabilities.networkId,
            networkPrefix: capabilities.networkPrefix,
          },
          observedAtMs,
        ),
      ],
    };
  } catch {
    return { reachedEndpoint: true, evidence: [] };
  }
};

const probeGenesisFingerprint = async (
  baseUrl: string,
  fetchImpl: FetchLike,
  timeoutMs: number,
  observedAtMs: number,
): Promise<ProbeResult> => {
  let response: Response;
  try {
    response = await fetchWithTimeout(
      fetchImpl,
      `${baseUrl}/v1/explorer/blocks/1`,
      timeoutMs,
    );
  } catch {
    return { reachedEndpoint: false, evidence: [] };
  }
  if (!response.ok) {
    return { reachedEndpoint: true, evidence: [] };
  }
  try {
    const payload = await parseJsonResponse(response);
    const record =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : null;
    const genesisHash = explorerHashHex(record?.hash, "Genesis block hash");
    const blocked = BLOCKED_DEPLOYMENT_FINGERPRINTS.find(
      (entry) => entry.genesisHash === genesisHash,
    );
    return {
      reachedEndpoint: true,
      // The canonical genesis hash literal is the deployment NetworkId.
      genesisNetworkId:
        record?.height === 1 && record.prev_block_hash === null
          ? (record.hash as string)
          : undefined,
      evidence: blocked
        ? [
            evidenceFor(
              "blocked-deployment-fingerprint",
              blocked.identity,
              observedAtMs,
            ),
          ]
        : [],
    };
  } catch {
    return { reachedEndpoint: true, evidence: [] };
  }
};

const identitiesConflict = (evidence: EndpointIdentityEvidence[]) => {
  if (evidence.length < 2) {
    return false;
  }
  const first = evidence[0].identity;
  return evidence.slice(1).some(({ identity }) => {
    if (
      (identity.chainId !== undefined &&
        first.chainId !== undefined &&
        identity.chainId !== first.chainId) ||
      (identity.networkId !== undefined &&
        first.networkId !== undefined &&
        identity.networkId !== first.networkId) ||
      identity.networkPrefix !== first.networkPrefix
    ) {
      return true;
    }
    return Boolean(
      identity.genesisHash &&
        first.genesisHash &&
        identity.genesisHash !== first.genesisHash,
    );
  });
};

const identitiesMatch = (
  expected: EndpointChainIdentity,
  observed: EndpointChainIdentity,
) =>
  (!observed.chainId || expected.chainId === observed.chainId) &&
  (!expected.networkId || expected.networkId === observed.networkId) &&
  expected.networkPrefix === observed.networkPrefix &&
  (!expected.genesisHash ||
    !observed.genesisHash ||
    expected.genesisHash === observed.genesisHash);

const diagnosticFor = (input: {
  status: EndpointInspection["identityStatus"];
  expected: EndpointChainIdentity;
  observed: EndpointChainIdentity | null;
}): EndpointDiagnostic => {
  switch (input.status) {
    case "matched":
      return {
        code: "endpoint_identity_matched",
        message: "Endpoint identity matches the configured network.",
      };
    case "mismatched":
      return {
        code: "endpoint_identity_mismatch",
        message: `Endpoint reports NetworkId "${input.observed?.networkId ?? "unknown"}" with network prefix "${input.observed?.networkPrefix ?? "unknown"}", but the wallet is configured for NetworkId "${input.expected.networkId ?? "missing"}" with network prefix "${input.expected.networkPrefix}". Reads remain available; writes are blocked.`,
      };
    case "blocked":
      return {
        code: "endpoint_deployment_blocked",
        message:
          "This endpoint is a known archived deployment. Reads remain available; writes are blocked even when its archived identity is selected.",
      };
    case "conflicting":
      return {
        code: "endpoint_identity_conflict",
        message:
          "Endpoint identity sources disagree. Reads remain available; writes are blocked.",
      };
    case "unverified":
      return {
        code: "endpoint_identity_unverified",
        message:
          "Endpoint did not provide authoritative chain identity. Reads remain available; writes are blocked.",
      };
    case "unreachable":
      return {
        code: "endpoint_unreachable",
        message:
          "Endpoint identity could not be checked because the endpoint is unreachable.",
      };
  }
};

export const inspectEndpoint = async (
  input: EndpointNetworkContext,
  options: EndpointInspectorOptions = {},
): Promise<EndpointInspection> => {
  const toriiUrl = normalizeEndpointUrl(input.toriiUrl);
  const expected = normalizeChainMetadata({
    chainId: input.chainId,
    networkPrefix: input.networkPrefix,
  });
  const expectedNetworkId = normalizeOptionalNetworkIdLiteral(
    input.networkId,
    "Configured networkId",
  );
  const expectedIdentity: EndpointChainIdentity = {
    ...expected,
    ...(expectedNetworkId ? { networkId: expectedNetworkId } : {}),
  };
  const now = options.now ?? Date.now;
  const observedAtMs = now();
  const fetchImpl = options.fetchImpl ?? nodeFetch;
  const timeoutMs = options.timeoutMs ?? ENDPOINT_IDENTITY_TIMEOUT_MS;

  const governanceRequestInit = options.governanceRequestInit;
  const results = await runEndpointProbes([
    () =>
      probeAccountCapabilities(toriiUrl, fetchImpl, timeoutMs, observedAtMs),
    () => probeGenesisFingerprint(toriiUrl, fetchImpl, timeoutMs, observedAtMs),
    ...(governanceRequestInit
      ? [
          () =>
            probeGovernanceCapabilities(
              toriiUrl,
              fetchImpl,
              timeoutMs,
              observedAtMs,
              governanceRequestInit,
            ),
        ]
      : []),
    () =>
      probeOpenApi(
        toriiUrl,
        fetchImpl,
        options.timeoutMs ?? OPENAPI_TIMEOUT_MS,
      ),
  ]);

  const reachedEndpoint = results.some((result) => result.reachedEndpoint);
  const evidence = results.flatMap((result) => result.evidence);
  const hasBlockedDeploymentIdentity = evidence.some((entry) =>
    BLOCKED_DEPLOYMENT_FINGERPRINTS.some(
      (blocked) =>
        blocked.identity.chainId === entry.identity.chainId &&
        blocked.identity.networkPrefix === entry.identity.networkPrefix,
    ),
  );
  const openApiOperations =
    results.find((result) => result.openApiOperations !== undefined)
      ?.openApiOperations ?? null;
  const genesisNetworkId =
    results.find((result) => result.genesisNetworkId !== undefined)
      ?.genesisNetworkId ?? null;
  const accountIdentity = evidence.find((entry) =>
    isAuthoritativeEndpointIdentitySource(entry.source),
  )?.identity;
  const genesisContradictsIdentity = Boolean(
    accountIdentity &&
      genesisNetworkId &&
      genesisNetworkId !== accountIdentity.networkId,
  );
  const observed =
    accountIdentity && genesisNetworkId === accountIdentity.networkId
      ? {
          ...accountIdentity,
          genesisHash: explorerHashHex(genesisNetworkId, "Genesis block hash"),
        }
      : (accountIdentity ?? evidence[0]?.identity ?? null);
  let identityStatus: EndpointInspection["identityStatus"];
  if (!reachedEndpoint) {
    identityStatus = "unreachable";
  } else if (hasBlockedDeploymentIdentity) {
    identityStatus = "blocked";
  } else if (identitiesConflict(evidence) || genesisContradictsIdentity) {
    identityStatus = "conflicting";
  } else if (!accountIdentity) {
    identityStatus = "unverified";
  } else {
    const matchesExpected = identitiesMatch(expectedIdentity, accountIdentity);
    if (!matchesExpected) {
      identityStatus = "mismatched";
    } else if (!expectedNetworkId || !genesisNetworkId) {
      identityStatus = "unverified";
    } else {
      identityStatus = "matched";
    }
  }

  return {
    schema: "iroha.wallet.endpoint-inspection.v1",
    toriiUrl,
    expected: expectedIdentity,
    observed,
    identityStatus,
    accessMode:
      identityStatus === "matched" &&
      isReleaseWriteProfile(toriiUrl, expected.chainId, expected.networkPrefix)
        ? "read-write"
        : identityStatus === "unreachable"
          ? "offline"
          : "read-only",
    checkedAtMs: observedAtMs,
    evidence,
    features: featureMapFor(openApiOperations),
    diagnostic:
      identityStatus === "matched" &&
      !isReleaseWriteProfile(toriiUrl, expected.chainId, expected.networkPrefix)
        ? {
            code: "endpoint_read_only",
            message:
              "This endpoint is available for reads. Writes require an official release network profile.",
          }
        : diagnosticFor({
            status: identityStatus,
            expected: expectedIdentity,
            observed,
          }),
  };
};

export const getTrustedEndpointIdentityScope = (
  inspection: EndpointInspection,
): EndpointIdentityScopeInput | null =>
  getTrustedEndpointIdentityScopeInput(inspection);

export class EndpointWriteBlockedError extends Error {
  readonly code:
    | "endpoint_read_only"
    | "endpoint_identity_mismatch"
    | "endpoint_deployment_blocked"
    | "endpoint_identity_conflict"
    | "endpoint_identity_unverified"
    | "endpoint_unreachable";

  readonly inspection: EndpointInspection;

  constructor(inspection: EndpointInspection) {
    const code =
      inspection.diagnostic.code === "endpoint_identity_matched"
        ? "endpoint_identity_unverified"
        : inspection.diagnostic.code;
    super(`[${code}] ${inspection.diagnostic.message}`);
    this.name = "EndpointWriteBlockedError";
    this.code = code;
    this.inspection = inspection;
  }
}

export class EndpointFeatureUnsupportedError extends Error {
  readonly code = "endpoint_feature_unsupported";
  readonly feature: EndpointFeature;
  readonly inspection: EndpointInspection;

  constructor(inspection: EndpointInspection, feature: EndpointFeature) {
    const availability = inspection.features[feature];
    const missing = availability.missingOperations.join(", ");
    super(
      availability.source === "unavailable"
        ? `[endpoint_feature_unsupported] Endpoint operation inventory is unavailable for ${feature}.`
        : `[endpoint_feature_unsupported] Endpoint does not advertise the required ${feature} write operations${missing ? `: ${missing}` : "."}`,
    );
    this.name = "EndpointFeatureUnsupportedError";
    this.feature = feature;
    this.inspection = inspection;
  }
}

export class EndpointFeatureOperationUnsupportedError extends Error {
  readonly code = "endpoint_feature_operation_unsupported";
  readonly feature: EndpointFeature;
  readonly operation: string;
  readonly inspection: EndpointInspection;

  constructor(
    inspection: EndpointInspection,
    feature: EndpointFeature,
    operation: string,
  ) {
    super(
      inspection.features[feature].source === "unavailable"
        ? `[endpoint_feature_operation_unsupported] Endpoint operation inventory is unavailable for ${operation}.`
        : `[endpoint_feature_operation_unsupported] Endpoint does not advertise the required operations for ${operation} (${feature}).`,
    );
    this.name = "EndpointFeatureOperationUnsupportedError";
    this.feature = feature;
    this.operation = operation;
    this.inspection = inspection;
  }
}

export const assertEndpointFeatureOperationSupported = (
  inspection: EndpointInspection,
  feature: EndpointFeature,
  operation: string,
): void => {
  if (!isEndpointFeatureOperationSupported(inspection, feature, operation)) {
    throw new EndpointFeatureOperationUnsupportedError(
      inspection,
      feature,
      operation,
    );
  }
};

export const assertEndpointFeatureSupported = (
  inspection: EndpointInspection,
  feature: EndpointFeature,
): void => {
  if (!inspection.features[feature].supported) {
    throw new EndpointFeatureUnsupportedError(inspection, feature);
  }
};

export const assertEndpointWriteAuthorized = async (
  input: EndpointNetworkContext,
  options: EndpointInspectorOptions = {},
): Promise<EndpointInspection> => {
  const inspection = await inspectEndpoint(input, options);
  if (inspection.accessMode !== "read-write") {
    throw new EndpointWriteBlockedError(inspection);
  }
  return inspection;
};
