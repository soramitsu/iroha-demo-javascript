import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { blake2b } from "@noble/hashes/blake2b";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { NetworkId } from "@iroha/iroha-js/connect-browser";
const NETWORK_ID_BYTE_LENGTH = 32;

/** ML-KEM-768 sizes of the Connect v1 key exchange. */
export const CONNECT_APP_PUBLIC_KEY_BYTES = 1184;
export const CONNECT_WALLET_CIPHERTEXT_BYTES = 1088;

export type ConnectDirection = "app_to_wallet" | "wallet_to_app";

// The first-release relay contract deliberately caps one complete frame above
// Torii's default 256 KiB signed-transaction ceiling. This bounds attacker-
// controlled WebSocket, base64, Norito, and approval-dialog work in both the
// renderer and preload.
export const IROHA_CONNECT_MAX_FRAME_BYTES = 512 * 1024;

/**
 * Exceptional corridor for one `SignRequestTx` whose canonical transaction
 * carries a single native execution-proof instruction (the SORA Cars game
 * settlement). The transaction bound is the SDK's
 * `EXECUTION_PROOF_MAX_ENVELOPE_BYTES_V1`; Torii's wallet egress adds a fixed
 * 472-byte frame around it (element-framed 288-byte session ID, direction,
 * sequence, ciphertext framing, envelope header and Poly1305 tag). Frames in
 * this corridor are admitted only inside an approved session that may sign
 * transactions, with no request in flight, at the next app sequence, and only
 * after AEAD authentication do their contents reach the transaction review.
 */
export const IROHA_CONNECT_MAX_EXECUTION_TRANSACTION_BYTES = 4 * 1024 * 1024;
export const IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES = 472;
export const IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES =
  IROHA_CONNECT_MAX_EXECUTION_TRANSACTION_BYTES +
  IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES;

/** Which ceiling a relay frame reader enforces. */
export type IrohaConnectFrameLimit = "ordinary" | "execution_request";

export const irohaConnectFrameLimitBytes = (
  limit: IrohaConnectFrameLimit,
): number => {
  if (limit === "ordinary") return IROHA_CONNECT_MAX_FRAME_BYTES;
  if (limit === "execution_request") {
    return IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES;
  }
  throw new Error("IrohaConnect frame limit is invalid.");
};

export interface ConnectPermissions {
  methods: string[];
  events: string[];
  resources: string[] | null;
}

export interface ConnectPreview {
  sid: string;
  sidBytesHex: string;
  nonceHex: string;
  privateKeyHex: string;
  publicKeyHex: string;
  walletUri: string;
  appUri: string;
  wsUrl: string;
  createdAt: number;
}

export interface ConnectSignInProof {
  domain: string;
  uri: string;
  statement: string;
  issuedAt: string;
  nonce: string;
}

export interface ConnectWalletSignature {
  algorithmCode: number;
  algorithmLabel: string;
  signatureHex: string;
  signatureBase64: string;
}

export type ConnectEnvelopePayload =
  | {
      type: "control_close";
      who: "app" | "wallet";
      code: number;
      reason: string;
      retryable: boolean;
    }
  | {
      type: "control_reject";
      code: number;
      codeId: string;
      reason: string;
    }
  | {
      type: "sign_request_raw";
      domainTag: string;
      bytesHex: string;
      bytesBase64: string;
      bytesLength: number;
    }
  | {
      type: "sign_request_tx";
      txBytesHex: string;
      txBytesBase64: string;
      txBytesLength: number;
    }
  | {
      type: "sign_result_ok";
      signature: ConnectWalletSignature;
    }
  | {
      type: "sign_result_err";
      code: string;
      message: string;
    }
  | {
      type: "display_request";
      title: string;
      body: string;
    };

export interface ConnectEnvelopeSummary {
  seq: number;
  payload: ConnectEnvelopePayload;
}

export type ConnectControlPayload =
  | {
      type: "approve";
      /** ML-KEM-768 ciphertext encapsulated to the app's Open key. */
      walletCiphertextHex: string;
      accountId: string;
      /** The key that controls `accountId` and signs the approval preimage. */
      accountPublicKeyHex: string;
      permissions: ConnectPermissions | null;
      proof: ConnectSignInProof | null;
      signature: ConnectWalletSignature;
    }
  | {
      type: "reject";
      code: number;
      codeId: string;
      reason: string;
    }
  | {
      type: "close";
      who: "app" | "wallet";
      code: number;
      reason: string;
      retryable: boolean;
    }
  | {
      type: "ping" | "pong";
      nonce: number;
    }
  | {
      type: "server_event";
      eventName: string;
      payload: Record<string, unknown>;
    }
  | {
      type: "open";
      appPublicKeyHex: string;
      constraints: {
        networkId: string;
      };
      appMeta: {
        name: string;
        url: string | null;
        iconHash: string | null;
      } | null;
      permissions: ConnectPermissions | null;
    };

export interface ConnectFrameSummary {
  sid: string;
  sidHex: string;
  direction: ConnectDirection;
  seq: number;
  kind: "control" | "ciphertext";
  control: ConnectControlPayload | null;
  ciphertext: {
    direction: ConnectDirection;
    aeadHex: string;
    aeadLength: number;
  } | null;
}

export type ConnectSigningRequest = Extract<
  ConnectEnvelopePayload,
  { type: "sign_request_raw" | "sign_request_tx" }
>;

export const copyConnectPermissions = (
  permissions: ConnectPermissions | null,
): ConnectPermissions | null =>
  permissions
    ? {
        methods: [...permissions.methods],
        events: [...permissions.events],
        resources: permissions.resources ? [...permissions.resources] : null,
      }
    : null;

export const assertConnectSigningPermission = (
  permissions: ConnectPermissions | null,
  request: Pick<ConnectSigningRequest, "type"> & {
    domainTag?: string;
  },
) => {
  const method =
    request.type === "sign_request_raw" ? "sign_raw" : "sign_transaction";
  if (!permissions?.methods.includes(method)) {
    throw new Error(`IrohaConnect Open permissions do not grant ${method}.`);
  }
  // `resources` scopes raw signing to exact domain tags. SignRequestTx has no
  // resource selector, so a session may grant both methods: transaction
  // requests need only `sign_transaction` (each one is decoded and approved
  // individually), while raw requests stay limited to the listed domains.
  if (
    request.type === "sign_request_raw" &&
    (!request.domainTag || !permissions.resources?.includes(request.domainTag))
  ) {
    throw new Error(
      `IrohaConnect Open permissions do not grant raw-signing domain "${request.domainTag || ""}".`,
    );
  }
};

const encoder = new TextEncoder();
// Exact UTF-8 only: malformed bytes are an error, and a leading byte-order
// mark stays in the string (`ignoreBOM` keeps it) instead of being stripped.
// A decoded Connect string therefore re-encodes to the bytes on the wire, so
// a domain tag or account cannot be checked and signed as another spelling.
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
const APPROVE_DOMAIN = encoder.encode("iroha-connect|approve|v1");
const RELAY_AUTH_DOMAIN = encoder.encode("iroha-connect|relay-auth|v1");
const KEM_LABEL = encoder.encode("ml-kem-768");
const SALT_PREFIX = encoder.encode("iroha-connect|salt|ml-kem-768|");
const APP_INFO = encoder.encode("iroha-connect|k_app");
const WALLET_INFO = encoder.encode("iroha-connect|k_wallet");
const NORITO_MAGIC = encoder.encode("NRT0");
const CONNECT_AAD_PREFIX = encoder.encode("connect:v1");
const CONNECT_SID_PREFIX = encoder.encode("iroha-connect|sid|ml-kem-768|");
const ENVELOPE_V1_SCHEMA = Uint8Array.from([
  0x69, 0x47, 0xaf, 0xe3, 0xe8, 0xa8, 0x54, 0x46, 0xd6, 0xa3, 0xee, 0x7b, 0xb1,
  0xa3, 0x7c, 0x0a,
]);
// Norito schema hash of `iroha_crypto::PublicKey`: the first 16 bytes of
// SHA-256("norito:v1:type-name\0" || type name).
const PUBLIC_KEY_SCHEMA = sha256(
  encoder.encode("norito:v1:type-name\0iroha_crypto::PublicKey"),
).slice(0, 16);
const NORITO_COMPACT_LEN_FLAG = 0x02;
/** Norito `PublicKey` wire tag of Ed25519, the wallet's only Connect signer. */
const ED25519_PUBLIC_KEY_TAG = 0;
const CRC64_XZ_POLY = 0xc96c5795d7870f42n;
const CRC64_XZ_INIT = 0xffff_ffff_ffff_ffffn;

const concatBytes = (...parts: Uint8Array[]) => {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

const assertSafeU64 = (value: number | bigint, name: string) => {
  const normalized = typeof value === "bigint" ? value : BigInt(value);
  if (normalized < 0n || normalized > 0xffff_ffff_ffff_ffffn) {
    throw new RangeError(`${name} must fit in u64`);
  }
  return normalized;
};

const encodeU16 = (value: number) => {
  const out = new Uint8Array(2);
  new DataView(out.buffer).setUint16(0, value, true);
  return out;
};

const encodeU32 = (value: number) => {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value, true);
  return out;
};

const encodeU64 = (value: number | bigint) => {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, assertSafeU64(value, "u64"), true);
  return out;
};

const encodeBool = (value: boolean) => Uint8Array.of(value ? 1 : 0);

const encodeString = (value: string) => {
  const bytes = encoder.encode(value);
  return concatBytes(encodeU64(bytes.length), bytes);
};

const encodeField = (payload: Uint8Array) =>
  concatBytes(encodeU64(payload.length), payload);

const encodeStruct = (fields: Uint8Array[]) =>
  concatBytes(...fields.map(encodeField));

const encodeVec = <T>(values: T[], encodeItem: (value: T) => Uint8Array) => {
  const parts: Uint8Array[] = [encodeU64(values.length)];
  values.forEach((value) => {
    const payload = encodeItem(value);
    parts.push(encodeField(payload));
  });
  return concatBytes(...parts);
};

const encodeByteVec = (bytes: Uint8Array) =>
  concatBytes(encodeU64(bytes.length), bytes);

const encodeOption = <T>(
  value: T | null | undefined,
  encodeItem: (value: T) => Uint8Array,
) => {
  if (value === null || value === undefined) {
    return Uint8Array.of(0);
  }
  const payload = encodeItem(value);
  return concatBytes(Uint8Array.of(1), encodeU64(payload.length), payload);
};

const requireByteLength = (
  bytes: Uint8Array,
  length: number,
  label: string,
) => {
  if (bytes.length !== length) {
    throw new RangeError(`${label} must be ${length} bytes`);
  }
  return bytes;
};

/**
 * Norito byte elements as the Torii Connect relay encodes and requires them in
 * plaintext frames: every byte is its own u64-length-prefixed element. The
 * relay decodes and re-encodes every frame, so raw byte arrays are rejected
 * and never delivered.
 */
const encodeByteElements = (bytes: Uint8Array) =>
  concatBytes(...Array.from(bytes, (byte) => encodeField(Uint8Array.of(byte))));

/** Norito `[u8; N]` (a 32-byte array occupies 288 bytes). */
const encodeFixedBytes = (bytes: Uint8Array, length: number, label: string) =>
  encodeByteElements(requireByteLength(bytes, length, label));

const hexCharCode = (value: number) => (value < 10 ? 48 + value : 87 + value);

export const bytesToHex = (bytes: Uint8Array) => {
  const chars = new Uint8Array(bytes.length * 2);
  try {
    for (let index = 0; index < bytes.length; index += 1) {
      const value = bytes[index]!;
      chars[index * 2] = hexCharCode(value >> 4);
      chars[index * 2 + 1] = hexCharCode(value & 0x0f);
    }
    return decoder.decode(chars);
  } finally {
    chars.fill(0);
  }
};

const hexNibble = (code: number) => {
  if (code >= 48 && code <= 57) return code - 48;
  const lower = code | 0x20;
  if (lower >= 97 && lower <= 102) return lower - 87;
  return -1;
};

export const hexToBytes = (hex: string) => {
  const normalized = hex.trim().replace(/^0x/i, "");
  if (!normalized || normalized.length % 2 !== 0) {
    throw new Error("hex input must contain an even number of hex characters");
  }
  const out = new Uint8Array(normalized.length / 2);
  for (let index = 0; index < out.length; index += 1) {
    const high = hexNibble(normalized.charCodeAt(index * 2));
    const low = hexNibble(normalized.charCodeAt(index * 2 + 1));
    if (high < 0 || low < 0) {
      out.fill(0);
      throw new Error(
        "hex input must contain an even number of hex characters",
      );
    }
    out[index] = (high << 4) | low;
  }
  return out;
};

// `String.fromCharCode` takes its arguments on the stack, so large inputs are
// converted in bounded chunks; per-byte string concatenation is quadratic in
// practice for multi-megabyte execution-proof requests.
const BINARY_STRING_CHUNK = 0x8000;

export const bytesToBase64 = (bytes: Uint8Array) => {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += BINARY_STRING_CHUNK) {
    chunks.push(
      String.fromCharCode.apply(
        null,
        bytes.subarray(
          offset,
          offset + BINARY_STRING_CHUNK,
        ) as unknown as number[],
      ),
    );
  }
  return btoa(chunks.join(""));
};

const bytesToBase64Url = (bytes: Uint8Array) =>
  bytesToBase64(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");

export const base64UrlToBytes = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (normalized.length % 4 || 4)) % 4);
  const binary = atob(`${normalized}${padding}`);
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    out[index] = binary.charCodeAt(index);
  }
  return out;
};

export const base64ToBytes = (value: string) => {
  const binary = atob(value.trim());
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    out[index] = binary.charCodeAt(index);
  }
  return out;
};

export const requireBoundedIrohaConnectFrame = (
  bytes: Uint8Array,
  limit: IrohaConnectFrameLimit = "ordinary",
): Uint8Array => {
  const maximum = irohaConnectFrameLimitBytes(limit);
  if (bytes.byteLength < 1 || bytes.byteLength > maximum) {
    throw new Error(
      `IrohaConnect relay frames must contain 1..${maximum} bytes.`,
    );
  }
  return bytes;
};

export const decodeIrohaConnectFrameBase64 = (
  value: unknown,
  limit: IrohaConnectFrameLimit = "ordinary",
): Uint8Array => {
  const maximum = irohaConnectFrameLimitBytes(limit);
  if (
    typeof value !== "string" ||
    value.length < 4 ||
    value.length > Math.ceil(maximum / 3) * 4 ||
    value.trim() !== value
  ) {
    throw new Error("IrohaConnect frame base64 is invalid or oversized.");
  }
  let bytes: Uint8Array;
  try {
    bytes = requireBoundedIrohaConnectFrame(base64ToBytes(value), limit);
  } catch (error) {
    throw new Error("IrohaConnect frame base64 is invalid or oversized.", {
      cause: error,
    });
  }
  if (bytesToBase64(bytes) !== value) {
    throw new Error("IrohaConnect frame base64 is not canonical.");
  }
  return bytes;
};

export const readIrohaConnectRelayFrame = async (
  data: unknown,
  limit: IrohaConnectFrameLimit = "ordinary",
): Promise<Uint8Array> => {
  const maximum = irohaConnectFrameLimitBytes(limit);
  let bytes: Uint8Array;
  if (data instanceof Uint8Array) {
    bytes = data;
  } else if (data instanceof ArrayBuffer) {
    bytes = new Uint8Array(data);
  } else if (ArrayBuffer.isView(data)) {
    bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  } else if (typeof Blob !== "undefined" && data instanceof Blob) {
    if (data.size < 1 || data.size > maximum) {
      throw new Error(
        `IrohaConnect relay frames must contain 1..${maximum} bytes.`,
      );
    }
    bytes = new Uint8Array(await data.arrayBuffer());
  } else {
    throw new Error("IrohaConnect relay returned a non-binary frame.");
  }
  return requireBoundedIrohaConnectFrame(bytes, limit);
};

/**
 * Renderer admission for a frame received inside an IrohaConnect session.
 *
 * Every frame keeps the ordinary ceiling unless the session is approved and no
 * signing request is awaiting the user. Only then may one frame use the
 * execution-request corridor, and it must structurally be an app-to-wallet
 * ciphertext frame for this exact session. Preload repeats every check, binds
 * the sequence and permissions, and authenticates the ciphertext before any
 * of its contents are reviewed.
 */
export const readIrohaConnectSessionRelayFrame = async (
  data: unknown,
  admission: { sid: string; approved: boolean; requestPending: boolean },
): Promise<Uint8Array> => {
  const corridorOpen = admission.approved && !admission.requestPending;
  const bytes = await readIrohaConnectRelayFrame(
    data,
    corridorOpen ? "execution_request" : "ordinary",
  );
  if (bytes.length > IROHA_CONNECT_MAX_FRAME_BYTES) {
    const frame = decodeConnectCiphertextFrame(bytes);
    if (
      frame.sid !== admission.sid ||
      frame.direction !== "app_to_wallet" ||
      frame.ciphertextDirection !== "app_to_wallet"
    ) {
      throw new Error(
        "An execution-size IrohaConnect frame must be app-to-wallet ciphertext for the approved session.",
      );
    }
  }
  return bytes;
};

// The reflected CRC-64/XZ table is split into 32-bit halves so the per-byte
// loop runs on plain numbers; BigInt arithmetic per byte takes seconds on a
// multi-megabyte execution-proof envelope.
const CRC64_XZ_TABLES = (() => {
  const low = new Uint32Array(256);
  const high = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = BigInt(index);
    for (let round = 0; round < 8; round += 1) {
      value = (value & 1n) === 1n ? (value >> 1n) ^ CRC64_XZ_POLY : value >> 1n;
    }
    low[index] = Number(value & 0xffff_ffffn);
    high[index] = Number(value >> 32n);
  }
  return { low, high };
})();

export const crc64Xz = (bytes: Uint8Array) => {
  const { low: tableLow, high: tableHigh } = CRC64_XZ_TABLES;
  let low = Number(CRC64_XZ_INIT & 0xffff_ffffn);
  let high = Number(CRC64_XZ_INIT >> 32n);
  for (let index = 0; index < bytes.length; index += 1) {
    const tableIndex = (low ^ bytes[index]!) & 0xff;
    low = (tableLow[tableIndex]! ^ ((low >>> 8) | (high << 24))) >>> 0;
    high = (tableHigh[tableIndex]! ^ (high >>> 8)) >>> 0;
  }
  return ((BigInt(high) << 32n) | BigInt(low)) ^ CRC64_XZ_INIT;
};

/** One uncompressed Norito v0.0 frame: 40-byte header, then the payload. */
const encodeNoritoFrame = (
  schema: Uint8Array,
  payload: Uint8Array,
  layoutFlags: number,
) => {
  const out = new Uint8Array(40 + payload.length);
  const view = new DataView(out.buffer);
  out.set(NORITO_MAGIC, 0);
  // Bytes 4-5 are the version and byte 22 the compression; all stay zero.
  out.set(schema, 6);
  view.setBigUint64(23, BigInt(payload.length), true);
  view.setBigUint64(31, crc64Xz(payload), true);
  out[39] = layoutFlags;
  out.set(payload, 40);
  return out;
};

const encodeDirection = (value: ConnectDirection) =>
  encodeU32(value === "wallet_to_app" ? 1 : 0);

const decodeDirectionPayload = (bytes: Uint8Array): ConnectDirection => {
  if (bytes.length !== 4) throw new Error("direction payload must be 4 bytes");
  const value = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint32(0, true);
  if (value === 0) return "app_to_wallet";
  if (value === 1) return "wallet_to_app";
  throw new Error(`unsupported Connect direction tag: ${value}`);
};

const encodeRole = (value: "app" | "wallet") =>
  encodeU32(value === "wallet" ? 1 : 0);

const decodeRolePayload = (bytes: Uint8Array): "app" | "wallet" => {
  if (bytes.length !== 4) throw new Error("role payload must be 4 bytes");
  const value = new DataView(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength,
  ).getUint32(0, true);
  if (value === 0) return "app";
  if (value === 1) return "wallet";
  throw new Error(`unsupported Connect role tag: ${value}`);
};

const algorithmLabel = (value: number) => {
  switch (value) {
    case 0:
      return "Ed25519";
    case 1:
      return "Secp256k1";
    case 4:
      return "MlDsa";
    default:
      return `Algorithm(${value})`;
  }
};

const encodeStringArray = (values: string[]) => encodeVec(values, encodeString);

const encodePermissionsPayload = (permissions: ConnectPermissions) =>
  encodeStruct([
    encodeStringArray(permissions.methods),
    encodeStringArray(permissions.events),
    encodeOption(permissions.resources, encodeStringArray),
  ]);

const encodeSignInProofPayload = (proof: ConnectSignInProof) =>
  encodeStruct([
    encodeString(proof.domain),
    encodeString(proof.uri),
    encodeString(proof.statement),
    encodeString(proof.issuedAt),
    encodeString(proof.nonce),
  ]);

const encodeAppMetaPayload = (
  appName: string,
  appUrl: string | null,
  iconHash: string | null,
) =>
  encodeStruct([
    encodeString(appName),
    encodeOption(appUrl, encodeString),
    encodeOption(iconHash, encodeString),
  ]);

const exactNetworkIdBytes = (networkId: string, label = "networkId") => {
  if (
    typeof networkId !== "string" ||
    !networkId ||
    networkId.trim() !== networkId
  ) {
    throw new Error(`${label} must be an exact canonical NetworkId literal`);
  }
  try {
    return NetworkId.parse(networkId).toBytes();
  } catch {
    throw new Error(`${label} must be an exact canonical NetworkId literal`);
  }
};

const encodeConstraintsPayload = (networkId: string) =>
  encodeStruct([exactNetworkIdBytes(networkId, "open.constraints.network_id")]);

/**
 * An app's ML-KEM-768 encapsulation key: exact length, not all zero, and every
 * coefficient reduced (the FIPS 203 modulus check `prepare` performs).
 */
const requireConnectAppPublicKey = (
  publicKeyHex: string,
  label: string,
): Uint8Array => {
  const publicKey = requireByteLength(
    hexToBytes(publicKeyHex),
    CONNECT_APP_PUBLIC_KEY_BYTES,
    label,
  );
  if (!publicKey.some(Boolean)) {
    throw new RangeError(`${label} must not be all zero`);
  }
  try {
    ml_kem768.prepare(publicKey).clean();
  } catch (cause) {
    throw new RangeError(`${label} is not a valid ML-KEM-768 key`, { cause });
  }
  return publicKey;
};

const requireConnectWalletCiphertext = (
  ciphertext: Uint8Array,
  label: string,
): Uint8Array => {
  requireByteLength(ciphertext, CONNECT_WALLET_CIPHERTEXT_BYTES, label);
  if (!ciphertext.some(Boolean)) {
    throw new RangeError(`${label} must not be all zero`);
  }
  return ciphertext;
};

const requireEd25519AccountPublicKey = (
  publicKey: Uint8Array,
  label: string,
): Uint8Array => {
  requireByteLength(publicKey, 32, label);
  if (!publicKey.some(Boolean)) {
    throw new RangeError(`${label} must not be all zero`);
  }
  return publicKey;
};

/** The `ConstVec<u8>` elements of a Norito `PublicKey`: wire tag, then key. */
const ed25519PublicKeyElements = (publicKeyHex: string, label: string) =>
  concatBytes(
    Uint8Array.of(ED25519_PUBLIC_KEY_TAG),
    requireEd25519AccountPublicKey(hexToBytes(publicKeyHex), label),
  );

/** `Approve.account_public_key` in the plaintext layout the relay decodes. */
const encodeRelayAccountPublicKey = (publicKeyHex: string) => {
  const elements = ed25519PublicKeyElements(
    publicKeyHex,
    "approve.account_public_key",
  );
  return concatBytes(encodeU64(elements.length), encodeByteElements(elements));
};

/**
 * `norito::encode_canonical(&PublicKey)`, the complete frame the approval
 * preimage signs: the default COMPACT_LEN layout, so every element carries a
 * one-byte varint length.
 */
const encodeCanonicalAccountPublicKeyFrame = (publicKeyHex: string) => {
  const elements = ed25519PublicKeyElements(
    publicKeyHex,
    "approval account key",
  );
  return encodeNoritoFrame(
    PUBLIC_KEY_SCHEMA,
    concatBytes(
      encodeU64(elements.length),
      ...Array.from(elements, (byte) => Uint8Array.of(1, byte)),
    ),
    NORITO_COMPACT_LEN_FLAG,
  );
};

export const assertConnectSessionCommitment = (input: {
  sid: string;
  networkId: string;
  appPublicKeyHex: string;
  nonceBase64Url: string;
}): void => {
  const sidBytes = requireByteLength(
    base64UrlToBytes(input.sid),
    32,
    "Connect sid",
  );
  if (bytesToBase64Url(sidBytes) !== input.sid) {
    throw new Error("Connect sid must be canonical 32-byte base64url");
  }
  const nonce = requireByteLength(
    base64UrlToBytes(input.nonceBase64Url),
    16,
    "Connect nonce",
  );
  if (bytesToBase64Url(nonce) !== input.nonceBase64Url) {
    throw new Error("Connect nonce must be canonical 16-byte base64url");
  }
  if (!nonce.some(Boolean)) {
    throw new Error("Connect nonce must not be all zero");
  }
  const appPublicKey = requireConnectAppPublicKey(
    input.appPublicKeyHex,
    "Connect app public key",
  );
  const expectedSid = blake2b(
    concatBytes(
      CONNECT_SID_PREFIX,
      exactNetworkIdBytes(input.networkId, "Connect networkId"),
      appPublicKey,
      nonce,
    ),
    { dkLen: 32 },
  );
  if (bytesToBase64Url(expectedSid) !== input.sid) {
    throw new Error(
      "Connect sid does not bind the exact NetworkId, app public key, and nonce",
    );
  }
};

const requireEd25519WalletSignature = (payload: {
  algorithmCode: number;
  signatureBase64: string;
}) => {
  const signatureBytes = base64ToBytes(payload.signatureBase64);
  if (payload.algorithmCode !== 0) {
    throw new Error("Connect wallet signatures must use Ed25519");
  }
  return requireByteLength(signatureBytes, 64, "wallet signature");
};

/**
 * `WalletSignatureV1` in the layout Torii and the `@iroha/iroha-js` app session
 * decode, in a plaintext Approve frame and inside the encrypted sign result
 * alike: `Algorithm` as a u32 discriminant and `Signature` as a u64 element
 * count followed by element-framed bytes.
 */
const encodeWalletSignaturePayload = (payload: {
  algorithmCode: number;
  signatureBase64: string;
}) => {
  const signatureBytes = requireEd25519WalletSignature(payload);
  return encodeStruct([
    encodeU32(payload.algorithmCode),
    concatBytes(
      encodeU64(signatureBytes.length),
      encodeByteElements(signatureBytes),
    ),
  ]);
};

const encodeControlPayload = (payload: ConnectControlPayload) => {
  switch (payload.type) {
    case "open": {
      const body = encodeStruct([
        requireConnectAppPublicKey(payload.appPublicKeyHex, "open.app_pk"),
        encodeOption(payload.appMeta, (appMeta) =>
          encodeAppMetaPayload(appMeta.name, appMeta.url, appMeta.iconHash),
        ),
        encodeConstraintsPayload(payload.constraints.networkId),
        encodeOption(payload.permissions, encodePermissionsPayload),
      ]);
      return concatBytes(encodeU32(0), encodeU64(body.length), body);
    }
    case "approve": {
      const body = encodeStruct([
        requireConnectWalletCiphertext(
          hexToBytes(payload.walletCiphertextHex),
          "approve.wallet_ct",
        ),
        encodeString(payload.accountId),
        encodeRelayAccountPublicKey(payload.accountPublicKeyHex),
        encodeOption(payload.permissions, encodePermissionsPayload),
        encodeOption(payload.proof, encodeSignInProofPayload),
        encodeWalletSignaturePayload(payload.signature),
      ]);
      return concatBytes(encodeU32(1), encodeU64(body.length), body);
    }
    case "reject": {
      const body = encodeStruct([
        encodeU16(payload.code),
        encodeString(payload.codeId),
        encodeString(payload.reason),
      ]);
      return concatBytes(encodeU32(2), encodeU64(body.length), body);
    }
    case "close": {
      const body = encodeStruct([
        encodeRole(payload.who),
        encodeU16(payload.code),
        encodeString(payload.reason),
        encodeBool(payload.retryable),
      ]);
      return concatBytes(encodeU32(3), encodeU64(body.length), body);
    }
    case "ping":
      return concatBytes(
        encodeU32(4),
        encodeU64(16),
        encodeField(encodeU64(payload.nonce)),
      );
    case "pong":
      return concatBytes(
        encodeU32(5),
        encodeU64(16),
        encodeField(encodeU64(payload.nonce)),
      );
    case "server_event": {
      if (payload.eventName !== "block_proofs") {
        throw new Error(
          `unsupported Connect server event: ${payload.eventName}`,
        );
      }
      const height = payload.payload.height;
      const entryHash = payload.payload.entryHash;
      const proofsJson = payload.payload.proofsJson;
      if (
        (typeof height !== "number" && typeof height !== "bigint") ||
        typeof entryHash !== "string" ||
        typeof proofsJson !== "string"
      ) {
        throw new Error(
          "Connect block_proofs server event payload is malformed",
        );
      }
      const eventBody = encodeStruct([
        encodeU64(height),
        encodeString(entryHash),
        encodeString(proofsJson),
      ]);
      const event = concatBytes(
        encodeU32(0),
        encodeU64(eventBody.length),
        eventBody,
      );
      const body = encodeStruct([event]);
      return concatBytes(encodeU32(6), encodeU64(body.length), body);
    }
    default:
      throw new Error(
        `encoding for Connect control "${(payload as ConnectControlPayload).type}" is not implemented`,
      );
  }
};

export const encodeControlConnectFrame = (input: {
  sid: string;
  direction: ConnectDirection;
  seq: number;
  control: ConnectControlPayload;
}) => {
  const controlPayload = encodeControlPayload(input.control);
  return encodeStruct([
    encodeFixedBytes(base64UrlToBytes(input.sid), 32, "frame.sid"),
    encodeDirection(input.direction),
    encodeU64(input.seq),
    concatBytes(encodeU32(0), encodeU64(controlPayload.length), controlPayload),
  ]);
};

export const encodeOpenConnectFrame = (
  preview: ConnectPreview,
  input: {
    networkId: string;
    appName: string;
    appUrl: string | null;
    permissions: ConnectPermissions;
  },
) =>
  encodeControlConnectFrame({
    sid: preview.sid,
    direction: "app_to_wallet",
    seq: 1,
    control: {
      type: "open",
      appPublicKeyHex: preview.publicKeyHex,
      constraints: {
        networkId: input.networkId,
      },
      appMeta: {
        name: input.appName,
        url: input.appUrl,
        iconHash: null,
      },
      permissions: input.permissions,
    },
  });

export const encodeApproveConnectFrame = (
  sid: string,
  seq: number,
  input: {
    walletCiphertextHex: string;
    accountId: string;
    accountPublicKeyHex: string;
    permissions?: ConnectPermissions | null;
    proof?: ConnectSignInProof | null;
    signature: {
      algorithmCode: number;
      signatureHex: string;
      signatureBase64: string;
      algorithmLabel?: string;
    };
  },
) =>
  encodeControlConnectFrame({
    sid,
    direction: "wallet_to_app",
    seq,
    control: {
      type: "approve",
      walletCiphertextHex: input.walletCiphertextHex,
      accountId: input.accountId,
      accountPublicKeyHex: input.accountPublicKeyHex,
      permissions: input.permissions ?? null,
      proof: input.proof ?? null,
      signature: {
        algorithmCode: input.signature.algorithmCode,
        algorithmLabel:
          input.signature.algorithmLabel ||
          algorithmLabel(input.signature.algorithmCode),
        signatureHex: input.signature.signatureHex,
        signatureBase64: input.signature.signatureBase64,
      },
    },
  });

export const encodePongConnectFrame = (
  sid: string,
  seq: number,
  nonce: number,
) =>
  encodeControlConnectFrame({
    sid,
    direction: "wallet_to_app",
    seq,
    control: {
      type: "pong",
      nonce,
    },
  });

export const encodeServerEventConnectFrame = (input: {
  sid: string;
  direction: ConnectDirection;
  seq: number;
  height: number | bigint;
  entryHash: string;
  proofsJson: string;
}) =>
  encodeControlConnectFrame({
    sid: input.sid,
    direction: input.direction,
    seq: input.seq,
    control: {
      type: "server_event",
      eventName: "block_proofs",
      payload: {
        height: input.height,
        entryHash: input.entryHash,
        proofsJson: input.proofsJson,
      },
    },
  });

const ensureExact = (cursor: Cursor, label: string) => {
  if (cursor.offset !== cursor.bytes.length) {
    throw new Error(`${label} has trailing bytes`);
  }
};

interface Cursor {
  bytes: Uint8Array;
  offset: number;
}

const createCursor = (bytes: Uint8Array): Cursor => ({ bytes, offset: 0 });

const readBytes = (cursor: Cursor, length: number, label: string) => {
  const end = cursor.offset + length;
  if (
    !Number.isSafeInteger(length) ||
    length < 0 ||
    end > cursor.bytes.length
  ) {
    throw new Error(`${label} is truncated`);
  }
  const slice = cursor.bytes.slice(cursor.offset, end);
  cursor.offset = end;
  return slice;
};

const readU16 = (cursor: Cursor, label: string) => {
  const view = readBytes(cursor, 2, label);
  return new DataView(view.buffer, view.byteOffset, view.byteLength).getUint16(
    0,
    true,
  );
};

const readU32 = (cursor: Cursor, label: string) => {
  const view = readBytes(cursor, 4, label);
  return new DataView(view.buffer, view.byteOffset, view.byteLength).getUint32(
    0,
    true,
  );
};

const readU64 = (cursor: Cursor, label: string) => {
  const view = readBytes(cursor, 8, label);
  const value = new DataView(
    view.buffer,
    view.byteOffset,
    view.byteLength,
  ).getBigUint64(0, true);
  const numeric = Number(value);
  if (!Number.isSafeInteger(numeric)) {
    throw new Error(`${label} exceeds JS safe integer range`);
  }
  return numeric;
};

const readField = (cursor: Cursor, label: string) => {
  const length = readU64(cursor, `${label} length`);
  return readBytes(cursor, length, label);
};

const readByteElements = (
  cursor: Cursor,
  length: number,
  label: string,
): Uint8Array => {
  const out = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) {
    const element = readField(cursor, `${label}[${index}]`);
    if (element.length !== 1) {
      throw new RangeError(`${label} must use one-byte Norito elements`);
    }
    out[index] = element[0]!;
  }
  return out;
};

/** Strict inverse of {@link encodeFixedBytes}. */
const decodeFixedBytes = (
  payload: Uint8Array,
  length: number,
  label: string,
): Uint8Array => {
  const cursor = createCursor(payload);
  const out = readByteElements(cursor, length, label);
  ensureExact(cursor, label);
  return out;
};

const decodeStringPayload = (bytes: Uint8Array, label: string) => {
  const cursor = createCursor(bytes);
  const length = readU64(cursor, `${label} string length`);
  const stringBytes = readBytes(cursor, length, label);
  let value: string;
  try {
    value = decoder.decode(stringBytes);
  } catch {
    throw new Error(`${label} is not valid UTF-8`);
  }
  ensureExact(cursor, label);
  return value;
};

const decodeBoolPayload = (bytes: Uint8Array, label: string) => {
  if (bytes.length !== 1)
    throw new Error(`${label} bool payload must be 1 byte`);
  return bytes[0] !== 0;
};

const decodeVecPayload = <T>(
  bytes: Uint8Array,
  label: string,
  decodeItem: (value: Uint8Array, label: string) => T,
) => {
  const cursor = createCursor(bytes);
  const count = readU64(cursor, `${label} count`);
  const out: T[] = [];
  for (let index = 0; index < count; index += 1) {
    const field = readField(cursor, `${label}[${index}]`);
    out.push(decodeItem(field, `${label}[${index}]`));
  }
  ensureExact(cursor, label);
  return out;
};

const decodeByteVecPayload = (bytes: Uint8Array, label: string) => {
  const cursor = createCursor(bytes);
  const count = readU64(cursor, `${label} count`);
  const payload = readBytes(cursor, count, label);
  ensureExact(cursor, label);
  // `readBytes` already returns an owned copy.
  return payload;
};

const decodeOptionPayload = <T>(
  bytes: Uint8Array,
  label: string,
  decodeItem: (value: Uint8Array, label: string) => T,
) => {
  if (bytes.length === 0)
    throw new Error(`${label} option payload must not be empty`);
  if (bytes[0] === 0) {
    if (bytes.length !== 1)
      throw new Error(`${label} none option payload must be 1 byte`);
    return null;
  }
  if (bytes[0] !== 1)
    throw new Error(`${label} has unsupported option tag ${bytes[0]}`);
  const payload = bytes.slice(1);
  const cursor = createCursor(payload);
  const length = readU64(cursor, `${label} some length`);
  const itemBytes = readBytes(cursor, length, `${label} some payload`);
  ensureExact(cursor, `${label} some`);
  return decodeItem(itemBytes, label);
};

const decodePermissionsPayload = (
  bytes: Uint8Array,
  label: string,
): ConnectPermissions => {
  const cursor = createCursor(bytes);
  const methods = decodeVecPayload(
    readField(cursor, `${label}.methods`),
    `${label}.methods`,
    decodeStringPayload,
  );
  const events = decodeVecPayload(
    readField(cursor, `${label}.events`),
    `${label}.events`,
    decodeStringPayload,
  );
  const resources = decodeOptionPayload(
    readField(cursor, `${label}.resources`),
    `${label}.resources`,
    (payload, nestedLabel) =>
      decodeVecPayload(payload, nestedLabel, decodeStringPayload),
  );
  ensureExact(cursor, label);
  return {
    methods,
    events,
    resources,
  };
};

const decodeSignInProofPayload = (
  bytes: Uint8Array,
  label: string,
): ConnectSignInProof => {
  const cursor = createCursor(bytes);
  const domain = decodeStringPayload(
    readField(cursor, `${label}.domain`),
    `${label}.domain`,
  );
  const uri = decodeStringPayload(
    readField(cursor, `${label}.uri`),
    `${label}.uri`,
  );
  const statement = decodeStringPayload(
    readField(cursor, `${label}.statement`),
    `${label}.statement`,
  );
  const issuedAt = decodeStringPayload(
    readField(cursor, `${label}.issuedAt`),
    `${label}.issuedAt`,
  );
  const nonce = decodeStringPayload(
    readField(cursor, `${label}.nonce`),
    `${label}.nonce`,
  );
  ensureExact(cursor, label);
  return {
    domain,
    uri,
    statement,
    issuedAt,
    nonce,
  };
};

/** Strict inverse of {@link encodeRelayAccountPublicKey}. */
const decodeRelayAccountPublicKey = (bytes: Uint8Array, label: string) => {
  const cursor = createCursor(bytes);
  const count = readU64(cursor, `${label}.length`);
  if (count !== 33) {
    throw new RangeError(`${label} must be an Ed25519 public key`);
  }
  const elements = readByteElements(cursor, count, label);
  ensureExact(cursor, label);
  if (elements[0] !== ED25519_PUBLIC_KEY_TAG) {
    throw new Error(`${label} must be an Ed25519 public key`);
  }
  return requireEd25519AccountPublicKey(elements.slice(1), label);
};

/** Strict inverse of {@link encodeWalletSignaturePayload}. */
const decodeWalletSignaturePayload = (bytes: Uint8Array, label: string) => {
  const cursor = createCursor(bytes);
  const algorithmField = readField(cursor, `${label}.algorithm`);
  if (algorithmField.length !== 4) {
    throw new Error(`${label}.algorithm must be a u32 discriminant`);
  }
  const algorithmCode = readU32(
    createCursor(algorithmField),
    `${label}.algorithm`,
  );
  const signatureCursor = createCursor(readField(cursor, `${label}.signature`));
  const count = readU64(signatureCursor, `${label}.signature.length`);
  if (algorithmCode !== 0) {
    throw new Error(`${label}.algorithm must be Ed25519`);
  }
  if (count !== 64) {
    throw new RangeError(`${label}.signature must be 64 bytes`);
  }
  const signatureBytes = readByteElements(
    signatureCursor,
    count,
    `${label}.signature`,
  );
  ensureExact(signatureCursor, `${label}.signature`);
  ensureExact(cursor, label);
  return {
    algorithmCode,
    algorithmLabel: algorithmLabel(algorithmCode),
    signatureHex: bytesToHex(signatureBytes),
    signatureBase64: bytesToBase64(signatureBytes),
  };
};

const decodeOpenControlBody = (bytes: Uint8Array): ConnectControlPayload => {
  const cursor = createCursor(bytes);
  const appPublicKeyHex = bytesToHex(readField(cursor, "open.app_pk"));
  requireConnectAppPublicKey(appPublicKeyHex, "open.app_pk");
  const appMeta = decodeOptionPayload(
    readField(cursor, "open.app_meta"),
    "open.app_meta",
    (payload, label) => {
      const inner = createCursor(payload);
      const name = decodeStringPayload(
        readField(inner, `${label}.name`),
        `${label}.name`,
      );
      const url = decodeOptionPayload(
        readField(inner, `${label}.url`),
        `${label}.url`,
        decodeStringPayload,
      );
      const iconHash = decodeOptionPayload(
        readField(inner, `${label}.icon_hash`),
        `${label}.icon_hash`,
        decodeStringPayload,
      );
      ensureExact(inner, label);
      return {
        name,
        url,
        iconHash,
      };
    },
  );
  const constraintsPayload = readField(cursor, "open.constraints");
  const constraintsCursor = createCursor(constraintsPayload);
  const networkIdBytes = requireByteLength(
    readField(constraintsCursor, "open.constraints.network_id"),
    NETWORK_ID_BYTE_LENGTH,
    "open.constraints.network_id",
  );
  let networkId: string;
  try {
    networkId = NetworkId.fromBytes(networkIdBytes).toString();
  } catch {
    throw new Error("open.constraints.network_id is not a canonical NetworkId");
  }
  ensureExact(constraintsCursor, "open.constraints");
  const permissions = decodeOptionPayload(
    readField(cursor, "open.permissions"),
    "open.permissions",
    decodePermissionsPayload,
  );
  ensureExact(cursor, "open");
  return {
    type: "open",
    appPublicKeyHex,
    constraints: { networkId },
    appMeta,
    permissions,
  };
};

const decodeApproveControlBody = (bytes: Uint8Array): ConnectControlPayload => {
  const cursor = createCursor(bytes);
  const walletCiphertext = requireConnectWalletCiphertext(
    readField(cursor, "approve.wallet_ct"),
    "approve.wallet_ct",
  );
  const accountId = decodeStringPayload(
    readField(cursor, "approve.account_id"),
    "approve.account_id",
  );
  const accountPublicKey = decodeRelayAccountPublicKey(
    readField(cursor, "approve.account_public_key"),
    "approve.account_public_key",
  );
  const permissions = decodeOptionPayload(
    readField(cursor, "approve.permissions"),
    "approve.permissions",
    decodePermissionsPayload,
  );
  const proof = decodeOptionPayload(
    readField(cursor, "approve.proof"),
    "approve.proof",
    decodeSignInProofPayload,
  );
  const signature = decodeWalletSignaturePayload(
    readField(cursor, "approve.sig_wallet"),
    "approve.sig_wallet",
  );
  ensureExact(cursor, "approve");
  return {
    type: "approve",
    walletCiphertextHex: bytesToHex(walletCiphertext),
    accountId,
    accountPublicKeyHex: bytesToHex(accountPublicKey),
    permissions,
    proof,
    signature,
  };
};

const decodeRejectControlBody = (bytes: Uint8Array): ConnectControlPayload => {
  const cursor = createCursor(bytes);
  const code = readU16(
    createCursor(readField(cursor, "reject.code")),
    "reject.code",
  );
  const codeId = decodeStringPayload(
    readField(cursor, "reject.code_id"),
    "reject.code_id",
  );
  const reason = decodeStringPayload(
    readField(cursor, "reject.reason"),
    "reject.reason",
  );
  ensureExact(cursor, "reject");
  return {
    type: "reject",
    code,
    codeId,
    reason,
  };
};

const decodeCloseControlBody = (bytes: Uint8Array): ConnectControlPayload => {
  const cursor = createCursor(bytes);
  const who = decodeRolePayload(readField(cursor, "close.who"));
  const code = readU16(
    createCursor(readField(cursor, "close.code")),
    "close.code",
  );
  const reason = decodeStringPayload(
    readField(cursor, "close.reason"),
    "close.reason",
  );
  const retryable = decodeBoolPayload(
    readField(cursor, "close.retryable"),
    "close.retryable",
  );
  ensureExact(cursor, "close");
  return {
    type: "close",
    who,
    code,
    reason,
    retryable,
  };
};

const decodePingLikeControlBody = (
  bytes: Uint8Array,
  type: "ping" | "pong",
): ConnectControlPayload => {
  const cursor = createCursor(bytes);
  const nonce = readU64(
    createCursor(readField(cursor, `${type}.nonce`)),
    `${type}.nonce`,
  );
  ensureExact(cursor, type);
  return {
    type,
    nonce,
  };
};

const decodeServerEventControlBody = (
  bytes: Uint8Array,
): ConnectControlPayload => {
  const cursor = createCursor(bytes);
  const eventField = readField(cursor, "server_event.event");
  const eventCursor = createCursor(eventField);
  const eventTag = readU32(eventCursor, "server_event.tag");
  const eventBodyLength = readU64(eventCursor, "server_event.body_length");
  const eventBody = readBytes(
    eventCursor,
    eventBodyLength,
    "server_event.body",
  );
  ensureExact(eventCursor, "server_event.payload");
  if (eventTag !== 0) {
    return {
      type: "server_event",
      eventName: `server_event_${eventTag}`,
      payload: {
        rawHex: bytesToHex(eventBody),
      },
    };
  }
  const bodyCursor = createCursor(eventBody);
  const height = readU64(
    createCursor(readField(bodyCursor, "server_event.height")),
    "server_event.height",
  );
  const entryHash = decodeStringPayload(
    readField(bodyCursor, "server_event.entry_hash"),
    "server_event.entry_hash",
  );
  const proofsJson = decodeStringPayload(
    readField(bodyCursor, "server_event.proofs_json"),
    "server_event.proofs_json",
  );
  ensureExact(bodyCursor, "server_event.block_proofs");
  return {
    type: "server_event",
    eventName: "block_proofs",
    payload: {
      height,
      entryHash,
      proofsJson,
    },
  };
};

const decodeControlPayload = (bytes: Uint8Array) => {
  const cursor = createCursor(bytes);
  const tag = readU32(cursor, "control.tag");
  const bodyLength = readU64(cursor, "control.body_length");
  const body = readBytes(cursor, bodyLength, "control.body");
  ensureExact(cursor, "control");
  switch (tag) {
    case 0:
      return decodeOpenControlBody(body);
    case 1:
      return decodeApproveControlBody(body);
    case 2:
      return decodeRejectControlBody(body);
    case 3:
      return decodeCloseControlBody(body);
    case 4:
      return decodePingLikeControlBody(body, "ping");
    case 5:
      return decodePingLikeControlBody(body, "pong");
    case 6:
      return decodeServerEventControlBody(body);
    default:
      throw new Error(`unsupported Connect control tag: ${tag}`);
  }
};

const encodeEncryptedControlPayload = (
  payload: Extract<
    ConnectEnvelopePayload,
    { type: "control_close" | "control_reject" }
  >,
) => {
  if (payload.type === "control_close") {
    return concatBytes(
      encodeU32(0),
      encodeField(encodeRole(payload.who)),
      encodeField(encodeU16(payload.code)),
      encodeField(encodeString(payload.reason)),
      encodeField(encodeBool(payload.retryable)),
    );
  }
  return concatBytes(
    encodeU32(1),
    encodeField(encodeU16(payload.code)),
    encodeField(encodeString(payload.codeId)),
    encodeField(encodeString(payload.reason)),
  );
};

const encodeEnvelopePayload = (payload: ConnectEnvelopePayload) => {
  switch (payload.type) {
    case "control_close":
    case "control_reject": {
      const controlPayload = encodeEncryptedControlPayload(payload);
      return concatBytes(encodeU32(0), encodeField(controlPayload));
    }
    case "sign_request_raw":
      return concatBytes(
        encodeU32(1),
        encodeField(encodeString(payload.domainTag)),
        encodeField(encodeByteVec(base64ToBytes(payload.bytesBase64))),
      );
    case "sign_request_tx":
      return concatBytes(
        encodeU32(2),
        encodeField(encodeByteVec(base64ToBytes(payload.txBytesBase64))),
      );
    case "sign_result_ok": {
      const signaturePayload = encodeWalletSignaturePayload(payload.signature);
      return concatBytes(encodeU32(3), encodeField(signaturePayload));
    }
    case "sign_result_err":
      return concatBytes(
        encodeU32(4),
        encodeField(encodeString(payload.code)),
        encodeField(encodeString(payload.message)),
      );
    case "display_request":
      return concatBytes(
        encodeU32(5),
        encodeField(encodeString(payload.title)),
        encodeField(encodeString(payload.body)),
      );
    default:
      throw new Error(
        `unsupported encrypted Connect payload: ${(payload as { type: string }).type}`,
      );
  }
};

const decodeEncryptedControlPayload = (
  bytes: Uint8Array,
): Extract<
  ConnectEnvelopePayload,
  { type: "control_close" | "control_reject" }
> => {
  const cursor = createCursor(bytes);
  const tag = readU32(cursor, "encrypted_control.tag");
  switch (tag) {
    case 0: {
      const who = decodeRolePayload(
        readField(cursor, "encrypted_control.close.who"),
      );
      const code = readU16(
        createCursor(readField(cursor, "encrypted_control.close.code")),
        "encrypted_control.close.code",
      );
      const reason = decodeStringPayload(
        readField(cursor, "encrypted_control.close.reason"),
        "encrypted_control.close.reason",
      );
      const retryable = decodeBoolPayload(
        readField(cursor, "encrypted_control.close.retryable"),
        "encrypted_control.close.retryable",
      );
      ensureExact(cursor, "encrypted_control.close");
      return {
        type: "control_close",
        who,
        code,
        reason,
        retryable,
      };
    }
    case 1: {
      const code = readU16(
        createCursor(readField(cursor, "encrypted_control.reject.code")),
        "encrypted_control.reject.code",
      );
      const codeId = decodeStringPayload(
        readField(cursor, "encrypted_control.reject.code_id"),
        "encrypted_control.reject.code_id",
      );
      const reason = decodeStringPayload(
        readField(cursor, "encrypted_control.reject.reason"),
        "encrypted_control.reject.reason",
      );
      ensureExact(cursor, "encrypted_control.reject");
      return {
        type: "control_reject",
        code,
        codeId,
        reason,
      };
    }
    default:
      throw new Error(`unsupported encrypted control tag: ${tag}`);
  }
};

export const decodeConnectEnvelope = (
  bytes: Uint8Array,
): ConnectEnvelopeSummary => {
  if (bytes.length < 40) {
    throw new Error("encrypted envelope is truncated");
  }
  if (!NORITO_MAGIC.every((value, index) => value === bytes[index])) {
    throw new Error("encrypted envelope has invalid Norito magic");
  }
  if (bytes[4] !== 0 || bytes[5] !== 0) {
    throw new Error("encrypted envelope uses an unsupported Norito version");
  }
  if (!ENVELOPE_V1_SCHEMA.every((value, index) => value === bytes[index + 6])) {
    throw new Error("encrypted envelope Norito schema mismatch");
  }
  if (bytes[22] !== 0 || bytes[39] !== 0) {
    throw new Error("encrypted envelope uses unsupported Norito layout flags");
  }
  const payloadLength = new DataView(
    bytes.buffer,
    bytes.byteOffset + 23,
    8,
  ).getBigUint64(0, true);
  const payload = bytes.subarray(40);
  if (payload.length !== Number(payloadLength)) {
    throw new Error("encrypted envelope payload length mismatch");
  }
  const checksum = new DataView(
    bytes.buffer,
    bytes.byteOffset + 31,
    8,
  ).getBigUint64(0, true);
  if (crc64Xz(payload) !== checksum) {
    throw new Error("encrypted envelope checksum mismatch");
  }

  const cursor = createCursor(payload);
  const seq = readU64(
    createCursor(readField(cursor, "envelope.seq")),
    "envelope.seq",
  );
  const payloadField = readField(cursor, "envelope.payload");
  ensureExact(cursor, "envelope");

  const payloadCursor = createCursor(payloadField);
  const tag = readU32(payloadCursor, "envelope.payload.tag");
  let decodedPayload: ConnectEnvelopePayload;
  switch (tag) {
    case 0:
      decodedPayload = decodeEncryptedControlPayload(
        readField(payloadCursor, "envelope.payload.control"),
      );
      break;
    case 1: {
      const domainTag = decodeStringPayload(
        readField(
          payloadCursor,
          "envelope.payload.sign_request_raw.domain_tag",
        ),
        "envelope.payload.sign_request_raw.domain_tag",
      );
      const requestBytes = decodeByteVecPayload(
        readField(payloadCursor, "envelope.payload.sign_request_raw.bytes"),
        "envelope.payload.sign_request_raw.bytes",
      );
      decodedPayload = {
        type: "sign_request_raw",
        domainTag,
        bytesHex: bytesToHex(requestBytes),
        bytesBase64: bytesToBase64(requestBytes),
        bytesLength: requestBytes.length,
      };
      break;
    }
    case 2: {
      const txBytes = decodeByteVecPayload(
        readField(payloadCursor, "envelope.payload.sign_request_tx.tx_bytes"),
        "envelope.payload.sign_request_tx.tx_bytes",
      );
      decodedPayload = {
        type: "sign_request_tx",
        txBytesHex: bytesToHex(txBytes),
        txBytesBase64: bytesToBase64(txBytes),
        txBytesLength: txBytes.length,
      };
      break;
    }
    case 3:
      decodedPayload = {
        type: "sign_result_ok",
        signature: decodeWalletSignaturePayload(
          readField(payloadCursor, "envelope.payload.sign_result_ok.signature"),
          "envelope.payload.sign_result_ok.signature",
        ),
      };
      break;
    case 4: {
      const code = decodeStringPayload(
        readField(payloadCursor, "envelope.payload.sign_result_err.code"),
        "envelope.payload.sign_result_err.code",
      );
      const message = decodeStringPayload(
        readField(payloadCursor, "envelope.payload.sign_result_err.message"),
        "envelope.payload.sign_result_err.message",
      );
      decodedPayload = {
        type: "sign_result_err",
        code,
        message,
      };
      break;
    }
    case 5: {
      const title = decodeStringPayload(
        readField(payloadCursor, "envelope.payload.display_request.title"),
        "envelope.payload.display_request.title",
      );
      const body = decodeStringPayload(
        readField(payloadCursor, "envelope.payload.display_request.body"),
        "envelope.payload.display_request.body",
      );
      decodedPayload = {
        type: "display_request",
        title,
        body,
      };
      break;
    }
    default:
      throw new Error(`unsupported encrypted Connect payload tag: ${tag}`);
  }
  ensureExact(payloadCursor, "envelope.payload");

  return {
    seq,
    payload: decodedPayload,
  };
};

export const encodeConnectEnvelope = (
  seq: number,
  payload: ConnectEnvelopePayload,
) => {
  const barePayload = encodeStruct([
    encodeU64(seq),
    encodeEnvelopePayload(payload),
  ]);
  return encodeNoritoFrame(ENVELOPE_V1_SCHEMA, barePayload, 0);
};

const aadForCiphertextFrame = (
  sid: string,
  direction: ConnectDirection,
  seq: number,
) =>
  concatBytes(
    CONNECT_AAD_PREFIX,
    base64UrlToBytes(sid),
    Uint8Array.of(direction === "wallet_to_app" ? 1 : 0),
    encodeU64(seq),
    Uint8Array.of(1),
  );

const nonceFromSeq = (seq: number) => {
  const nonce = new Uint8Array(12);
  nonce.set(encodeU64(seq), 4);
  return nonce;
};

export const encryptConnectEnvelope = (
  key: Uint8Array,
  sid: string,
  direction: ConnectDirection,
  seq: number,
  payload: ConnectEnvelopePayload,
) => {
  const envelope = encodeConnectEnvelope(seq, payload);
  const cipher = chacha20poly1305(
    key,
    nonceFromSeq(seq),
    aadForCiphertextFrame(sid, direction, seq),
  );
  return cipher.encrypt(envelope);
};

export const decryptConnectEnvelope = (
  key: Uint8Array,
  sid: string,
  direction: ConnectDirection,
  seq: number,
  aead: Uint8Array,
) => {
  const cipher = chacha20poly1305(
    key,
    nonceFromSeq(seq),
    aadForCiphertextFrame(sid, direction, seq),
  );
  const plaintext = cipher.decrypt(aead);
  const envelope = decodeConnectEnvelope(plaintext);
  if (envelope.seq !== seq) {
    throw new Error(
      `encrypted envelope sequence mismatch: frame=${seq} envelope=${envelope.seq}`,
    );
  }
  return envelope;
};

export const encodeCiphertextConnectFrame = (input: {
  sid: string;
  direction: ConnectDirection;
  seq: number;
  aead: Uint8Array;
}) => {
  const ciphertextBody = encodeStruct([
    encodeDirection(input.direction),
    encodeByteVec(input.aead),
  ]);
  return encodeStruct([
    encodeFixedBytes(base64UrlToBytes(input.sid), 32, "frame.sid"),
    encodeDirection(input.direction),
    encodeU64(input.seq),
    concatBytes(encodeU32(1), encodeU64(ciphertextBody.length), ciphertextBody),
  ]);
};

const parseConnectFrame = (bytes: Uint8Array) => {
  const cursor = createCursor(bytes);
  const sidBytes = decodeFixedBytes(
    readField(cursor, "frame.sid"),
    32,
    "frame.sid",
  );
  const direction = decodeDirectionPayload(readField(cursor, "frame.dir"));
  const seq = readU64(
    createCursor(readField(cursor, "frame.seq")),
    "frame.seq",
  );
  const kindField = readField(cursor, "frame.kind");
  ensureExact(cursor, "frame");

  const kindCursor = createCursor(kindField);
  const kindTag = readU32(kindCursor, "frame.kind.tag");
  const kindBodyLength = readU64(kindCursor, "frame.kind.length");
  const kindBody = readBytes(kindCursor, kindBodyLength, "frame.kind.body");
  ensureExact(kindCursor, "frame.kind");
  return { sidBytes, direction, seq, kindTag, kindBody };
};

export interface ConnectCiphertextFrame {
  sid: string;
  direction: ConnectDirection;
  seq: number;
  ciphertextDirection: ConnectDirection;
  /** Exact AEAD bytes (ciphertext plus Poly1305 tag), never hex-expanded. */
  aead: Uint8Array;
}

const decodeCiphertextKindBody = (kindBody: Uint8Array) => {
  const cipherCursor = createCursor(kindBody);
  const ciphertextDirection = decodeDirectionPayload(
    readField(cipherCursor, "ciphertext.dir"),
  );
  const aead = decodeByteVecPayload(
    readField(cipherCursor, "ciphertext.aead"),
    "ciphertext.aead",
  );
  ensureExact(cipherCursor, "ciphertext");
  return { ciphertextDirection, aead };
};

/** Strictly decode one ciphertext frame, keeping the AEAD as bytes. */
export const decodeConnectCiphertextFrame = (
  bytes: Uint8Array,
): ConnectCiphertextFrame => {
  const parsed = parseConnectFrame(bytes);
  if (parsed.kindTag !== 1) {
    throw new Error("IrohaConnect frame is not a ciphertext frame.");
  }
  const { ciphertextDirection, aead } = decodeCiphertextKindBody(
    parsed.kindBody,
  );
  return {
    sid: bytesToBase64Url(parsed.sidBytes),
    direction: parsed.direction,
    seq: parsed.seq,
    ciphertextDirection,
    aead,
  };
};

/** The routing fields a relay reader needs before handing a frame to preload. */
export type ConnectFrameRoutingSummary = Pick<
  ConnectFrameSummary,
  "sid" | "direction" | "seq" | "kind" | "control"
>;

/** Routing summary of a ciphertext frame without hex-expanding its AEAD. */
export const decodeConnectCiphertextFrameSummary = (
  bytes: Uint8Array,
): ConnectFrameRoutingSummary => {
  const frame = decodeConnectCiphertextFrame(bytes);
  frame.aead.fill(0);
  return {
    sid: frame.sid,
    direction: frame.direction,
    seq: frame.seq,
    kind: "ciphertext",
    control: null,
  };
};

export const decodeConnectFrame = (bytes: Uint8Array): ConnectFrameSummary => {
  const { sidBytes, direction, seq, kindTag, kindBody } =
    parseConnectFrame(bytes);

  if (kindTag === 0) {
    return {
      sid: bytesToBase64Url(sidBytes),
      sidHex: bytesToHex(sidBytes),
      direction,
      seq,
      kind: "control",
      control: decodeControlPayload(kindBody),
      ciphertext: null,
    };
  }

  if (kindTag !== 1) {
    throw new Error(`unsupported Connect frame kind tag: ${kindTag}`);
  }

  const { ciphertextDirection, aead } = decodeCiphertextKindBody(kindBody);
  return {
    sid: bytesToBase64Url(sidBytes),
    sidHex: bytesToHex(sidBytes),
    direction,
    seq,
    kind: "ciphertext",
    control: null,
    ciphertext: {
      direction: ciphertextDirection,
      aeadHex: bytesToHex(aead),
      aeadLength: aead.length,
    },
  };
};

export const hashConnectPermissions = (permissions: ConnectPermissions) =>
  blake2b(encodePermissionsPayload(permissions), { dkLen: 32 });

export const hashConnectSignInProof = (proof: ConnectSignInProof) =>
  blake2b(encodeSignInProofPayload(proof), { dkLen: 32 });

export const buildApprovePreimage = (input: {
  sid: string;
  networkId: string;
  appPublicKeyHex: string;
  walletCiphertextHex: string;
  accountId: string;
  accountPublicKeyHex: string;
  relayToken: string;
  permissions?: ConnectPermissions | null;
  proof?: ConnectSignInProof | null;
}) => {
  if (input.permissions || input.proof) {
    throw new Error(
      "IrohaConnect v1 approval does not support permissions or sign-in proof payloads",
    );
  }
  const taggedField = (tag: string, value: Uint8Array) => {
    const tagBytes = encoder.encode(tag);
    return concatBytes(
      encodeU16(tagBytes.length),
      tagBytes,
      encodeU64(value.length),
      value,
    );
  };
  const sidBytes = requireByteLength(
    base64UrlToBytes(input.sid),
    32,
    "approval sid",
  );
  const relayToken = input.relayToken.trim();
  if (!relayToken) {
    throw new Error("IrohaConnect approval requires the relay token");
  }
  const networkIdBytes = exactNetworkIdBytes(
    input.networkId,
    "approval networkId",
  );
  const constraints = encodeConstraintsPayload(input.networkId);
  const fields = [
    taggedField("domain", APPROVE_DOMAIN),
    taggedField("kem", KEM_LABEL),
    taggedField("network_id", networkIdBytes),
    taggedField("constraints", blake2b(constraints, { dkLen: 32 })),
    taggedField("sid", sidBytes),
    taggedField(
      "app_pk",
      requireConnectAppPublicKey(input.appPublicKeyHex, "approval app key"),
    ),
    taggedField(
      "wallet_ct",
      requireConnectWalletCiphertext(
        hexToBytes(input.walletCiphertextHex),
        "approval wallet ciphertext",
      ),
    ),
    taggedField("account_id", encoder.encode(input.accountId)),
    taggedField(
      "account_public_key",
      encodeCanonicalAccountPublicKeyFrame(input.accountPublicKeyHex),
    ),
  ];
  fields.push(
    taggedField(
      "relay_auth",
      sha256(
        concatBytes(RELAY_AUTH_DOMAIN, sidBytes, encoder.encode(relayToken)),
      ),
    ),
  );
  return concatBytes(...fields);
};

const deriveDirectionKeys = (sharedSecret: Uint8Array, sid: string) => {
  const salt = blake2b(concatBytes(SALT_PREFIX, base64UrlToBytes(sid)), {
    dkLen: 32,
  });
  try {
    return {
      appKey: hkdf(sha256, sharedSecret, salt, APP_INFO, 32),
      walletKey: hkdf(sha256, sharedSecret, salt, WALLET_INFO, 32),
    };
  } finally {
    salt.fill(0);
  }
};

/** App side: decapsulate the wallet's Approve ciphertext. */
export const deriveConnectDirectionKeys = (
  preview: Pick<ConnectPreview, "sid" | "privateKeyHex">,
  walletCiphertextHex: string,
) => {
  const privateKey = hexToBytes(preview.privateKeyHex);
  let sharedSecret: Uint8Array | null = null;
  try {
    sharedSecret = ml_kem768.decapsulate(
      requireConnectWalletCiphertext(
        hexToBytes(walletCiphertextHex),
        "Connect wallet ciphertext",
      ),
      privateKey,
    );
    return deriveDirectionKeys(sharedSecret, preview.sid);
  } finally {
    privateKey.fill(0);
    sharedSecret?.fill(0);
  }
};

/**
 * Wallet side: encapsulate a fresh secret to the app's Open key. The wallet
 * keeps only the two direction keys; the shared secret is wiped and the
 * ciphertext is public.
 */
export const establishConnectWalletSession = (input: {
  sid: string;
  appPublicKeyHex: string;
}) => {
  const { cipherText, sharedSecret } = ml_kem768.encapsulate(
    requireConnectAppPublicKey(input.appPublicKeyHex, "Connect app public key"),
  );
  try {
    return {
      walletCiphertextHex: bytesToHex(cipherText),
      ...deriveDirectionKeys(sharedSecret, input.sid),
    };
  } finally {
    sharedSecret.fill(0);
  }
};
