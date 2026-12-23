import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ml_kem768 } from "@noble/post-quantum/ml-kem.js";
import { bytesToHex } from "@/utils/soraswapConnectWire";

/** An app's ML-KEM-768 pair, as the SDK app session generates it. */
export const generateConnectAppKeyPair = () => {
  const { publicKey, secretKey } = ml_kem768.keygen();
  return {
    publicKeyHex: bytesToHex(publicKey),
    privateKeyHex: bytesToHex(secretKey),
  };
};

/**
 * Iroha's own Connect v1 vectors, read from the sibling checkout the SDK is
 * linked from. Rust, Swift, Kotlin, Python and JS all test against them.
 */
const readIrohaConnectVectors = <T>(file: string): T =>
  JSON.parse(
    readFileSync(resolve("../iroha/fixtures/connect", file), "utf8"),
  ) as T;

export const readIrohaConnectSessionVectors = () =>
  readIrohaConnectVectors<{
    network_id: string;
    nonce_base64url: string;
    sid_base64url: string;
    app_pk_hex: string;
    app_sk_hex: string;
    k_app_hex: string;
    k_wallet_hex: string;
    tokens: { relay: string };
    approval: {
      account_id: string;
      account_public_key_frame_hex: string;
      approve_preimage_hex: string;
      wallet_ct_hex: string;
    };
  }>("session_vectors.json");

export const readIrohaConnectRelayFrameVectors = () =>
  readIrohaConnectVectors<{
    network_id: string;
    open: { sid_hex: string; app_pk_hex: string; hex: string };
    close: { hex: string };
    approve: {
      account_id: string;
      wallet_ct_hex: string;
      hex: string;
    };
  }>("relay_frames_v1.json");
