import { hkdfSync } from "node:crypto";
import {
  NetworkId,
  OffchainSignaturePurposeV1,
  buildOffchainSigningMessageV1,
  normalizeAccountSigningKey,
  offchainPurposeForConnectRawTag,
} from "@iroha/iroha-js/connect-browser";
import {
  loadKeyPair,
  normalizeCryptoAlgorithm,
  publicKeyFromPrivate,
  sign,
} from "@iroha/iroha-js/crypto";
import { parseAccountAddressLiteral } from "./accountAddress";

/**
 * Off-chain signing of IrohaConnect raw requests
 * (`specs/account_signing_keys.md` in the Iroha repository).
 *
 * An account's controller (its transaction key) signs only transactions and
 * the wallet-built Connect approval. Everything a dApp asks the wallet to sign
 * as raw bytes is signed by a separate off-chain signing key, over the SDK's
 * off-chain envelope, and only while that key is the one the account has
 * registered on chain.
 */

/**
 * Versioned domain-separation tag of the wallet's off-chain signing key.
 *
 * `signing seed = HKDF-SHA-256(IKM = the account's 32-byte Ed25519 private
 * seed, salt = empty, info = UTF-8 of this tag, L = 32)`; the result is the
 * Ed25519 seed of the signing key. It is recoverable from the recovery phrase
 * and needs no vault or backup schema. Changing the scheme needs a new tag.
 */
export const WALLET_OFFCHAIN_SIGNING_KEY_DERIVATION_TAG_V1 =
  "iroha:wallet:offchain-signing-key:v1";

const ED25519 = "ed25519";
const ED25519_KEY_BYTES = 32;
const ED25519_SIGNATURE_BYTES = 64;
const UINT32_MAX = 0xffff_ffff;
const LOWER_HEX_PUBLIC_KEY = /^[0-9a-f]{64}$/u;

/** Largest JSON body of Torii `GET /v1/accounts/{account_id}/signing-key`. */
export const ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES = 1_024;

/** Stable, dApp-facing reasons the wallet refuses a raw request. */
export type OffchainSigningRefusalCode =
  /** The account has no registered off-chain signing key. */
  | "SIGNING_KEY_REQUIRED"
  /** The registered key is not this wallet's off-chain signing key. */
  | "SIGNING_KEY_MISMATCH"
  /** The registered key could not be read from committed state. */
  | "SIGNING_KEY_UNAVAILABLE"
  /** The registered record changed between review and approval. */
  | "SIGNING_KEY_CHANGED"
  /** The wallet signs no raw request under this domain tag. */
  | "UNSUPPORTED_DOMAIN_TAG";

const REFUSAL_CODES: ReadonlySet<string> = new Set<OffchainSigningRefusalCode>([
  "SIGNING_KEY_REQUIRED",
  "SIGNING_KEY_MISMATCH",
  "SIGNING_KEY_UNAVAILABLE",
  "SIGNING_KEY_CHANGED",
  "UNSUPPORTED_DOMAIN_TAG",
]);

const CONNECT_RAW_DOMAIN_TAG_MAX_BYTES = 256;

/**
 * Refuse a `SignRequestRaw` domain tag the wallet must not sign under.
 *
 * - A tag the SDK maps to any purpose but opaque Connect bytes is reserved.
 *   `iroha:torii:canonical-request:v1` would make the signature a Torii
 *   request authentication, and the SDK exports no canonical-request parser
 *   to check and show the request the user would authorize.
 * - A tag the user cannot read exactly (control or invisible format
 *   characters such as a byte-order mark, surrounding whitespace, a
 *   non-NFC spelling, or more than 256 UTF-8 bytes) could pass for another.
 */
export const assertConnectRawDomainTagSignable = (domainTag: unknown): void => {
  if (
    typeof domainTag !== "string" ||
    domainTag.length === 0 ||
    Buffer.byteLength(domainTag, "utf8") > CONNECT_RAW_DOMAIN_TAG_MAX_BYTES ||
    domainTag.trim() !== domainTag ||
    domainTag.normalize("NFC") !== domainTag ||
    /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(domainTag)
  ) {
    throw new OffchainSigningRefusal(
      "UNSUPPORTED_DOMAIN_TAG",
      "The wallet signs raw requests only under an exactly displayable domain tag.",
    );
  }
  if (
    offchainPurposeForConnectRawTag(domainTag) !==
    OffchainSignaturePurposeV1.CONNECT_RAW
  ) {
    throw new OffchainSigningRefusal(
      "UNSUPPORTED_DOMAIN_TAG",
      "The wallet does not sign raw requests under a reserved Torii domain tag.",
    );
  }
};

export class OffchainSigningRefusal extends Error {
  readonly code: OffchainSigningRefusalCode;

  /**
   * `message` is sent to the requesting dApp; keep local diagnostics in
   * `options.cause`, which stays inside the wallet.
   */
  constructor(
    code: OffchainSigningRefusalCode,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "OffchainSigningRefusal";
    this.code = code;
  }
}

export const isOffchainSigningRefusal = (
  error: unknown,
): error is OffchainSigningRefusal =>
  error instanceof Error &&
  error.name === "OffchainSigningRefusal" &&
  REFUSAL_CODES.has(String((error as { code?: unknown }).code));

/** An account's off-chain signing key as registered in committed state. */
export type RegisteredAccountSigningKey = Readonly<{
  /** Lowercase hex of the 32-byte Ed25519 public key. */
  publicKeyHex: string;
  /** Registration generation; every off-chain envelope binds it. */
  generation: number;
}>;

/** Validate a registered signing key that crossed a wallet-internal boundary. */
export const normalizeRegisteredAccountSigningKey = (
  value: unknown,
): RegisteredAccountSigningKey => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError("Account signing key must be an object.");
  }
  const { publicKeyHex, generation } = value as Record<string, unknown>;
  if (
    typeof publicKeyHex !== "string" ||
    !LOWER_HEX_PUBLIC_KEY.test(publicKeyHex)
  ) {
    throw new TypeError(
      "Account signing key must be a 32-byte lowercase-hex Ed25519 public key.",
    );
  }
  if (
    typeof generation !== "number" ||
    !Number.isInteger(generation) ||
    // The ledger numbers an account's first signing key 1 and raises the
    // generation on every change, so an active key never has generation 0.
    generation < 1 ||
    generation > UINT32_MAX
  ) {
    throw new TypeError(
      "Account signing key generation must be an integer between 1 and 4294967295.",
    );
  }
  return Object.freeze({ publicKeyHex, generation });
};

/**
 * Decode the exact JSON body of Torii `GET /v1/accounts/{account_id}/signing-key`
 * (`{ "public_key": "ed0120…", "generation": n }`) with the SDK's normalizer.
 * Any other shape is rejected rather than coerced.
 */
export const decodeAccountSigningKeyResponse = (
  payload: unknown,
): RegisteredAccountSigningKey => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Account signing key response must be a JSON object.");
  }
  const keys = Object.keys(payload);
  if (
    keys.length !== 2 ||
    !keys.includes("public_key") ||
    !keys.includes("generation")
  ) {
    throw new Error(
      "Account signing key response must contain exactly public_key and generation.",
    );
  }
  const { public_key: publicKey, generation } = payload as Record<
    string,
    unknown
  >;
  if (typeof publicKey !== "string" || typeof generation !== "number") {
    throw new Error(
      "Account signing key response must carry a public_key string and a generation number.",
    );
  }
  const normalized = normalizeAccountSigningKey({
    public_key: publicKey,
    generation,
  });
  return normalizeRegisteredAccountSigningKey({
    publicKeyHex: Buffer.from(normalized.publicKey).toString("hex"),
    generation: normalized.generation,
  });
};

/**
 * Run `operation` with the wallet's off-chain signing key of an account, then
 * wipe every private copy. `operation` must be synchronous: the key is gone
 * when it returns. The signing key is never the account's transaction key.
 */
export const withWalletOffchainSigningKeyV1 = <T>(
  input: { accountPrivateKey: Uint8Array; signingAlgorithm: string },
  operation: (key: { privateKey: Buffer; publicKey: Buffer }) => T,
): T => {
  if (normalizeCryptoAlgorithm(input.signingAlgorithm) !== ED25519) {
    throw new Error(
      "The wallet derives off-chain signing keys only for Ed25519 accounts.",
    );
  }
  // `loadKeyPair` accepts the 32-byte seed or the 64-byte seed+public form,
  // checks the latter, and returns a private copy of the seed.
  const account = loadKeyPair(input.accountPrivateKey, { algorithm: ED25519 });
  let signingSeed: Buffer | null = null;
  try {
    if (account.privateKey.length !== ED25519_KEY_BYTES) {
      throw new Error("The account Ed25519 private seed must be 32 bytes.");
    }
    signingSeed = Buffer.from(
      hkdfSync(
        "sha256",
        account.privateKey,
        Buffer.alloc(0),
        Buffer.from(WALLET_OFFCHAIN_SIGNING_KEY_DERIVATION_TAG_V1, "utf8"),
        ED25519_KEY_BYTES,
      ),
    );
    const publicKey = Buffer.from(
      publicKeyFromPrivate(signingSeed, { algorithm: ED25519 }),
    );
    if (
      publicKey.length !== ED25519_KEY_BYTES ||
      publicKey.equals(Buffer.from(account.publicKey))
    ) {
      throw new Error(
        "The off-chain signing key must be a distinct Ed25519 key, never the transaction key.",
      );
    }
    return operation({ privateKey: signingSeed, publicKey });
  } finally {
    account.privateKey.fill(0);
    signingSeed?.fill(0);
  }
};

/** Lowercase hex of the wallet's off-chain signing public key of an account. */
export const walletOffchainSigningPublicKeyHexV1 = (input: {
  accountPrivateKey: Uint8Array;
  signingAlgorithm: string;
}): string =>
  withWalletOffchainSigningKeyV1(input, ({ publicKey }) =>
    publicKey.toString("hex"),
  );

export type ConnectRawSigningMessageInput = Readonly<{
  /** The session's exact, canonical `NetworkId` literal. */
  networkId: string;
  networkPrefix: number;
  /** The approved account's canonical I105 literal for `networkPrefix`. */
  accountId: string;
  /** Generation of the registered signing key. */
  generation: number;
  domainTag: string;
  bytes: Uint8Array;
}>;

/**
 * The SDK off-chain envelope a wallet signs for `SignRequestRaw`: always the
 * opaque Connect-bytes purpose. Reserved tags (a Torii canonical request) and
 * tags the user cannot read exactly are refused, so no Connect raw request
 * yields a Torii request authentication.
 */
export const buildConnectRawSigningMessageV1 = (
  input: ConnectRawSigningMessageInput,
): Uint8Array => {
  assertConnectRawDomainTagSignable(input.domainTag);
  return buildOffchainSigningMessageV1({
    purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
    networkId: NetworkId.parse(input.networkId),
    accountCanonicalBytes: parseAccountAddressLiteral(
      input.accountId,
      "accountId",
      input.networkPrefix,
    ).canonicalBytes(),
    generation: input.generation,
    domainTag: input.domainTag,
    bytes: input.bytes,
  });
};

/**
 * Sign a Connect raw request with the wallet's off-chain signing key over the
 * off-chain envelope. Refuses unless that key is the one the account has
 * registered, so the reply always verifies against committed state.
 */
export const signConnectRawRequestV1 = (
  input: Omit<ConnectRawSigningMessageInput, "generation"> & {
    accountPrivateKey: Uint8Array;
    signingAlgorithm: string;
    /** The account's signing key as read from committed state. */
    signingKey: RegisteredAccountSigningKey;
  },
): Buffer => {
  const signingKey = normalizeRegisteredAccountSigningKey(input.signingKey);
  const message = buildConnectRawSigningMessageV1({
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
    accountId: input.accountId,
    generation: signingKey.generation,
    domainTag: input.domainTag,
    bytes: input.bytes,
  });
  return withWalletOffchainSigningKeyV1(input, ({ privateKey, publicKey }) => {
    if (publicKey.toString("hex") !== signingKey.publicKeyHex) {
      throw new OffchainSigningRefusal(
        "SIGNING_KEY_MISMATCH",
        "The account's registered off-chain signing key is not this wallet's signing key.",
      );
    }
    const signature = Buffer.from(
      sign(Buffer.from(message), privateKey, { algorithm: ED25519 }),
    );
    if (signature.length !== ED25519_SIGNATURE_BYTES) {
      throw new Error("The off-chain Ed25519 signature must be 64 bytes.");
    }
    return signature;
  });
};
