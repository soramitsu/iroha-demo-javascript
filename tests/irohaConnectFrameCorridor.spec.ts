// @vitest-environment node

import { describe, expect, it } from "vitest";
import {
  IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES,
  IROHA_CONNECT_MAX_FRAME_BYTES,
  IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES,
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  crc64Xz,
  decodeConnectCiphertextFrame,
  decodeConnectCiphertextFrameSummary,
  decodeConnectFrame,
  decodeIrohaConnectFrameBase64,
  encodeCiphertextConnectFrame,
  encodeControlConnectFrame,
  hexToBytes,
  irohaConnectFrameLimitBytes,
  readIrohaConnectRelayFrame,
  readIrohaConnectSessionRelayFrame,
} from "@/utils/soraswapConnectWire";

const SID = Buffer.alloc(32, 7).toString("base64url");
const OTHER_SID = Buffer.alloc(32, 8).toString("base64url");

const ciphertextFrame = (
  aeadLength: number,
  options: { sid?: string; direction?: "app_to_wallet" | "wallet_to_app" } = {},
) =>
  encodeCiphertextConnectFrame({
    sid: options.sid ?? SID,
    direction: options.direction ?? "app_to_wallet",
    seq: 2,
    aead: new Uint8Array(aeadLength).fill(0x33),
  });

// A ciphertext frame whose total size is just above the ordinary ceiling.
const LARGE_AEAD = IROHA_CONNECT_MAX_FRAME_BYTES; // frame = aead + 372

describe("IrohaConnect codec helpers", () => {
  it("computes CRC-64/XZ with the standard check value", () => {
    expect(crc64Xz(new TextEncoder().encode("123456789"))).toBe(
      0x995dc9bbdf1939fan,
    );
    expect(crc64Xz(new Uint8Array())).toBe(0n);
  });

  it("round-trips hex and base64 for multi-chunk inputs", () => {
    const bytes = Uint8Array.from(
      { length: 200_003 },
      (_, index) => (index * 131 + 7) & 0xff,
    );
    expect(bytesToHex(bytes)).toBe(Buffer.from(bytes).toString("hex"));
    expect(
      Buffer.from(hexToBytes(bytesToHex(bytes))).equals(Buffer.from(bytes)),
    ).toBe(true);
    expect(hexToBytes("0xABcd")).toEqual(Uint8Array.of(0xab, 0xcd));
    expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
    expect(
      Buffer.from(base64ToBytes(bytesToBase64(bytes))).equals(
        Buffer.from(bytes),
      ),
    ).toBe(true);
  });

  it.each(["", "abc", "zz", "0g", "a b0"])(
    "rejects malformed hex %j",
    (value) => {
      expect(() => hexToBytes(value)).toThrow(/even number of hex characters/u);
    },
  );
});

describe("IrohaConnect frame limits", () => {
  it("keeps the ordinary ceiling as the default for every reader", async () => {
    expect(irohaConnectFrameLimitBytes("ordinary")).toBe(512 * 1024);
    expect(irohaConnectFrameLimitBytes("execution_request")).toBe(
      4 * 1024 * 1024 + IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES,
    );
    expect(() => irohaConnectFrameLimitBytes("anything" as "ordinary")).toThrow(
      /limit is invalid/u,
    );
    const large = ciphertextFrame(LARGE_AEAD);
    await expect(readIrohaConnectRelayFrame(large)).rejects.toThrow(
      /1\.\.524288 bytes/u,
    );
    expect(() => decodeIrohaConnectFrameBase64(bytesToBase64(large))).toThrow(
      /invalid or oversized/u,
    );
    expect(
      decodeIrohaConnectFrameBase64(bytesToBase64(large), "execution_request"),
    ).toEqual(large);
  });

  it("caps the execution-request corridor exactly", async () => {
    const atBound = new Uint8Array(
      IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES,
    );
    await expect(
      readIrohaConnectRelayFrame(atBound, "execution_request"),
    ).resolves.toHaveLength(IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES);
    const over = new Uint8Array(
      IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES + 1,
    );
    await expect(
      readIrohaConnectRelayFrame(over, "execution_request"),
    ).rejects.toThrow(/relay frames must contain/u);
    await expect(
      readIrohaConnectRelayFrame(new Blob([over]), "execution_request"),
    ).rejects.toThrow(/relay frames must contain/u);
  });
});

describe("renderer session frame admission", () => {
  const approved = { sid: SID, approved: true, requestPending: false };

  it("admits an execution-size ciphertext frame for the approved session", async () => {
    const frame = ciphertextFrame(LARGE_AEAD);
    expect(frame.length).toBeGreaterThan(IROHA_CONNECT_MAX_FRAME_BYTES);
    await expect(
      readIrohaConnectSessionRelayFrame(frame.buffer, approved),
    ).resolves.toHaveLength(frame.length);
    expect(decodeConnectCiphertextFrameSummary(frame)).toEqual({
      sid: SID,
      direction: "app_to_wallet",
      seq: 2,
      kind: "ciphertext",
      control: null,
    });
    const decoded = decodeConnectCiphertextFrame(frame);
    expect(decoded.aead).toHaveLength(LARGE_AEAD);
    expect(decoded.ciphertextDirection).toBe("app_to_wallet");
  });

  it.each([
    ["before session approval", { ...approved, approved: false }],
    ["while a request awaits the user", { ...approved, requestPending: true }],
  ])("keeps the ordinary ceiling %s", async (_name, admission) => {
    await expect(
      readIrohaConnectSessionRelayFrame(ciphertextFrame(LARGE_AEAD), admission),
    ).rejects.toThrow(/1\.\.524288 bytes/u);
  });

  it("rejects execution-size frames for another session or direction", async () => {
    await expect(
      readIrohaConnectSessionRelayFrame(
        ciphertextFrame(LARGE_AEAD, { sid: OTHER_SID }),
        approved,
      ),
    ).rejects.toThrow(/approved session/u);
    await expect(
      readIrohaConnectSessionRelayFrame(
        ciphertextFrame(LARGE_AEAD, { direction: "wallet_to_app" }),
        approved,
      ),
    ).rejects.toThrow(/approved session/u);
  });

  it("rejects an execution-size frame that is not ciphertext", async () => {
    const control = encodeControlConnectFrame({
      sid: SID,
      direction: "app_to_wallet",
      seq: 2,
      control: { type: "ping", nonce: 1 },
    });
    const padded = new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES + 1);
    padded.set(control);
    await expect(
      readIrohaConnectSessionRelayFrame(padded, approved),
    ).rejects.toThrow();
  });

  it("passes ordinary frames unchanged", async () => {
    const small = ciphertextFrame(64);
    const read = await readIrohaConnectSessionRelayFrame(small, approved);
    expect(decodeConnectFrame(read).ciphertext?.aeadLength).toBe(64);
  });
});
