import type {
  EndpointFeature,
  EndpointInspection,
} from "@/types/endpointInspection";

export const FINALIZED_TRANSACTION_OPERATIONS = [
  "POST /v1/fees/quote",
  "POST /v1/pipeline/transactions",
  "GET /v1/pipeline/transactions/status",
  "GET /v1/explorer/transactions/{hash}",
  "GET /v1/explorer/blocks/{identifier}",
] as const;

export const normalizeEndpointOperation = (operation: string): string =>
  operation
    .trim()
    .replace(/\{[^}]+\}/gu, "{}")
    .replace(/\s+/gu, " ");

export const isEndpointFeatureOperationSupported = (
  inspection: EndpointInspection | null,
  feature: EndpointFeature,
  operation: string,
): boolean => {
  if (!inspection) {
    return false;
  }
  const availability = inspection.features[feature];
  const primary = normalizeEndpointOperation(operation);
  const prerequisites = [primary];
  const submitsTransaction =
    feature !== "irohaConnectSessions" && primary.startsWith("POST ");
  if (submitsTransaction)
    prerequisites.push(...FINALIZED_TRANSACTION_OPERATIONS);
  if (feature === "subscriptionWrites" && submitsTransaction) {
    prerequisites.push("GET /v1/subscriptions/{subscription_id}");
    if (primary === "POST /v1/subscriptions") {
      prerequisites.push("GET /v1/subscriptions/plans");
    }
  }
  const required = new Set(
    availability.requiredOperations.map(normalizeEndpointOperation),
  );
  const missing = new Set(
    availability.missingOperations.map(normalizeEndpointOperation),
  );
  return (
    availability.source === "openapi" &&
    prerequisites
      .map(normalizeEndpointOperation)
      .every((route) => required.has(route) && !missing.has(route))
  );
};
