import { describe, expect, it } from "vitest";

import {
  assertConnectSessionCommitment,
  buildApprovePreimage,
  bytesToHex,
  decodeConnectFrame,
  deriveConnectDirectionKeys,
  encodeApproveConnectFrame,
  encodeCiphertextConnectFrame,
  encodeControlConnectFrame,
} from "@/utils/soraswapConnectWire";
import {
  generateConnectAppKeyPair,
  readIrohaConnectRelayFrameVectors,
  readIrohaConnectSessionVectors,
} from "./helpers/irohaConnectSession";

/*
 * Iroha's Connect v1 vectors. Torii decodes and re-encodes every frame it
 * relays, so the relay frames are its canonical layout: `[u8; 32]` is
 * element-framed (each byte a u64-length-prefixed element), while the ML-KEM
 * key and ciphertext and the Open constraints' NetworkId are raw payloads.
 */
const RELAY = readIrohaConnectRelayFrameVectors();
const SESSION = readIrohaConnectSessionVectors();

const toHex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");
const fromHex = (hex: string) => Uint8Array.from(Buffer.from(hex, "hex"));
const sidBase64Url = (hex: string) =>
  Buffer.from(hex, "hex").toString("base64url");
const u64 = (value: number) => {
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64LE(BigInt(value));
  return bytes.toString("hex");
};
/** One Norito field: u64 byte length, then the bytes. */
const field = (hex: string) => u64(hex.length / 2) + hex;

/** `u64 len` + element-framed byte array, as the relay requires. */
const elementFramed = (hex: string) =>
  Array.from(Buffer.from(hex, "hex"), (byte) => {
    const element = Buffer.from([1, 0, 0, 0, 0, 0, 0, 0, byte]);
    return element.toString("hex");
  }).join("");

const ED25519_KEY_HEX =
  "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
const signature = {
  algorithmCode: 0,
  signatureHex: "33".repeat(64),
  signatureBase64: Buffer.from("33".repeat(64), "hex").toString("base64"),
};

describe("IrohaConnect v1 session vectors", () => {
  it("accepts Iroha's SID commitment and refuses any changed input", () => {
    const committed = {
      sid: SESSION.sid_base64url,
      networkId: SESSION.network_id,
      appPublicKeyHex: SESSION.app_pk_hex,
      nonceBase64Url: SESSION.nonce_base64url,
    };
    expect(() => assertConnectSessionCommitment(committed)).not.toThrow();
    for (const changed of [
      { appPublicKeyHex: generateConnectAppKeyPair().publicKeyHex },
      { nonceBase64Url: Buffer.alloc(16, 3).toString("base64url") },
      { nonceBase64Url: Buffer.alloc(16).toString("base64url") },
      // The X25519-era key size no longer opens a session.
      { appPublicKeyHex: "11".repeat(32) },
    ]) {
      expect(() =>
        assertConnectSessionCommitment({ ...committed, ...changed }),
      ).toThrow();
    }
  });

  it("derives Iroha's direction keys from the ML-KEM-768 ciphertext", () => {
    const keys = deriveConnectDirectionKeys(
      { sid: SESSION.sid_base64url, privateKeyHex: SESSION.app_sk_hex },
      SESSION.approval.wallet_ct_hex,
    );
    expect(bytesToHex(keys.appKey)).toBe(SESSION.k_app_hex);
    expect(bytesToHex(keys.walletKey)).toBe(SESSION.k_wallet_hex);
  });

  it("builds Iroha's approval preimage around the wallet's own account key", () => {
    const { approval } = SESSION;
    const preimage = toHex(
      buildApprovePreimage({
        sid: SESSION.sid_base64url,
        networkId: SESSION.network_id,
        appPublicKeyHex: SESSION.app_pk_hex,
        walletCiphertextHex: approval.wallet_ct_hex,
        accountId: approval.account_id,
        accountPublicKeyHex: ED25519_KEY_HEX,
        relayToken: SESSION.tokens.relay,
      }),
    );
    // The vector signs with ML-DSA and the wallet with Ed25519, so exactly the
    // `account_public_key` value may differ.
    const vectorKeyFrame = approval.account_public_key_frame_hex;
    const [before, after] = approval.approve_preimage_hex.split(
      field(vectorKeyFrame),
    );
    expect(after.length).toBeGreaterThan(0);
    expect(preimage.startsWith(before)).toBe(true);
    expect(preimage.endsWith(after)).toBe(true);

    const keyFrame = preimage.slice(before.length + 16, -after.length);
    expect(preimage.slice(before.length, before.length + 16)).toBe(
      u64(keyFrame.length / 2),
    );
    // Same Norito header: magic, version, `PublicKey` schema, no compression.
    expect(keyFrame.slice(0, 46)).toBe(vectorKeyFrame.slice(0, 46));
    // Same COMPACT_LEN layout flag, then a count and one-byte-framed elements.
    expect(keyFrame.slice(78, 80)).toBe(vectorKeyFrame.slice(78, 80));
    expect(vectorKeyFrame.slice(80, 96)).toBe(u64(1953));
    expect(vectorKeyFrame.slice(96, 100)).toBe("0104");
    expect(keyFrame.slice(80)).toBe(
      u64(33) +
        Array.from(Buffer.from(`00${ED25519_KEY_HEX}`, "hex"), (byte) =>
          Buffer.from([1, byte]).toString("hex"),
        ).join(""),
    );
  });
});

describe("IrohaConnect relay frame layout", () => {
  it("decodes and byte-identically re-encodes the relayed Open frame", () => {
    const frame = decodeConnectFrame(fromHex(RELAY.open.hex));
    expect(frame).toEqual({
      sid: sidBase64Url(RELAY.open.sid_hex),
      sidHex: RELAY.open.sid_hex,
      direction: "app_to_wallet",
      seq: 1,
      kind: "control",
      control: {
        type: "open",
        appPublicKeyHex: RELAY.open.app_pk_hex,
        constraints: { networkId: RELAY.network_id },
        appMeta: null,
        permissions: null,
      },
      ciphertext: null,
    });
    if (frame.control?.type !== "open") throw new Error("expected Open");
    const reencoded = encodeControlConnectFrame({
      sid: frame.sid,
      direction: frame.direction,
      seq: frame.seq,
      control: frame.control,
    });
    expect(toHex(reencoded)).toBe(RELAY.open.hex);
    // frame.sid occupies 8 + 32 * 9 bytes, followed by the direction field.
    expect(RELAY.open.hex.slice(0, 16)).toBe(u64(288));
    expect(RELAY.open.hex.slice(16, 16 + 576)).toBe(
      elementFramed(RELAY.open.sid_hex),
    );
  });

  it("decodes and byte-identically re-encodes the relay's Close frame", () => {
    const frame = decodeConnectFrame(fromHex(RELAY.close.hex));
    expect(frame).toMatchObject({
      direction: "app_to_wallet",
      seq: 1,
      kind: "control",
      control: {
        type: "close",
        who: "app",
        code: 4002,
        reason: "connect_transport_closed",
        retryable: false,
      },
    });
    if (frame.control?.type !== "close") throw new Error("expected Close");
    expect(
      toHex(
        encodeControlConnectFrame({
          sid: frame.sid,
          direction: frame.direction,
          seq: frame.seq,
          control: frame.control,
        }),
      ),
    ).toBe(RELAY.close.hex);
  });

  it("encodes Approve in the layout of the relayed vector", () => {
    const { approve } = RELAY;
    const accountIdHex = Buffer.from(approve.account_id, "utf8").toString(
      "hex",
    );
    const frame = encodeApproveConnectFrame(
      sidBase64Url(RELAY.open.sid_hex),
      1,
      {
        walletCiphertextHex: approve.wallet_ct_hex,
        accountId: approve.account_id,
        accountPublicKeyHex: ED25519_KEY_HEX,
        signature,
      },
    );
    // wallet_ct (raw bytes) and account_id, exactly as the vector has them.
    const leadingFields =
      field(approve.wallet_ct_hex) + field(field(accountIdHex));
    // Both vary only in the algorithm and key: an element-framed tag and key.
    const vectorKeyField = approve.hex.split(leadingFields)[1];
    expect(vectorKeyField?.slice(16, 50)).toBe(u64(1953) + elementFramed("04"));
    expect(toHex(frame).split(leadingFields)[1]).toBe(
      field(u64(33) + elementFramed(`00${ED25519_KEY_HEX}`)) +
        field("00") + // permissions: None
        field("00") + // proof: None
        // sig_wallet: u32 Ed25519 discriminant, u64 64 + element-framed bytes.
        field(
          field("00000000") +
            field(u64(64) + elementFramed(signature.signatureHex)),
        ),
    );
    expect(decodeConnectFrame(frame).control).toMatchObject({
      type: "approve",
      walletCiphertextHex: approve.wallet_ct_hex,
      accountId: approve.account_id,
      accountPublicKeyHex: ED25519_KEY_HEX,
      permissions: null,
      proof: null,
      signature: { ...signature, algorithmLabel: "Ed25519" },
    });
    // The vector's ML-DSA signature decodes nowhere in this wallet: it signs
    // Connect approvals with Ed25519 only.
    expect(() => decodeConnectFrame(fromHex(approve.hex))).toThrow(/Ed25519/u);
  });

  it("rejects the pre-relay raw [u8; 32] layout", () => {
    const framed = fromHex(RELAY.open.hex);
    const raw = Buffer.concat([
      Buffer.from([32, 0, 0, 0, 0, 0, 0, 0]),
      Buffer.from(RELAY.open.sid_hex, "hex"),
      framed.subarray(8 + 32 * 9),
    ]);
    expect(() => decodeConnectFrame(raw)).toThrow(/frame\.sid/u);
  });

  it("element-frames ciphertext frame sids and Approve account keys", () => {
    const sid = sidBase64Url(RELAY.open.sid_hex);
    const ciphertext = encodeCiphertextConnectFrame({
      sid,
      direction: "wallet_to_app",
      seq: 2,
      aead: new Uint8Array([1, 2, 3]),
    });
    expect(toHex(ciphertext).slice(16, 16 + 576)).toBe(
      elementFramed(RELAY.open.sid_hex),
    );
    expect(decodeConnectFrame(ciphertext)).toMatchObject({
      sid,
      kind: "ciphertext",
      ciphertext: { aeadHex: "010203" },
    });
    // A relay-layout array whose element is not exactly one byte is rejected.
    const approve = encodeApproveConnectFrame(sid, 1, {
      walletCiphertextHex: RELAY.approve.wallet_ct_hex,
      accountId: "account",
      accountPublicKeyHex: ED25519_KEY_HEX,
      signature,
    });
    const corrupted = Uint8Array.from(approve);
    const firstElement =
      toHex(approve).indexOf(elementFramed(ED25519_KEY_HEX)) / 2;
    expect(firstElement).toBeGreaterThan(0);
    corrupted[firstElement] = 2;
    expect(() => decodeConnectFrame(corrupted)).toThrow();
  });
});
