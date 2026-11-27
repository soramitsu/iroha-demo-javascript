import { describe, expect, it } from "vitest";
import {
  normalizeChainMetadata,
  normalizeNetworkPrefixValue,
} from "@/utils/chainMetadata";

describe("chain metadata utilities", () => {
  it("normalizes complete chain metadata", () => {
    expect(
      normalizeChainMetadata({
        chainId: " chain-alpha ",
        networkPrefix: "42",
      }),
    ).toEqual({
      chainId: "chain-alpha",
      networkPrefix: 42,
    });
  });

  it("rejects missing chain IDs and invalid network prefixes", () => {
    expect(() => normalizeChainMetadata({ networkPrefix: 42 })).toThrow(
      "Torii endpoint did not expose a chain ID.",
    );
    expect(() =>
      normalizeChainMetadata({ chainId: "chain-alpha", networkPrefix: 65536 }),
    ).toThrow("Torii endpoint did not expose a valid network prefix.");
  });

  it("normalizes only valid network prefix values", () => {
    expect(normalizeNetworkPrefixValue("369")).toBe(369);
    expect(normalizeNetworkPrefixValue("")).toBeNull();
    expect(normalizeNetworkPrefixValue("   ")).toBeNull();
    expect(normalizeNetworkPrefixValue(65_535)).toBe(65_535);
    expect(normalizeNetworkPrefixValue(65_536)).toBeNull();
  });
});
