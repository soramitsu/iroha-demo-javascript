import {
  buildConnectTokenProtocol as buildConnectTokenProtocolBase,
  buildConnectWebSocketUrl as buildConnectWebSocketUrlBase,
} from "@iroha/iroha-js/connect-browser";
import type {
  EndpointInspection,
  EndpointNetworkContext,
} from "@/types/endpointInspection";
import { normalizeEndpointUrl } from "@/utils/endpoint";
import { NetworkId } from "@iroha/iroha-js/browser";

export type IrohaConnectRole = "app" | "wallet";

export interface ParsedIrohaConnectUri {
  raw: string;
  canonicalUri: string;
  launchUri: string;
  sid: string;
  networkId: string;
  appPublicKeyBase64Url: string;
  nonceBase64Url: string;
  node: string | null;
  role: IrohaConnectRole;
  token: string | null;
  relayToken: string | null;
  version: string | null;
}

export interface IrohaConnectNetworkClaim {
  node?: string | null;
  networkId?: string | null;
}

export interface IrohaConnectApprovalRequestInput {
  session: ParsedIrohaConnectUri;
  accountId: string;
  fallbackToriiUrl: string;
}

export interface IrohaConnectApprovalRequest {
  url: string;
  protocols: string[];
}

const CONNECT_PROTOCOLS = new Set(["iroha:", "irohaconnect:"]);
const CONNECT_HOST = "connect";
const CONNECT_LAUNCH_PROTOCOL = "irohaconnect:";
const CONNECT_FIXED_KEY_LENGTH = 32;
const CONNECT_NONCE_LENGTH = 16;
const CONNECT_URI_FIELDS = new Set([
  "sid",
  "network_id",
  "app_pk",
  "nonce",
  "node",
  "v",
  "role",
  "token",
  "relay",
]);
const CONNECT_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/u;

const decodeSidBytes = (sid: string | Uint8Array) => {
  if (sid instanceof Uint8Array) {
    if (sid.length !== CONNECT_FIXED_KEY_LENGTH) {
      throw new RangeError("IrohaConnect session id must be 32 bytes.");
    }
    return new Uint8Array(sid);
  }
  const body = sid.trim().replace(/=+$/u, "");
  const remainder = body.length % 4;
  const padded = `${body.replace(/-/g, "+").replace(/_/g, "/")}${"=".repeat(
    (4 - remainder) % 4,
  )}`;
  const bytes = Uint8Array.from(atob(padded), (character) =>
    character.charCodeAt(0),
  );
  if (bytes.length !== CONNECT_FIXED_KEY_LENGTH) {
    throw new RangeError("IrohaConnect session id must decode to 32 bytes.");
  }
  return bytes;
};

const requireConnectParam = (url: URL, name: string) => {
  const value = url.searchParams.get(name)?.trim() ?? "";
  if (!value) {
    throw new Error(`IrohaConnect URI is missing ${name}.`);
  }
  return value;
};

const normalizeRole = (value: string | null): IrohaConnectRole => {
  if (value === "app" || value === "wallet") {
    return value;
  }
  throw new Error("IrohaConnect URI role must be app or wallet.");
};

const decodeBase64Url = (value: string, label: string, byteLength: number) => {
  if (!/^[A-Za-z0-9_-]+$/u.test(value) || value.includes("=")) {
    throw new Error(`${label} must be canonical unpadded base64url.`);
  }
  const remainder = value.length % 4;
  const bytes = Uint8Array.from(
    atob(
      `${value.replace(/-/gu, "+").replace(/_/gu, "/")}${"=".repeat(
        (4 - remainder) % 4,
      )}`,
    ),
    (character) => character.charCodeAt(0),
  );
  if (bytes.length !== byteLength) {
    throw new Error(`${label} must decode to ${byteLength} bytes.`);
  }
  return bytes;
};

const normalizeEndpointOrigin = (value: string, label: string): string => {
  try {
    const endpoint = new URL(normalizeEndpointUrl(value));
    if (endpoint.username || endpoint.password) {
      throw new Error("credentials are not allowed");
    }
    return endpoint.origin;
  } catch (_error) {
    throw new Error(`${label} must be a valid HTTP(S) Torii endpoint.`);
  }
};

export const validateIrohaConnectNetworkClaim = (
  claim: IrohaConnectNetworkClaim,
  active: EndpointNetworkContext,
  options: {
    label?: string;
    requireNetworkId?: boolean;
    requireNode?: boolean;
  } = {},
): EndpointNetworkContext => {
  const label = options.label?.trim() || "IrohaConnect pairing QR";
  const activeChainId = String(active.chainId ?? "").trim();
  const activeNetworkId = NetworkId.parse(active.networkId).literal;
  const activeNetworkPrefix = active.networkPrefix;
  const activeToriiUrl = normalizeEndpointUrl(active.toriiUrl);
  const activeOrigin = normalizeEndpointOrigin(
    activeToriiUrl,
    "Active wallet endpoint",
  );

  const claimedNetworkId = String(claim.networkId ?? "").trim();
  if (options.requireNetworkId && !claimedNetworkId) {
    throw new Error(`${label} is missing its NetworkId.`);
  }
  if (
    claimedNetworkId &&
    NetworkId.parse(claimedNetworkId).literal !== activeNetworkId
  ) {
    throw new Error(
      `${label} targets a different NetworkId than the active wallet.`,
    );
  }

  const claimedNode = String(claim.node ?? "").trim();
  if (options.requireNode && !claimedNode) {
    throw new Error(`${label} is missing its endpoint.`);
  }
  if (
    claimedNode &&
    normalizeEndpointOrigin(claimedNode, `${label} endpoint`) !== activeOrigin
  ) {
    throw new Error(
      `${label} targets a different endpoint than the active wallet.`,
    );
  }

  return {
    toriiUrl: activeToriiUrl,
    chainId: activeChainId,
    networkId: activeNetworkId,
    networkPrefix: activeNetworkPrefix,
  };
};

export const assertIrohaConnectEndpointCanPair = (
  inspection: EndpointInspection,
): void => {
  if (inspection.accessMode !== "read-write") {
    throw new Error(inspection.diagnostic.message);
  }
  if (!inspection.features.irohaConnectSessions.supported) {
    throw new Error(
      "The active endpoint does not advertise IrohaConnect session writes.",
    );
  }
};

export const parseIrohaConnectUri = (input: string): ParsedIrohaConnectUri => {
  const raw = input.trim();
  if (!raw) {
    throw new Error("IrohaConnect URI is empty.");
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch (_error) {
    throw new Error("IrohaConnect URI is invalid.");
  }

  if (!CONNECT_PROTOCOLS.has(url.protocol) || url.hostname !== CONNECT_HOST) {
    throw new Error("QR is not an IrohaConnect session.");
  }

  const sid = requireConnectParam(url, "sid");
  decodeSidBytes(sid);
  const role = normalizeRole(url.searchParams.get("role"));
  const version = url.searchParams.get("v")?.trim() || null;
  if (version !== "1") {
    throw new Error("IrohaConnect URI version must be v=1.");
  }
  if (url.pathname || url.hash) {
    throw new Error("IrohaConnect URI must not contain a path or fragment.");
  }
  const seen = new Set<string>();
  for (const [key] of url.searchParams) {
    if (!CONNECT_URI_FIELDS.has(key)) {
      throw new Error(
        `IrohaConnect URI contains unsupported parameter ${key}.`,
      );
    }
    if (seen.has(key)) {
      throw new Error(`IrohaConnect URI contains duplicate parameter ${key}.`);
    }
    seen.add(key);
  }
  for (const field of CONNECT_URI_FIELDS) {
    if (!seen.has(field)) {
      throw new Error(`IrohaConnect URI is missing ${field}.`);
    }
  }
  const networkId = NetworkId.parse(
    requireConnectParam(url, "network_id"),
  ).literal;
  const appPublicKeyBase64Url = requireConnectParam(url, "app_pk");
  decodeBase64Url(
    appPublicKeyBase64Url,
    "IrohaConnect URI app_pk",
    CONNECT_FIXED_KEY_LENGTH,
  );
  const nonceBase64Url = requireConnectParam(url, "nonce");
  decodeBase64Url(
    nonceBase64Url,
    "IrohaConnect URI nonce",
    CONNECT_NONCE_LENGTH,
  );
  const token = requireConnectParam(url, "token");
  const relayToken = requireConnectParam(url, "relay");
  if (
    !CONNECT_TOKEN_PATTERN.test(token) ||
    !CONNECT_TOKEN_PATTERN.test(relayToken)
  ) {
    throw new Error(
      "IrohaConnect token and relay must be canonical 32-byte unpadded base64url values.",
    );
  }
  const canonical = new URL(url.toString());
  canonical.protocol = "iroha:";
  const launch = new URL(url.toString());
  launch.protocol = CONNECT_LAUNCH_PROTOCOL;

  return {
    raw,
    canonicalUri: canonical.toString(),
    launchUri: launch.toString(),
    sid,
    networkId,
    appPublicKeyBase64Url,
    nonceBase64Url,
    node: url.searchParams.get("node")?.trim() || null,
    role,
    token,
    relayToken,
    version,
  };
};

export const isIrohaConnectUri = (input: string): boolean => {
  try {
    parseIrohaConnectUri(input);
    return true;
  } catch (_error) {
    return false;
  }
};

export const buildIrohaConnectTokenProtocol = (token: string) => {
  const normalized = token.trim();
  if (!normalized) {
    throw new Error("IrohaConnect token is missing.");
  }
  return buildConnectTokenProtocolBase(normalized);
};

export const buildIrohaConnectWebSocketUrl = (
  session: ParsedIrohaConnectUri,
  fallbackToriiUrl: string,
) => {
  const baseUrl = (session.node || fallbackToriiUrl).replace(/\/+$/u, "");
  return buildConnectWebSocketUrlBase(baseUrl, session.sid, session.role);
};

export const buildIrohaConnectApprovalRequest = ({
  session,
  accountId,
  fallbackToriiUrl,
}: IrohaConnectApprovalRequestInput): IrohaConnectApprovalRequest => {
  if (session.role !== "wallet") {
    throw new Error("Scan the wallet-role IrohaConnect QR from the app.");
  }
  if (!session.token) {
    throw new Error("IrohaConnect wallet token is missing.");
  }
  if (!session.relayToken) {
    throw new Error("IrohaConnect relay token is missing.");
  }
  const normalizedAccountId = accountId.trim();
  if (!normalizedAccountId) {
    throw new Error("Choose an active wallet before approving IrohaConnect.");
  }

  return {
    url: buildIrohaConnectWebSocketUrl(session, fallbackToriiUrl),
    protocols: [buildIrohaConnectTokenProtocol(session.token)],
  };
};
