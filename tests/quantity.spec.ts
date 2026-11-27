import { describe, expect, it } from "vitest";
import {
  compareCanonicalQuantities,
  parseCanonicalQuantity,
} from "@/utils/quantity";

const HIGH_PRECISION_BALANCE = `9007199254740993.${"0".repeat(27)}1`;
const HIGH_PRECISION_EXCESS = `9007199254740993.${"0".repeat(27)}2`;

describe("canonical quantity utilities", () => {
  it.each([
    ["0", 0n, 0],
    ["1", 1n, 0],
    ["1.25", 125n, 2],
    ["0.0000000000000000000000000001", 1n, 28],
    [HIGH_PRECISION_BALANCE, BigInt(`9007199254740993${"0".repeat(27)}1`), 28],
  ])("parses %s without losing precision", (literal, mantissa, scale) => {
    expect(parseCanonicalQuantity(literal)).toEqual({
      literal,
      mantissa,
      scale,
    });
  });

  it.each([
    "",
    " 1",
    "1 ",
    "+1",
    "01",
    "-1",
    "1.0",
    "1.2300",
    "1e0",
    ".5",
    "1.",
    `0.${"0".repeat(28)}1`,
    (1n << 511n).toString(),
  ])("rejects noncanonical or out-of-domain quantity %j", (literal) => {
    expect(() => parseCanonicalQuantity(literal)).toThrow();
  });

  it("compares quantities by scale-aligned bigint arithmetic", () => {
    expect(
      compareCanonicalQuantities(
        parseCanonicalQuantity(HIGH_PRECISION_BALANCE),
        parseCanonicalQuantity(HIGH_PRECISION_EXCESS),
      ),
    ).toBe(-1);
    expect(
      compareCanonicalQuantities(
        parseCanonicalQuantity("42"),
        parseCanonicalQuantity("42.0000000000000000000000000001"),
      ),
    ).toBe(-1);
  });

  it("reports equality and reverse ordering without Number coercion", () => {
    const balance = parseCanonicalQuantity(HIGH_PRECISION_BALANCE);
    expect(compareCanonicalQuantities(balance, balance)).toBe(0);
    expect(
      compareCanonicalQuantities(
        parseCanonicalQuantity(HIGH_PRECISION_EXCESS),
        balance,
      ),
    ).toBe(1);
  });
});
