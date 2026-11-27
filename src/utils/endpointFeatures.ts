import type {
  EndpointFeature,
  EndpointInspection,
} from "@/types/endpointInspection";
import { governanceWriteReadOperations } from "./governanceWriteActions";

/**
 * Routes every wallet-submitted transaction depends on: the typed fee quote,
 * pipeline submission, and the finalized-block evidence read after it.
 */
export const FINALIZED_TRANSACTION_OPERATIONS = [
  "POST /v1/fees/quote",
  "POST /v1/pipeline/transactions",
  "GET /v1/pipeline/transactions/status",
  "GET /v1/explorer/transactions/{hash}",
  "GET /v1/explorer/blocks/{identifier}",
  "GET /v1/explorer/metrics",
] as const;

/**
 * Features whose writes are transactions the wallet quotes, signs, submits to
 * the pipeline and follows to finality itself. The other features go through
 * their own routes and list everything they need in their own contract.
 */
const TRANSACTION_SUBMITTING_FEATURES: ReadonlySet<EndpointFeature> = new Set([
  "accountRegistration",
  "assetTransfers",
  "kaigiMeetings",
  "governanceWrites",
  "stakingWrites",
  "subscriptionWrites",
]);

export const endpointFeatureSubmitsTransactions = (
  feature: EndpointFeature,
): boolean => TRANSACTION_SUBMITTING_FEATURES.has(feature);

export const normalizeEndpointOperation = (operation: string): string =>
  operation.trim().replace(/\s+/gu, " ");

/**
 * Operations one write needs beyond its own route. A draft route advertised
 * without the quote, submission and finality routes cannot be completed, so
 * it does not count as supported.
 */
const endpointOperationPrerequisites = (
  feature: EndpointFeature,
  operation: string,
): string[] => {
  const prerequisites = [operation];
  if (
    !endpointFeatureSubmitsTransactions(feature) ||
    !operation.startsWith("POST ")
  ) {
    return prerequisites;
  }
  prerequisites.push(...FINALIZED_TRANSACTION_OPERATIONS);
  if (feature === "subscriptionWrites") {
    // Every mutation re-reads the subscription; creation also reads its plan.
    prerequisites.push("GET /v1/subscriptions/{subscription_id}");
    if (operation === "POST /v1/subscriptions") {
      prerequisites.push("GET /v1/subscriptions/plans");
    }
  }
  if (feature === "governanceWrites") {
    // Every governance draft re-reads capabilities; a proposal also reads
    // the proposer's citizenship.
    prerequisites.push(...governanceWriteReadOperations(operation));
  }
  return prerequisites;
};

export const isEndpointFeatureOperationSupported = (
  inspection: Pick<EndpointInspection, "features"> | null,
  feature: EndpointFeature,
  operation: string,
): boolean => {
  if (!inspection) {
    return false;
  }
  const availability = inspection.features[feature];
  if (availability.source !== "openapi") {
    return false;
  }
  const required = new Set(
    availability.requiredOperations.map(normalizeEndpointOperation),
  );
  const missing = new Set(
    availability.missingOperations.map(normalizeEndpointOperation),
  );
  return endpointOperationPrerequisites(
    feature,
    normalizeEndpointOperation(operation),
  ).every((route) => required.has(route) && !missing.has(route));
};

export const canAttemptFaucetIdentityChallenge = (
  inspection: EndpointInspection | null,
): boolean =>
  Boolean(
    inspection &&
      (inspection.identityStatus === "matched" ||
        inspection.identityStatus === "unverified") &&
      inspection.features.faucetClaim.supported,
  );
