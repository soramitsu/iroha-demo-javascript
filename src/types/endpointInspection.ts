export type EndpointIdentityStatus =
  | "matched"
  | "mismatched"
  | "blocked"
  | "conflicting"
  | "unverified"
  | "unreachable";

export type EndpointAccessMode = "read-write" | "read-only" | "offline";

export type EndpointFeature =
  | "accountRegistration"
  | "assetTransfers"
  | "kaigiMeetings"
  | "governanceWrites"
  | "stakingWrites"
  | "subscriptionWrites"
  | "soraCloudLeases"
  | "vpnSessions"
  | "irohaConnectSessions";

export interface EndpointFeatureAvailability {
  supported: boolean;
  source: "openapi" | "unavailable";
  requiredOperations: string[];
  missingOperations: string[];
}

export type EndpointFeatureMap = Record<
  EndpointFeature,
  EndpointFeatureAvailability
>;

export type EndpointIdentityEvidenceSource =
  | "account-capabilities-v1"
  | "governance-capabilities-v1"
  | "blocked-deployment-fingerprint";

export interface EndpointNetworkContext {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId?: string;
}

export interface EndpointChainIdentity {
  chainId?: string;
  networkId?: string;
  networkPrefix: number;
  genesisHash?: string;
}

export interface EndpointIdentityEvidence {
  source: EndpointIdentityEvidenceSource;
  identity: EndpointChainIdentity;
  observedAtMs: number;
}

export interface EndpointDiagnostic {
  code:
    | "endpoint_read_only"
    | "endpoint_identity_matched"
    | "endpoint_identity_mismatch"
    | "endpoint_deployment_blocked"
    | "endpoint_identity_conflict"
    | "endpoint_identity_unverified"
    | "endpoint_unreachable";
  message: string;
}

export interface EndpointInspection {
  schema: "iroha.wallet.endpoint-inspection.v1";
  toriiUrl: string;
  expected: EndpointChainIdentity;
  observed: EndpointChainIdentity | null;
  identityStatus: EndpointIdentityStatus;
  accessMode: EndpointAccessMode;
  checkedAtMs: number;
  evidence: EndpointIdentityEvidence[];
  features: EndpointFeatureMap;
  diagnostic: EndpointDiagnostic;
}

export type EndpointInspectionState = "idle" | "checking" | "ready";
