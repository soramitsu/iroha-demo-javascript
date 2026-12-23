import { NetworkId } from "@iroha/iroha-js";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import { normalizeCanonicalAccountIdLiteral } from "./accountAddress";
import { nodeFetch } from "./nodeFetch";
import { buildSignedToriiRequest } from "./signedToriiRequest";

const CANONICAL_HASH_HEX = "[0-9a-f]{64}";
const CANONICAL_ASSET_DEFINITION_ID = "[1-9A-HJ-NP-Za-km-z]+";
const CANONICAL_EXPLORER_PATH = new RegExp(
  `^/v1/explorer/(?:metrics|transactions/${CANONICAL_HASH_HEX}|blocks/(?:[1-9][0-9]*|${CANONICAL_HASH_HEX})|asset-definitions/${CANONICAL_ASSET_DEFINITION_ID}/(?:snapshot|econometrics))$`,
  "u",
);
const MAX_FINALITY_RESPONSE_BYTES = 4 * 1024 * 1024;

export type CanonicalExplorerReadAuth = Readonly<{
  networkId: string;
  networkPrefix: number;
  accountId: string;
  privateKey: Buffer;
}>;

const readBoundedResponseText = async (
  response: Response,
  label: string,
): Promise<string> => {
  const declaredLength = response.headers.get("content-length");
  if (
    declaredLength !== null &&
    (!/^(?:0|[1-9][0-9]*)$/u.test(declaredLength) ||
      Number(declaredLength) > MAX_FINALITY_RESPONSE_BYTES)
  ) {
    throw new Error(`${label} response exceeds its byte bound.`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_FINALITY_RESPONSE_BYTES) {
    throw new Error(`${label} response exceeds its byte bound.`);
  }
  return bytes.toString("utf8");
};

export const fetchCanonicalExplorerJson = async (input: {
  toriiUrl: string;
  path: string;
  label: string;
  auth: CanonicalExplorerReadAuth;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}): Promise<unknown> => {
  if (!CANONICAL_EXPLORER_PATH.test(input.path)) {
    throw new Error("Canonical explorer path is unsupported.");
  }
  const networkId = NetworkId.parse(input.auth.networkId);
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.auth.accountId,
    "canonical explorer accountId",
    input.auth.networkPrefix,
  );
  if (
    !Buffer.isBuffer(input.auth.privateKey) ||
    input.auth.privateKey.length < 1
  ) {
    throw new Error("Canonical explorer private key is required.");
  }
  const baseUrl = normalizeEndpointUrl(input.toriiUrl);
  const request = await buildSignedToriiRequest({
    accountId,
    networkId,
    method: "GET",
    path: input.path,
    baseUrl,
    headers: { Accept: "application/json" },
    privateKey: input.auth.privateKey,
    signingAlgorithm: "ed25519",
  });
  const response = await (input.fetchImpl ?? nodeFetch)(
    new URL(input.path, `${baseUrl}/`),
    {
      method: request.method,
      headers: request.headers,
      redirect: "error",
      signal: input.signal,
    },
  );
  const text = await readBoundedResponseText(response, input.label);
  if (!response.ok) {
    const detail = text.trim().slice(0, 320);
    throw new Error(
      `${input.label} failed with HTTP ${response.status}${detail ? `: ${detail}` : ""}.`,
    );
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${input.label} returned invalid JSON.`);
  }
};
