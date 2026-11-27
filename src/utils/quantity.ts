import { NumericV1 } from "@iroha/iroha-js/browser";

export interface CanonicalQuantity {
  readonly literal: string;
  readonly mantissa: bigint;
  readonly scale: number;
}

export const parseCanonicalQuantity = (literal: string): CanonicalQuantity => {
  if (typeof literal !== "string") {
    throw new TypeError("Quantity must be a string.");
  }
  const decoded = NumericV1.decodeQuantityJson(literal);
  return Object.freeze({
    literal,
    mantissa: decoded.mantissa,
    scale: decoded.scale,
  });
};

export const compareCanonicalQuantities = (
  left: CanonicalQuantity,
  right: CanonicalQuantity,
): -1 | 0 | 1 => {
  const scale = Math.max(left.scale, right.scale);
  const leftMantissa = left.mantissa * 10n ** BigInt(scale - left.scale);
  const rightMantissa = right.mantissa * 10n ** BigInt(scale - right.scale);
  if (leftMantissa < rightMantissa) return -1;
  if (leftMantissa > rightMantissa) return 1;
  return 0;
};

/** Localize display only; never round or rewrite a signing-bound quantity. */
export const formatDisplayQuantity = (
  literal: string,
  locale: string,
): string => {
  const match = /^(0|[1-9][0-9]*)(?:\.([0-9]+))?$/u.exec(literal);
  if (!match) return literal;
  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat(locale);
  } catch {
    formatter = new Intl.NumberFormat("en-US");
  }
  const integer = formatter.format(BigInt(match[1]));
  if (!match[2]) return integer;
  const decimal =
    formatter.formatToParts(1.1).find((part) => part.type === "decimal")
      ?.value ?? ".";
  const fraction = Array.from(match[2], (digit) =>
    formatter.format(Number(digit)),
  ).join("");
  return `${integer}${decimal}${fraction}`;
};
