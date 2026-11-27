import { describe, expect, it, vi } from "vitest";

import {
  IROHA_CONNECT_MAX_FRAME_BYTES,
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  crc64Xz,
  decodeIrohaConnectFrameBase64,
  hexToBytes,
  readIrohaConnectRelayFrame,
} from "@/utils/soraswapConnectWire";

describe("IrohaConnect frame boundary", () => {
  it("accepts only canonical bounded frame base64", () => {
    const encoded = bytesToBase64(Uint8Array.of(1, 2, 3, 4));

    expect(decodeIrohaConnectFrameBase64(encoded)).toEqual(
      Uint8Array.of(1, 2, 3, 4),
    );
    expect(() =>
      decodeIrohaConnectFrameBase64(encoded.trimEnd() + "\n"),
    ).toThrow(/invalid or oversized/u);
    expect(() =>
      decodeIrohaConnectFrameBase64(encoded.replace(/=+$/u, "")),
    ).toThrow(/not canonical/u);
    expect(() =>
      decodeIrohaConnectFrameBase64(
        "A".repeat(Math.ceil(IROHA_CONNECT_MAX_FRAME_BYTES / 3) * 4 + 1),
      ),
    ).toThrow(/invalid or oversized/u);
  });

  it("accepts the largest allowed frame and rejects one more byte with the same base64 length", async () => {
    expect(IROHA_CONNECT_MAX_FRAME_BYTES).toBe(512 * 1024);
    const frame = new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES);
    await expect(readIrohaConnectRelayFrame(frame)).resolves.toBe(frame);
    expect(decodeIrohaConnectFrameBase64(bytesToBase64(frame))).toHaveLength(
      frame.length,
    );
    const over = new Uint8Array(frame.length + 1);
    expect(bytesToBase64(over)).toHaveLength(bytesToBase64(frame).length);
    expect(() => decodeIrohaConnectFrameBase64(bytesToBase64(over))).toThrow(
      /invalid or oversized/u,
    );
  });

  it("rejects an oversized Blob before materializing it", async () => {
    const blob = new Blob([new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES + 1)]);
    const arrayBuffer = vi.fn(async () => new ArrayBuffer(0));
    Object.defineProperty(blob, "arrayBuffer", { value: arrayBuffer });

    await expect(readIrohaConnectRelayFrame(blob)).rejects.toThrow(
      /must contain/u,
    );
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it("rejects empty and oversized materialized relay frames", async () => {
    await expect(readIrohaConnectRelayFrame(new Uint8Array())).rejects.toThrow(
      /must contain/u,
    );
    await expect(
      readIrohaConnectRelayFrame(
        new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES + 1),
      ),
    ).rejects.toThrow(/must contain/u);
  });
});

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
