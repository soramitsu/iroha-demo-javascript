import { createHash, randomBytes } from "node:crypto";
import {
  assertConnectSigningPermission,
  assertConnectSessionCommitment,
  base64ToBytes,
  buildApprovePreimage,
  bytesToBase64,
  bytesToHex,
  copyConnectPermissions,
  decodeIrohaConnectFrameBase64,
  decodeConnectCiphertextFrame,
  decodeConnectFrame,
  decryptConnectEnvelope,
  encodeApproveConnectFrame,
  encodeCiphertextConnectFrame,
  encodeControlConnectFrame,
  encryptConnectEnvelope,
  establishConnectWalletSession,
  hexToBytes,
  CONNECT_APP_PUBLIC_KEY_BYTES,
  IROHA_CONNECT_MAX_FRAME_BYTES,
  type ConnectEnvelopePayload,
  type ConnectPermissions,
  type ConnectWalletSignature,
} from "../src/utils/soraswapConnectWire";
import { normalizeNetworkIdLiteral } from "../src/utils/networkId";
import {
  connectTransactionReviewDigestHex,
  isConnectTransactionReview,
  isExecutionRequestTransactionReview,
} from "../src/utils/connectTransactionReview";
import type { ConnectTransactionReview } from "../src/types/connectTransactionReview";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import {
  deriveAccountAddressView,
  normalizeCanonicalAccountIdLiteral,
} from "./accountAddress";
import {
  OffchainSigningRefusal,
  assertConnectRawDomainTagSignable,
  isOffchainSigningRefusal,
  normalizeRegisteredAccountSigningKey,
  type RegisteredAccountSigningKey,
} from "./offchainSigningKey";

export const IROHA_CONNECT_CONFIRMATION_CHANNEL =
  "iroha-connect:confirm-current-v1";

export type IrohaConnectWalletContext = {
  toriiUrl: string;
  chainId: string;
  networkPrefix: number;
  /** Endpoint-derived, pinned NetworkId (verified again by `assertContext`). */
  networkId: string;
  accountId: string;
};

const WALLET_CONTEXT_FIELDS = [
  "toriiUrl",
  "chainId",
  "networkPrefix",
  "networkId",
  "accountId",
] as const;

/**
 * A signer signs only for the approved session context. The context it
 * re-verifies must equal the approved one in every field: a NetworkId, prefix,
 * account or endpoint observed later (for example after a network reset) is
 * refused before any vault access instead of being signed for.
 */
export const requireSameIrohaConnectWalletContext = (
  approved: IrohaConnectWalletContext,
  verified: IrohaConnectWalletContext,
): IrohaConnectWalletContext => {
  for (const field of WALLET_CONTEXT_FIELDS) {
    if (
      (field === "networkPrefix"
        ? typeof approved[field] !== "number"
        : typeof approved[field] !== "string") ||
      approved[field] !== verified[field]
    ) {
      throw new Error(
        `The verified IrohaConnect context no longer matches the approved session (${field}).`,
      );
    }
  }
  return {
    toriiUrl: approved.toriiUrl,
    chainId: approved.chainId,
    networkPrefix: approved.networkPrefix,
    networkId: approved.networkId,
    accountId: approved.accountId,
  };
};

type IrohaConnectConfirmationContext = {
  sid: string;
  accountId: string;
  toriiUrl: string;
  chainId: string;
  networkPrefix: number;
  networkId: string;
};

export type IrohaConnectConfirmation =
  | (IrohaConnectConfirmationContext & {
      kind: "session";
      permissions: ConnectPermissions | null;
    })
  | (IrohaConnectConfirmationContext & {
      kind: "sign_request_raw";
      domainTag: string;
      byteLength: number;
      payloadPreviewHex: string;
    })
  | (IrohaConnectConfirmationContext & {
      kind: "sign_request_tx";
      /** Decoded payload; the wallet signs exactly `review.payloadHashHex`. */
      review: ConnectTransactionReview;
    });

const snapshotExactOwnDataFields = (
  value: object,
  expected: readonly string[],
): Readonly<Record<string, unknown>> | undefined => {
  let prototype: object | null;
  try {
    prototype = Object.getPrototypeOf(value);
  } catch {
    return undefined;
  }
  if (prototype !== Object.prototype && prototype !== null) return undefined;
  const allowed = new Set(expected);
  let enumerableOwnKeyCount = 0;
  try {
    for (const key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      enumerableOwnKeyCount += 1;
      if (enumerableOwnKeyCount > expected.length || !allowed.has(key)) {
        return undefined;
      }
    }
    if (enumerableOwnKeyCount !== expected.length) return undefined;
    const snapshot: Record<string, unknown> = {};
    for (const key of expected) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor?.enumerable || !("value" in descriptor)) {
        return undefined;
      }
      snapshot[key] = descriptor.value;
    }
    return Object.freeze(snapshot);
  } catch {
    return undefined;
  }
};

const isCanonicalConfirmationText = (
  value: unknown,
  maximumLength: number,
): value is string =>
  typeof value === "string" &&
  value.length >= 1 &&
  Buffer.byteLength(value, "utf8") <= maximumLength &&
  value.trim() === value &&
  value.normalize("NFC") === value &&
  !/[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(value);

const isCanonicalConfirmationContext = (
  value: Record<string, unknown>,
): boolean => {
  if (
    typeof value.accountId !== "string" ||
    typeof value.chainId !== "string" ||
    typeof value.sid !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(
      value.chainId,
    ) ||
    !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u.test(value.sid) ||
    !Number.isSafeInteger(value.networkPrefix) ||
    Object.is(value.networkPrefix, -0) ||
    (value.networkPrefix as number) < 0 ||
    (value.networkPrefix as number) > 16_383 ||
    !isCanonicalConfirmationText(value.toriiUrl, 2048) ||
    !isCanonicalConfirmationText(value.networkId, 128)
  ) {
    return false;
  }
  try {
    if (normalizeNetworkIdLiteral(value.networkId) !== value.networkId) {
      return false;
    }
    const endpoint = normalizeEndpointUrl(value.toriiUrl);
    if (new URL(endpoint).pathname !== "/") return false;
    const accountId = normalizeCanonicalAccountIdLiteral(
      value.accountId,
      "accountId",
      value.networkPrefix as number,
    );
    return endpoint === value.toriiUrl && accountId === value.accountId;
  } catch {
    return false;
  }
};

const snapshotCanonicalPermissionList = (
  value: unknown,
  maximumEntries: number,
): string[] | undefined => {
  try {
    if (
      !Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Array.prototype ||
      value.length > maximumEntries
    ) {
      return undefined;
    }
    let enumerableOwnItemCount = 0;
    for (const key in value) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
      if (!/^(?:0|[1-9]\d*)$/u.test(key) || Number(key) >= value.length) {
        return undefined;
      }
      enumerableOwnItemCount += 1;
      if (enumerableOwnItemCount > value.length) return undefined;
    }
    if (enumerableOwnItemCount !== value.length) return undefined;
    const snapshot: string[] = [];
    const seen = new Set<string>();
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (
        !descriptor?.enumerable ||
        !("value" in descriptor) ||
        !isCanonicalConfirmationText(descriptor.value, 256) ||
        seen.has(descriptor.value)
      ) {
        return undefined;
      }
      seen.add(descriptor.value);
      snapshot.push(descriptor.value);
    }
    return snapshot;
  } catch {
    return undefined;
  }
};

const snapshotCanonicalConnectPermissions = (
  value: unknown,
): ConnectPermissions | null | undefined => {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const permissions = snapshotExactOwnDataFields(value, [
    "methods",
    "events",
    "resources",
  ]);
  if (!permissions) return undefined;
  const methods = snapshotCanonicalPermissionList(permissions.methods, 16);
  const events = snapshotCanonicalPermissionList(permissions.events, 16);
  const resources =
    permissions.resources === null
      ? null
      : snapshotCanonicalPermissionList(permissions.resources, 64);
  if (!methods || !events || resources === undefined) return undefined;
  return { methods, events, resources };
};

const isCanonicalConnectPermissions = (
  value: unknown,
): value is ConnectPermissions | null =>
  snapshotCanonicalConnectPermissions(value) !== undefined;

const requireCanonicalConnectPermissions = (
  value: unknown,
): ConnectPermissions | null => {
  const permissions = snapshotCanonicalConnectPermissions(value);
  if (permissions === undefined) {
    throw new Error(
      "IrohaConnect permissions must be an exact bounded permission manifest.",
    );
  }
  return permissions;
};

export const isIrohaConnectConfirmation = (
  value: unknown,
): value is IrohaConnectConfirmation => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  let kind: unknown;
  try {
    const descriptor = Object.getOwnPropertyDescriptor(value, "kind");
    if (!descriptor?.enumerable || !("value" in descriptor)) return false;
    kind = descriptor.value;
  } catch {
    return false;
  }
  if (kind === "session") {
    const record = snapshotExactOwnDataFields(value, [
      "kind",
      "sid",
      "accountId",
      "toriiUrl",
      "chainId",
      "networkPrefix",
      "networkId",
      "permissions",
    ]);
    return Boolean(
      record &&
        isCanonicalConfirmationContext(record) &&
        isCanonicalConnectPermissions(record.permissions),
    );
  }
  if (kind === "sign_request_tx") {
    const record = snapshotExactOwnDataFields(value, [
      "kind",
      "sid",
      "accountId",
      "toriiUrl",
      "chainId",
      "networkPrefix",
      "networkId",
      "review",
    ]);
    return Boolean(
      record &&
        isCanonicalConfirmationContext(record) &&
        isConnectTransactionReview(record.review) &&
        record.review.authority === record.accountId &&
        record.review.networkId === record.networkId,
    );
  }
  if (kind !== "sign_request_raw") {
    return false;
  }
  const record = snapshotExactOwnDataFields(value, [
    "kind",
    "sid",
    "accountId",
    "toriiUrl",
    "chainId",
    "networkPrefix",
    "networkId",
    "domainTag",
    "byteLength",
    "payloadPreviewHex",
  ]);
  if (!record || !isCanonicalConfirmationContext(record)) return false;
  return (
    isCanonicalConfirmationText(record.domainTag, 256) &&
    Number.isSafeInteger(record.byteLength) &&
    (record.byteLength as number) >= 1 &&
    (record.byteLength as number) <= IROHA_CONNECT_MAX_FRAME_BYTES &&
    typeof record.payloadPreviewHex === "string" &&
    /^(?:[0-9a-f]{2}){1,96}$/u.test(record.payloadPreviewHex) &&
    record.payloadPreviewHex.length ===
      Math.min(record.byteLength as number, 96) * 2
  );
};

/**
 * Signing requires the SDK to have recognized and decoded every instruction;
 * a batch with any instruction it cannot review is refused before consent.
 */
const requireEveryInstructionReviewed = (review: ConnectTransactionReview) => {
  const unsupported = review.instructions.find(
    (item) => item.kind === "unknown" || item.kind === "undecoded",
  );
  if (unsupported) {
    throw new Error(
      `the SDK cannot review instruction ${unsupported.index} (${unsupported.title}) for signing.`,
    );
  }
};

export type ConnectTransactionReviewResult = {
  review: ConnectTransactionReview;
  payloadHash: Uint8Array;
};

export type IrohaConnectBoundaryDependencies = {
  assertContext(
    context: IrohaConnectWalletContext,
  ): Promise<IrohaConnectWalletContext>;
  authorize(confirmation: IrohaConnectConfirmation): Promise<boolean>;
  /**
   * Decode `SignRequestTx` payload bytes, bind them to the paired account and
   * session NetworkId, and return the review plus the exact payload hash.
   * Throws (or rejects) for any payload the wallet must not sign. The review
   * may run off the caller's thread; it receives a copy of the payload bytes
   * and never any session or signing key.
   */
  reviewTransaction(
    context: IrohaConnectWalletContext,
    payloadBytes: Uint8Array,
  ): ConnectTransactionReviewResult | Promise<ConnectTransactionReviewResult>;
  /**
   * Ed25519-sign `message` with the account's controller (transaction) key;
   * called only after approval. The boundary passes only the wallet-built
   * approval preimage or a reviewed `HashOf<TransactionPayload>`, never the
   * bytes of a raw request.
   */
  sign(
    context: IrohaConnectWalletContext,
    message: Uint8Array,
  ): Promise<ConnectWalletSignature>;
  /**
   * Lowercase hex of the Ed25519 public key that controls the account and that
   * `sign` signs with. Called only after the session was approved.
   */
  accountPublicKey(context: IrohaConnectWalletContext): Promise<string>;
  /**
   * Read the account's registered off-chain signing key from committed state;
   * `null` when the account has none. A public read: the boundary passes only
   * a context `assertContext` has just verified.
   */
  resolveAccountSigningKey(
    context: IrohaConnectWalletContext,
  ): Promise<RegisteredAccountSigningKey | null>;
  /**
   * Lowercase hex of the public half of the wallet's own off-chain signing
   * key for the account. Called only after the session was approved.
   */
  walletSigningPublicKey(context: IrohaConnectWalletContext): Promise<string>;
  /**
   * Sign a raw request with the wallet's off-chain signing key over the
   * off-chain envelope of `domainTag` and `bytes` for the registered
   * `signingKey`; called only after approval. Never the transaction key and
   * never the bare bytes.
   */
  signRaw(
    context: IrohaConnectWalletContext,
    request: {
      domainTag: string;
      bytes: Uint8Array;
      signingKey: RegisteredAccountSigningKey;
    },
  ): Promise<ConnectWalletSignature>;
  randomToken?: () => string;
  now?: () => number;
};

type PendingSession = {
  approvalToken: string;
  contextKey: string;
  generation: number;
  context: IrohaConnectWalletContext;
  sid: string;
  appPublicKeyHex: string;
  relayToken: string;
  walletCiphertextHex: string;
  appKey: Uint8Array;
  walletKey: Uint8Array;
  permissions: ConnectPermissions | null;
  expiresAtMs: number;
};

type ActiveSession = {
  sessionToken: string;
  contextKey: string;
  context: IrohaConnectWalletContext;
  sid: string;
  appKey: Uint8Array;
  walletKey: Uint8Array;
  permissions: ConnectPermissions | null;
  /**
   * Public half of the wallet's off-chain signing key, kept for sessions that
   * grant `sign_raw` so a request for any other registered key is refused
   * before the user is asked.
   */
  walletSigningPublicKeyHex: string | null;
  nextAppSequence: number;
  nextServerSequence: number;
  nextWalletSequence: number;
  requestSlot: ActiveRequestSlot | null;
};

type PendingRequest = {
  requestToken: string;
  sessionToken: string;
  contextKey: string;
  requestType: "sign_request_raw" | "sign_request_tx";
  domainTag: string | null;
  /** Raw message bytes, or the exact unsigned transaction payload bytes. */
  message: Uint8Array;
  /** Present for `sign_request_tx` only. */
  review: ConnectTransactionReview | null;
  /**
   * `sign_request_raw` only: the registered signing key read before the user
   * was asked. Signing requires committed state to still hold this record.
   */
  signingKey: RegisteredAccountSigningKey | null;
  /** Digest of `review`; the re-derived review must match it before signing. */
  reviewDigestHex: string | null;
  /** Arrived through the execution-request frame corridor. */
  executionRequest: boolean;
  expiresAtMs: number;
};

/**
 * The session's single request slot. `reviewing` holds the slot while an
 * authenticated transaction request is reviewed (possibly off-thread): no
 * request token exists yet, and every other request is refused until the
 * review settles. `resolving_signing_key` holds it while a raw request's
 * registered off-chain signing key is read from committed state.
 */
type ActiveRequestSlot =
  | { phase: "reviewing"; request: null }
  | {
      phase: "resolving_signing_key" | "awaiting_confirmation" | "executing";
      request: PendingRequest;
    };

export type IrohaConnectProcessedFrame =
  | { kind: "server_event" }
  | { kind: "closed"; reason: string }
  | { kind: "response"; frameBase64: string; error: string }
  | {
      kind: "request";
      requestToken: string;
      requestType: "sign_request_raw" | "sign_request_tx";
      domainTag: string | null;
      byteLength: number;
      payloadPreviewHex: string;
      review: ConnectTransactionReview | null;
    }
  | { kind: "ignored" };

const SESSION_APPROVAL_TTL_MS = 2 * 60_000;
const REQUEST_APPROVAL_TTL_MS = 2 * 60_000;
const EXACT_BOUNDARY_TOKEN = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u;
const LOWER_HEX_ED25519_PUBLIC_KEY = /^[0-9a-f]{64}$/u;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** A failed lookup refuses the request; its cause stays inside the wallet. */
const signingKeyUnavailable = (cause: unknown) =>
  isOffchainSigningRefusal(cause)
    ? cause
    : new OffchainSigningRefusal(
        "SIGNING_KEY_UNAVAILABLE",
        "The wallet could not read this account's off-chain signing key.",
        { cause },
      );

const normalizeText = (value: unknown, label: string, maximumBytes = 4_096) => {
  if (
    typeof value !== "string" ||
    !value ||
    value.trim() !== value ||
    value.normalize("NFC") !== value ||
    Buffer.byteLength(value, "utf8") > maximumBytes ||
    /[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(value)
  ) {
    throw new Error(`${label} must be bounded canonical text.`);
  }
  return value;
};

const isBoundaryToken = (value: unknown): value is string =>
  typeof value === "string" && EXACT_BOUNDARY_TOKEN.test(value);

const normalizeContext = (
  context: IrohaConnectWalletContext,
): IrohaConnectWalletContext => {
  const toriiUrl = normalizeText(context.toriiUrl, "toriiUrl", 2_048);
  if (
    normalizeEndpointUrl(toriiUrl) !== toriiUrl ||
    new URL(toriiUrl).pathname !== "/"
  ) {
    throw new Error("toriiUrl must be a canonical endpoint origin.");
  }
  const chainId = normalizeText(context.chainId, "chainId", 64);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u.test(
      chainId,
    )
  ) {
    throw new Error("chainId must be an exact lowercase UUID.");
  }
  if (
    !Number.isSafeInteger(context.networkPrefix) ||
    Object.is(context.networkPrefix, -0) ||
    context.networkPrefix < 0 ||
    context.networkPrefix > 16_383
  ) {
    throw new Error("networkPrefix must be an integer between 0 and 16383.");
  }
  const accountId = normalizeCanonicalAccountIdLiteral(
    normalizeText(context.accountId, "accountId", 1_024),
    "accountId",
    context.networkPrefix,
  );
  const networkId = normalizeText(context.networkId, "networkId", 128);
  if (normalizeNetworkIdLiteral(networkId, "networkId") !== networkId) {
    throw new Error("networkId must be a canonical NetworkId literal.");
  }
  return {
    toriiUrl,
    chainId,
    networkPrefix: context.networkPrefix,
    networkId,
    accountId,
  };
};

/**
 * The Approve frame names the key that controls the account. The account ID is
 * only a commitment to it, so the wallet recomputes the ID from the key and
 * refuses to approve with any other key.
 */
const requireAccountControllerKey = (
  context: IrohaConnectWalletContext,
  publicKeyHex: string,
): string => {
  if (
    typeof publicKeyHex !== "string" ||
    !LOWER_HEX_ED25519_PUBLIC_KEY.test(publicKeyHex) ||
    deriveAccountAddressView({
      publicKeyHex,
      networkPrefix: context.networkPrefix,
      signingAlgorithm: "ed25519",
    }).accountId !== context.accountId
  ) {
    throw new Error(
      "The wallet's account key does not control the approved account.",
    );
  }
  return publicKeyHex;
};

const contextKey = (context: IrohaConnectWalletContext) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        context.toriiUrl,
        context.chainId,
        context.networkPrefix,
        context.networkId,
        context.accountId,
      ]),
    )
    .digest("hex");

const defaultRandomToken = () => randomBytes(32).toString("base64url");

const copySignature = (
  signature: ConnectWalletSignature,
): ConnectWalletSignature => ({
  algorithmCode: signature.algorithmCode,
  algorithmLabel: signature.algorithmLabel,
  signatureHex: signature.signatureHex,
  signatureBase64: signature.signatureBase64,
});

export class IrohaConnectBoundary {
  readonly #dependencies: Required<
    Pick<IrohaConnectBoundaryDependencies, "randomToken" | "now">
  > &
    Omit<IrohaConnectBoundaryDependencies, "randomToken" | "now">;
  #currentContextKey = "";
  #generation = 0;
  #pendingSessions = new Map<string, PendingSession>();
  #authorizingSessions = new Map<string, PendingSession>();
  #sessions = new Map<string, ActiveSession>();

  constructor(dependencies: IrohaConnectBoundaryDependencies) {
    this.#dependencies = {
      ...dependencies,
      randomToken: dependencies.randomToken ?? defaultRandomToken,
      now: dependencies.now ?? Date.now,
    };
  }

  setContext(context: IrohaConnectWalletContext) {
    const normalized = normalizeContext(context);
    const nextKey = contextKey(normalized);
    if (nextKey === this.#currentContextKey) {
      return;
    }
    this.#generation += 1;
    this.#disposeAll();
    this.#currentContextKey = nextKey;
  }

  reset() {
    this.#generation += 1;
    this.#disposeAll();
    this.#currentContextKey = "";
  }

  async prepareSession(input: {
    context: IrohaConnectWalletContext;
    sid: string;
    appPublicKeyHex: string;
    nonceBase64Url: string;
    relayToken: string;
    requestedNetworkId: string;
    permissions: ConnectPermissions | null;
  }): Promise<{ approvalToken: string }> {
    const permissions = requireCanonicalConnectPermissions(input.permissions);
    const requestedContext = normalizeContext(input.context);
    this.#requireCurrentContext(requestedContext);
    const generation = this.#generation;
    this.#requireSessionSlotAvailable();
    const expectedNetworkId = requestedContext.networkId;
    if (
      normalizeText(input.requestedNetworkId, "requestedNetworkId", 128) !==
      expectedNetworkId
    ) {
      throw new Error(
        "The IrohaConnect Open frame is for a different NetworkId.",
      );
    }
    const sid = normalizeText(input.sid, "sid", 128);
    const relayToken = normalizeText(input.relayToken, "relayToken", 4_096);
    const appPublicKeyHex = normalizeText(
      input.appPublicKeyHex,
      "appPublicKeyHex",
      CONNECT_APP_PUBLIC_KEY_BYTES * 2,
    );
    const nonceBase64Url = normalizeText(
      input.nonceBase64Url,
      "nonceBase64Url",
      128,
    );
    assertConnectSessionCommitment({
      sid,
      networkId: expectedNetworkId,
      appPublicKeyHex,
      nonceBase64Url,
    });
    const verifiedContext = normalizeContext(
      await this.#dependencies.assertContext(requestedContext),
    );
    this.#requireGeneration(generation);
    this.#requireCurrentContext(verifiedContext);
    this.#requireSessionSlotAvailable();
    if (verifiedContext.networkId !== expectedNetworkId) {
      throw new Error(
        "The verified IrohaConnect context changed the requested NetworkId.",
      );
    }
    const { walletCiphertextHex, appKey, walletKey } =
      establishConnectWalletSession({ sid, appPublicKeyHex });
    let transferred = false;
    try {
      const approvalToken = this.#uniqueToken();
      this.#pendingSessions.set(approvalToken, {
        approvalToken,
        contextKey: contextKey(verifiedContext),
        generation,
        context: verifiedContext,
        sid,
        appPublicKeyHex,
        relayToken,
        walletCiphertextHex,
        appKey,
        walletKey,
        permissions,
        expiresAtMs: this.#dependencies.now() + SESSION_APPROVAL_TTL_MS,
      });
      transferred = true;
      return { approvalToken };
    } finally {
      if (!transferred) {
        appKey.fill(0);
        walletKey.fill(0);
      }
    }
  }

  async approveSession(input: { approvalToken: string }): Promise<{
    sessionToken: string;
    frameBase64: string;
  }> {
    const approvalToken = input.approvalToken;
    if (!isBoundaryToken(approvalToken)) {
      throw new Error(
        "IrohaConnect session approval token is invalid or already used.",
      );
    }
    const pending = this.#pendingSessions.get(approvalToken);
    if (!pending) {
      throw new Error(
        "IrohaConnect session approval token is invalid or already used.",
      );
    }
    this.#pendingSessions.delete(approvalToken);
    this.#authorizingSessions.set(approvalToken, pending);
    let approvalPreimage: Uint8Array | null = null;
    let promoted = false;
    try {
      this.#requireNotExpired(
        pending.expiresAtMs,
        "IrohaConnect session approval",
      );
      this.#requireGeneration(pending.generation);
      this.#requireContextKey(pending.contextKey);
      const authorized = await this.#dependencies.authorize({
        kind: "session",
        sid: pending.sid,
        accountId: pending.context.accountId,
        toriiUrl: pending.context.toriiUrl,
        chainId: pending.context.chainId,
        networkPrefix: pending.context.networkPrefix,
        networkId: pending.context.networkId,
        permissions: copyConnectPermissions(pending.permissions),
      });
      if (!authorized) {
        throw new Error("IrohaConnect connection approval was rejected.");
      }
      this.#requireGeneration(pending.generation);
      this.#requireContextKey(pending.contextKey);
      const verifiedContext = normalizeContext(
        await this.#dependencies.assertContext(pending.context),
      );
      this.#requireContextKey(contextKey(verifiedContext));
      const accountPublicKeyHex = requireAccountControllerKey(
        verifiedContext,
        await this.#dependencies.accountPublicKey(verifiedContext),
      );
      this.#requireGeneration(pending.generation);
      this.#requireContextKey(pending.contextKey);
      approvalPreimage = buildApprovePreimage({
        sid: pending.sid,
        networkId: verifiedContext.networkId,
        appPublicKeyHex: pending.appPublicKeyHex,
        walletCiphertextHex: pending.walletCiphertextHex,
        accountId: verifiedContext.accountId,
        accountPublicKeyHex,
        relayToken: pending.relayToken,
        permissions: null,
        proof: null,
      });
      const signature = copySignature(
        await this.#dependencies.sign(
          verifiedContext,
          Uint8Array.from(approvalPreimage),
        ),
      );
      this.#requireGeneration(pending.generation);
      this.#requireContextKey(pending.contextKey);
      let walletSigningPublicKeyHex: string | null = null;
      if (pending.permissions?.methods.includes("sign_raw")) {
        walletSigningPublicKeyHex =
          await this.#dependencies.walletSigningPublicKey(verifiedContext);
        if (
          typeof walletSigningPublicKeyHex !== "string" ||
          !LOWER_HEX_ED25519_PUBLIC_KEY.test(walletSigningPublicKeyHex)
        ) {
          throw new Error(
            "The wallet off-chain signing key must be a 32-byte lowercase-hex Ed25519 public key.",
          );
        }
        this.#requireGeneration(pending.generation);
        this.#requireContextKey(pending.contextKey);
      }
      const frame = encodeApproveConnectFrame(pending.sid, 1, {
        walletCiphertextHex: pending.walletCiphertextHex,
        accountId: verifiedContext.accountId,
        accountPublicKeyHex,
        permissions: null,
        proof: null,
        signature,
      });
      const sessionToken = this.#uniqueToken();
      this.#sessions.set(sessionToken, {
        sessionToken,
        contextKey: pending.contextKey,
        context: verifiedContext,
        sid: pending.sid,
        appKey: pending.appKey,
        walletKey: pending.walletKey,
        permissions: copyConnectPermissions(pending.permissions),
        walletSigningPublicKeyHex,
        nextAppSequence: 2,
        nextServerSequence: 1,
        nextWalletSequence: 2,
        requestSlot: null,
      });
      promoted = true;
      return {
        sessionToken,
        frameBase64: bytesToBase64(frame),
      };
    } finally {
      if (this.#authorizingSessions.get(approvalToken) === pending) {
        this.#authorizingSessions.delete(approvalToken);
      }
      approvalPreimage?.fill(0);
      if (!promoted) {
        pending.appKey.fill(0);
        pending.walletKey.fill(0);
      }
    }
  }

  /**
   * Everything up to and including AEAD authentication, the sequence update
   * and the request-slot reservation runs synchronously in call order; only a
   * transaction review or a raw request's signing-key lookup is awaited.
   */
  async processFrame(input: {
    sessionToken: string;
    frameBase64: string;
  }): Promise<IrohaConnectProcessedFrame> {
    const session = this.#requireSession(input.sessionToken);
    const frameBytes = decodeIrohaConnectFrameBase64(
      input.frameBase64,
      "execution_request",
    );
    if (frameBytes.length > IROHA_CONNECT_MAX_FRAME_BYTES) {
      return this.#processExecutionRequestFrame(session, frameBytes);
    }
    const frame = decodeConnectFrame(frameBytes);
    if (frame.sid !== session.sid || frame.direction !== "app_to_wallet") {
      throw new Error(
        "IrohaConnect frame does not match the approved session.",
      );
    }
    if (frame.control?.type === "server_event") {
      if (frame.seq !== session.nextServerSequence) {
        throw new Error(
          `IrohaConnect server event sequence ${frame.seq} does not match expected ${session.nextServerSequence}.`,
        );
      }
      session.nextServerSequence += 1;
      return { kind: "server_event" };
    }
    if (frame.seq !== session.nextAppSequence) {
      throw new Error(
        `IrohaConnect app sent sequence ${frame.seq}; expected ${session.nextAppSequence}.`,
      );
    }
    session.nextAppSequence += 1;
    if (frame.kind === "control") {
      if (frame.control?.type === "ping") {
        const frameBase64 = bytesToBase64(
          encodeControlConnectFrame({
            sid: session.sid,
            direction: "wallet_to_app",
            seq: session.nextWalletSequence,
            control: {
              type: "pong",
              nonce: frame.control.nonce,
            },
          }),
        );
        session.nextWalletSequence += 1;
        return { kind: "response", frameBase64, error: "" };
      }
      if (frame.control?.type === "close") {
        this.closeSession(session.sessionToken);
        return { kind: "closed", reason: frame.control.reason };
      }
      throw new Error(
        `Unexpected IrohaConnect control frame after approval: ${frame.control?.type ?? "unknown"}.`,
      );
    }
    if (!frame.ciphertext || frame.ciphertext.direction !== "app_to_wallet") {
      throw new Error("IrohaConnect ciphertext direction is invalid.");
    }
    const envelope = decryptConnectEnvelope(
      session.appKey,
      session.sid,
      frame.direction,
      frame.seq,
      hexToBytes(frame.ciphertext.aeadHex),
    );
    if (
      envelope.payload.type !== "sign_request_raw" &&
      envelope.payload.type !== "sign_request_tx"
    ) {
      if (envelope.payload.type === "control_close") {
        this.closeSession(session.sessionToken);
        return { kind: "closed", reason: envelope.payload.reason };
      }
      return { kind: "ignored" };
    }
    if (session.requestSlot) {
      const reason =
        "Finish the current IrohaConnect approval before sending another request.";
      return {
        kind: "response",
        frameBase64: this.#encryptResult(session, {
          type: "sign_result_err",
          code: "REQUEST_IN_FLIGHT",
          message: reason,
        }),
        error: reason,
      };
    }
    try {
      assertConnectSigningPermission(session.permissions, {
        type: envelope.payload.type,
        domainTag:
          envelope.payload.type === "sign_request_raw"
            ? envelope.payload.domainTag
            : undefined,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return {
        kind: "response",
        frameBase64: this.#encryptResult(session, {
          type: "sign_result_err",
          code: "PERMISSION_DENIED",
          message: reason,
        }),
        error: reason,
      };
    }
    if (envelope.payload.type === "sign_request_raw") {
      // Reserved tags (a Torii canonical request) and tags the user cannot
      // read exactly are never signed, whatever the session was granted.
      try {
        assertConnectRawDomainTagSignable(envelope.payload.domainTag);
      } catch (error) {
        const reason = errorMessage(error);
        return {
          kind: "response",
          frameBase64: this.#encryptResult(session, {
            type: "sign_result_err",
            code: isOffchainSigningRefusal(error)
              ? error.code
              : "UNSUPPORTED_DOMAIN_TAG",
            message: reason,
          }),
          error: reason,
        };
      }
    }
    return this.#admitSigningRequest(session, envelope.payload, false);
  }

  /**
   * The execution-request corridor: one authenticated `SignRequestTx` larger
   * than the ordinary frame ceiling. Session, direction, sequence, the free
   * request slot and the session's transaction-signing permission are checked
   * before any decryption work; nothing about the session changes until the
   * AEAD authenticates; and the decrypted transaction must review as exactly
   * one native execution-proof instruction.
   */
  #processExecutionRequestFrame(
    session: ActiveSession,
    frameBytes: Uint8Array,
  ): Promise<IrohaConnectProcessedFrame> {
    const frame = decodeConnectCiphertextFrame(frameBytes);
    try {
      if (
        frame.sid !== session.sid ||
        frame.direction !== "app_to_wallet" ||
        frame.ciphertextDirection !== "app_to_wallet"
      ) {
        throw new Error(
          "IrohaConnect execution-size frame does not match the approved session.",
        );
      }
      if (frame.seq !== session.nextAppSequence) {
        throw new Error(
          `IrohaConnect app sent sequence ${frame.seq}; expected ${session.nextAppSequence}.`,
        );
      }
      if (session.requestSlot) {
        throw new Error(
          "An execution-size IrohaConnect request cannot arrive while another request awaits approval.",
        );
      }
      assertConnectSigningPermission(session.permissions, {
        type: "sign_request_tx",
      });
      const envelope = decryptConnectEnvelope(
        session.appKey,
        session.sid,
        frame.direction,
        frame.seq,
        frame.aead,
      );
      session.nextAppSequence += 1;
      if (envelope.payload.type !== "sign_request_tx") {
        throw new Error(
          "Execution-size IrohaConnect frames may carry only a transaction signing request.",
        );
      }
      return this.#admitSigningRequest(session, envelope.payload, true);
    } finally {
      frame.aead.fill(0);
    }
  }

  async #admitSigningRequest(
    session: ActiveSession,
    payload: Extract<
      ConnectEnvelopePayload,
      { type: "sign_request_raw" | "sign_request_tx" }
    >,
    executionRequest: boolean,
  ): Promise<IrohaConnectProcessedFrame> {
    const envelope = { payload };
    const message =
      envelope.payload.type === "sign_request_raw"
        ? base64ToBytes(envelope.payload.bytesBase64)
        : base64ToBytes(envelope.payload.txBytesBase64);
    if (message.length === 0) {
      const reason = "IrohaConnect signing request is empty.";
      return {
        kind: "response",
        frameBase64: this.#encryptResult(session, {
          type: "sign_result_err",
          code: "INVALID_REQUEST",
          message: reason,
        }),
        error: reason,
      };
    }
    let review: ConnectTransactionReview | null = null;
    let reservation: ActiveRequestSlot | null = null;
    if (envelope.payload.type === "sign_request_tx") {
      // Hold the session's only request slot before the first await, so no
      // other request can be admitted while this one is under review.
      reservation = { phase: "reviewing", request: null };
      session.requestSlot = reservation;
      try {
        const reviewed = await this.#dependencies.reviewTransaction(
          session.context,
          Uint8Array.from(message),
        );
        this.#requireReservation(session, reservation, message);
        if (
          !isConnectTransactionReview(reviewed.review) ||
          reviewed.review.authority !== session.context.accountId ||
          reviewed.review.networkId !== session.context.networkId ||
          bytesToHex(reviewed.payloadHash) !== reviewed.review.payloadHashHex ||
          reviewed.review.payloadByteLength !== message.length
        ) {
          throw new Error(
            "the review is not bound to this session's account, network and payload.",
          );
        }
        requireEveryInstructionReviewed(reviewed.review);
        if (
          executionRequest &&
          !isExecutionRequestTransactionReview(reviewed.review)
        ) {
          throw new Error(
            "execution-size requests must contain exactly one reviewed native game settlement.",
          );
        }
        review = reviewed.review;
      } catch (error) {
        message.fill(0);
        // A closed, replaced or context-switched session gets no answer.
        this.#requireReservation(session, reservation, message);
        session.requestSlot = null;
        const reason = `The wallet refused this transaction: ${
          error instanceof Error ? error.message : String(error)
        }`;
        return {
          kind: "response",
          frameBase64: this.#encryptResult(session, {
            type: "sign_result_err",
            code: "INVALID_TRANSACTION",
            message: reason,
          }),
          error: reason,
        };
      }
    }
    let request: PendingRequest;
    try {
      request = {
        requestToken: this.#uniqueToken(),
        sessionToken: session.sessionToken,
        contextKey: session.contextKey,
        requestType: envelope.payload.type,
        domainTag:
          envelope.payload.type === "sign_request_raw"
            ? envelope.payload.domainTag
            : null,
        message: Uint8Array.from(message),
        review,
        reviewDigestHex: review
          ? connectTransactionReviewDigestHex(review)
          : null,
        signingKey: null,
        executionRequest,
        expiresAtMs: this.#dependencies.now() + REQUEST_APPROVAL_TTL_MS,
      };
    } catch (error) {
      if (reservation && session.requestSlot === reservation) {
        session.requestSlot = null;
      }
      throw error;
    } finally {
      message.fill(0);
    }
    const requestToken = request.requestToken;
    const slot: ActiveRequestSlot = {
      phase:
        request.requestType === "sign_request_raw"
          ? "resolving_signing_key"
          : "awaiting_confirmation",
      request,
    };
    session.requestSlot = slot;
    if (request.requestType === "sign_request_raw") {
      // A raw request is answered only by the account's registered off-chain
      // signing key. Read committed state before asking the user: an account
      // without that key, or with another wallet's key, is refused unprompted.
      let refusal: OffchainSigningRefusal | null = null;
      try {
        const verifiedContext = normalizeContext(
          await this.#dependencies.assertContext(session.context),
        );
        this.#requireSessionMatches(session);
        if (contextKey(verifiedContext) !== session.contextKey) {
          throw new Error(
            "The active wallet context changed before the signing-key lookup.",
          );
        }
        request.signingKey = await this.#resolveRegisteredSigningKey(
          session,
          verifiedContext,
        );
      } catch (error) {
        refusal = signingKeyUnavailable(error);
      }
      if (
        this.#sessions.get(session.sessionToken) !== session ||
        this.#currentContextKey !== session.contextKey ||
        session.requestSlot !== slot
      ) {
        // The session closed while committed state was read: nothing to answer.
        request.message.fill(0);
        return { kind: "ignored" };
      }
      if (refusal) {
        this.#finishRequest(session, request);
        const detail =
          refusal.cause === undefined
            ? ""
            : ` (${errorMessage(refusal.cause)})`;
        return {
          kind: "response",
          frameBase64: this.#encryptResult(session, {
            type: "sign_result_err",
            code: refusal.code,
            message: refusal.message,
          }),
          error: `${refusal.message}${detail}`,
        };
      }
      request.expiresAtMs = this.#dependencies.now() + REQUEST_APPROVAL_TTL_MS;
      slot.phase = "awaiting_confirmation";
    }
    return {
      kind: "request",
      requestToken,
      requestType: request.requestType,
      domainTag: request.domainTag,
      byteLength: request.message.length,
      payloadPreviewHex: bytesToHex(request.message.slice(0, 96)),
      review,
    };
  }

  async approveRequest(input: {
    sessionToken: string;
    requestToken: string;
  }): Promise<{ frameBase64: string; signed: boolean }> {
    const { session, request, expired } = this.#beginRequestExecution(input);
    try {
      if (expired) {
        return {
          frameBase64: this.#encryptResult(session, {
            type: "sign_result_err",
            code: "REQUEST_EXPIRED",
            message: "IrohaConnect request approval token has expired.",
          }),
          signed: false,
        };
      }
      const confirmationContext = {
        sid: session.sid,
        accountId: session.context.accountId,
        toriiUrl: session.context.toriiUrl,
        chainId: session.context.chainId,
        networkPrefix: session.context.networkPrefix,
        networkId: session.context.networkId,
      };
      const confirmation: IrohaConnectConfirmation =
        request.requestType === "sign_request_tx" && request.review
          ? {
              kind: "sign_request_tx",
              ...confirmationContext,
              review: request.review,
            }
          : {
              kind: "sign_request_raw",
              ...confirmationContext,
              domainTag: request.domainTag ?? "",
              byteLength: request.message.length,
              payloadPreviewHex: bytesToHex(request.message.slice(0, 96)),
            };
      const authorized = await this.#dependencies.authorize(confirmation);
      this.#requireSessionMatches(session);
      if (!authorized) {
        return {
          frameBase64: this.#encryptResult(session, {
            type: "sign_result_err",
            code: "USER_REJECTED",
            message: "Rejected by user.",
          }),
          signed: false,
        };
      }
      const verifiedContext = normalizeContext(
        await this.#dependencies.assertContext(session.context),
      );
      this.#requireSessionMatches(session);
      if (contextKey(verifiedContext) !== session.contextKey) {
        throw new Error(
          "The active wallet context changed before IrohaConnect signing.",
        );
      }
      let signature: ConnectWalletSignature;
      if (request.requestType === "sign_request_tx") {
        // Re-derive the complete review from the exact bytes under the
        // re-verified context. Every displayed field, the network, the paired
        // account and the payload hash must be exactly what the user approved.
        const reviewed = await this.#dependencies.reviewTransaction(
          verifiedContext,
          Uint8Array.from(request.message),
        );
        this.#requireSessionMatches(session);
        if (
          session.requestSlot?.request !== request ||
          session.requestSlot.phase !== "executing"
        ) {
          throw new Error("IrohaConnect request is no longer pending.");
        }
        if (
          !request.review ||
          !request.reviewDigestHex ||
          !isConnectTransactionReview(reviewed.review) ||
          connectTransactionReviewDigestHex(reviewed.review) !==
            request.reviewDigestHex ||
          connectTransactionReviewDigestHex(request.review) !==
            request.reviewDigestHex ||
          reviewed.review.payloadHashHex !== request.review.payloadHashHex ||
          bytesToHex(reviewed.payloadHash) !== request.review.payloadHashHex ||
          reviewed.review.authority !== verifiedContext.accountId ||
          reviewed.review.networkId !== verifiedContext.networkId ||
          (request.executionRequest &&
            !isExecutionRequestTransactionReview(reviewed.review))
        ) {
          throw new Error(
            "The transaction review changed after it was approved.",
          );
        }
        requireEveryInstructionReviewed(reviewed.review);
        signature = copySignature(
          await this.#dependencies.sign(
            verifiedContext,
            Uint8Array.from(reviewed.payloadHash),
          ),
        );
      } else {
        // The key may have been rotated or revoked while the user decided.
        // Sign, with the wallet's off-chain signing key over the off-chain
        // envelope, only while committed state still holds exactly the
        // record read before the prompt: same key and same generation.
        const signingKey = await this.#resolveRegisteredSigningKey(
          session,
          verifiedContext,
        );
        this.#requireSessionMatches(session);
        if (
          !request.signingKey ||
          signingKey.publicKeyHex !== request.signingKey.publicKeyHex ||
          signingKey.generation !== request.signingKey.generation
        ) {
          throw new OffchainSigningRefusal(
            "SIGNING_KEY_CHANGED",
            "This account's registered off-chain signing key changed while the request awaited approval.",
          );
        }
        signature = copySignature(
          await this.#dependencies.signRaw(verifiedContext, {
            domainTag: request.domainTag ?? "",
            bytes: Uint8Array.from(request.message),
            signingKey,
          }),
        );
      }
      this.#requireSessionMatches(session);
      return {
        frameBase64: this.#encryptResult(session, {
          type: "sign_result_ok",
          signature,
        }),
        signed: true,
      };
    } catch (error) {
      this.#requireSessionMatches(session);
      return {
        frameBase64: this.#encryptResult(session, {
          type: "sign_result_err",
          code: isOffchainSigningRefusal(error) ? error.code : "SIGNING_FAILED",
          message: errorMessage(error),
        }),
        signed: false,
      };
    } finally {
      this.#finishRequest(session, request);
    }
  }

  rejectRequest(input: { sessionToken: string; requestToken: string }): {
    frameBase64: string;
  } {
    const { session, request, expired } = this.#beginRequestExecution(input);
    try {
      return {
        frameBase64: this.#encryptResult(session, {
          type: "sign_result_err",
          code: expired ? "REQUEST_EXPIRED" : "USER_REJECTED",
          message: expired
            ? "IrohaConnect request approval token has expired."
            : "Rejected by user.",
        }),
      };
    } finally {
      this.#finishRequest(session, request);
    }
  }

  closeSession(sessionToken: string) {
    if (!isBoundaryToken(sessionToken)) return;
    const session = this.#sessions.get(sessionToken);
    if (!session) {
      return;
    }
    this.#sessions.delete(sessionToken);
    if (session.requestSlot) {
      session.requestSlot.request?.message.fill(0);
      session.requestSlot = null;
    }
    session.appKey.fill(0);
    session.walletKey.fill(0);
  }

  /**
   * The account's registered off-chain signing key, only when it is this
   * wallet's signing key. Every other outcome is a stable refusal.
   * `verifiedContext` must come from `assertContext` immediately before.
   */
  async #resolveRegisteredSigningKey(
    session: ActiveSession,
    verifiedContext: IrohaConnectWalletContext,
  ): Promise<RegisteredAccountSigningKey> {
    let registered: RegisteredAccountSigningKey | null;
    try {
      const resolved = await this.#dependencies.resolveAccountSigningKey({
        ...verifiedContext,
      });
      registered =
        resolved === null
          ? null
          : normalizeRegisteredAccountSigningKey(resolved);
    } catch (error) {
      throw signingKeyUnavailable(error);
    }
    if (registered === null) {
      throw new OffchainSigningRefusal(
        "SIGNING_KEY_REQUIRED",
        "This account has no registered off-chain signing key, so the wallet cannot sign raw requests for it.",
      );
    }
    if (
      session.walletSigningPublicKeyHex === null ||
      registered.publicKeyHex !== session.walletSigningPublicKeyHex
    ) {
      throw new OffchainSigningRefusal(
        "SIGNING_KEY_MISMATCH",
        "This account's registered off-chain signing key is not this wallet's signing key.",
      );
    }
    return registered;
  }

  #beginRequestExecution(input: {
    sessionToken: string;
    requestToken: string;
  }): {
    session: ActiveSession;
    request: PendingRequest;
    expired: boolean;
  } {
    const session = this.#requireSession(input.sessionToken);
    const requestToken = input.requestToken;
    const slot = session.requestSlot;
    const request = slot?.request;
    if (
      !isBoundaryToken(requestToken) ||
      !slot ||
      !request ||
      request.requestToken !== requestToken ||
      request.sessionToken !== session.sessionToken ||
      request.contextKey !== session.contextKey ||
      slot.phase !== "awaiting_confirmation" ||
      slot.request !== request
    ) {
      throw new Error(
        "IrohaConnect request approval token is invalid, stale, or belongs to another session.",
      );
    }
    slot.phase = "executing";
    return {
      session,
      request,
      expired: this.#dependencies.now() > request.expiresAtMs,
    };
  }

  #finishRequest(session: ActiveSession, request: PendingRequest): void {
    if (session.requestSlot?.request === request) {
      session.requestSlot = null;
    }
    request.message.fill(0);
  }

  /**
   * After an awaited review: the session must still be current and still hold
   * this exact reservation. Otherwise the reservation is abandoned (a new
   * owner of the slot is left alone) and the review result is discarded.
   */
  #requireReservation(
    session: ActiveSession,
    reservation: ActiveRequestSlot,
    message: Uint8Array,
  ) {
    try {
      this.#requireSessionMatches(session);
      if (session.requestSlot !== reservation) {
        throw new Error("IrohaConnect session is closed or stale.");
      }
    } catch (error) {
      message.fill(0);
      if (session.requestSlot === reservation) {
        session.requestSlot = null;
      }
      throw error;
    }
  }

  #encryptResult(
    session: ActiveSession,
    payload: Extract<
      ConnectEnvelopePayload,
      { type: "sign_result_ok" | "sign_result_err" }
    >,
  ) {
    this.#requireSessionMatches(session);
    const sequence = session.nextWalletSequence;
    const aead = encryptConnectEnvelope(
      session.walletKey,
      session.sid,
      "wallet_to_app",
      sequence,
      payload,
    );
    const frame = encodeCiphertextConnectFrame({
      sid: session.sid,
      direction: "wallet_to_app",
      seq: sequence,
      aead,
    });
    session.nextWalletSequence += 1;
    return bytesToBase64(frame);
  }

  #requireSession(sessionToken: string) {
    const session = isBoundaryToken(sessionToken)
      ? this.#sessions.get(sessionToken)
      : undefined;
    if (!session) {
      throw new Error("IrohaConnect session token is invalid or stale.");
    }
    this.#requireSessionMatches(session);
    return session;
  }

  #requireSessionMatches(session: ActiveSession) {
    this.#requireContextKey(session.contextKey);
    if (this.#sessions.get(session.sessionToken) !== session) {
      throw new Error("IrohaConnect session is closed or stale.");
    }
  }

  #requireCurrentContext(context: IrohaConnectWalletContext) {
    this.#requireContextKey(contextKey(normalizeContext(context)));
  }

  #requireContextKey(expected: string) {
    if (!this.#currentContextKey || this.#currentContextKey !== expected) {
      throw new Error(
        "The active wallet context does not match this IrohaConnect approval.",
      );
    }
  }

  #requireGeneration(expected: number) {
    if (expected !== this.#generation) {
      throw new Error("IrohaConnect approval is stale.");
    }
  }

  #requireSessionSlotAvailable() {
    if (
      this.#pendingSessions.size > 0 ||
      this.#authorizingSessions.size > 0 ||
      this.#sessions.size > 0
    ) {
      throw new Error(
        "Close the current IrohaConnect session before preparing another.",
      );
    }
  }

  #requireNotExpired(expiresAtMs: number, label: string) {
    if (this.#dependencies.now() > expiresAtMs) {
      throw new Error(`${label} token has expired.`);
    }
  }

  #uniqueToken() {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const token = this.#dependencies.randomToken();
      if (!isBoundaryToken(token)) {
        throw new Error(
          "IrohaConnect token generator must return an exact 32-byte base64url token.",
        );
      }
      if (
        !this.#pendingSessions.has(token) &&
        !this.#authorizingSessions.has(token) &&
        !this.#sessions.has(token) &&
        ![...this.#sessions.values()].some(
          (session) => session.requestSlot?.request?.requestToken === token,
        )
      ) {
        return token;
      }
    }
    throw new Error("Unable to allocate a unique IrohaConnect token.");
  }

  #disposeAll() {
    this.#pendingSessions.forEach((pending) => {
      pending.appKey.fill(0);
      pending.walletKey.fill(0);
    });
    this.#authorizingSessions.forEach((pending) => {
      pending.appKey.fill(0);
      pending.walletKey.fill(0);
    });
    this.#sessions.forEach((session) => {
      session.requestSlot?.request?.message.fill(0);
      session.requestSlot = null;
      session.appKey.fill(0);
      session.walletKey.fill(0);
    });
    this.#pendingSessions.clear();
    this.#authorizingSessions.clear();
    this.#sessions.clear();
  }
}
