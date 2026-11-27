import { normalizeEndpointUrl } from "../src/utils/endpoint";
import { readBoundedJsonResponse } from "./boundedJsonResponse";
import { parseRetryAfterMs, withBoundedHttpGetRetry } from "./httpReadRetry";
import { nodeFetch } from "./nodeFetch";
import {
  ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES,
  decodeAccountSigningKeyResponse,
  type RegisteredAccountSigningKey,
} from "./offchainSigningKey";

/** Total wait for the public read that gates an IrohaConnect raw request. */
export const ACCOUNT_SIGNING_KEY_LOOKUP_TIMEOUT_MS = 15_000;

const LABEL = "Account signing key";

/**
 * Read an account's registered off-chain signing key from committed state:
 * public, unsigned `GET {toriiUrl}/v1/accounts/{account_id}/signing-key`.
 * `null` is the endpoint's 404, an account without a registered key.
 *
 * The caller passes the canonical origin and account of a context it has just
 * verified. Every attempt, including a retry after 429, is bounded by the
 * transport itself: the response is cut off at
 * {@link ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES} whatever its status, so an
 * oversized success, error or rate-limit body is never buffered.
 */
export const fetchRegisteredAccountSigningKey = async (input: {
  toriiUrl: string;
  accountId: string;
  signal?: AbortSignal;
  fetchImpl?: typeof nodeFetch;
}): Promise<RegisteredAccountSigningKey | null> => {
  if (
    typeof input.toriiUrl !== "string" ||
    normalizeEndpointUrl(input.toriiUrl) !== input.toriiUrl ||
    new URL(input.toriiUrl).pathname !== "/"
  ) {
    throw new Error(`${LABEL} lookup requires a canonical endpoint origin.`);
  }
  if (typeof input.accountId !== "string" || input.accountId.length === 0) {
    throw new Error(`${LABEL} lookup requires an account ID.`);
  }
  const fetchImpl = input.fetchImpl ?? nodeFetch;
  const signal =
    input.signal ?? AbortSignal.timeout(ACCOUNT_SIGNING_KEY_LOOKUP_TIMEOUT_MS);
  const endpoint = `${input.toriiUrl}/v1/accounts/${encodeURIComponent(input.accountId)}/signing-key`;
  const response = await withBoundedHttpGetRetry(
    async () => {
      const attempt = await fetchImpl(
        endpoint,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          redirect: "error",
          signal,
        },
        { maxResponseBytes: ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES },
      );
      if (attempt.status === 429) {
        throw Object.assign(new Error(`${LABEL} lookup was rate limited.`), {
          status: 429,
          retryAfterMs: parseRetryAfterMs(attempt.headers.get("retry-after")),
        });
      }
      return attempt;
    },
    { signal },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`${LABEL} lookup failed with HTTP ${response.status}.`);
  }
  return decodeAccountSigningKeyResponse(
    await readBoundedJsonResponse(response, {
      label: LABEL,
      maximumBytes: ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES,
      requireApplicationJson: true,
    }),
  );
};
