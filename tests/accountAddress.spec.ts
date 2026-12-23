import { describe, expect, it } from "vitest";
import { AccountAddress } from "@iroha/iroha-js";
import {
  deriveAccountAddressView,
  normalizeCanonicalAccountIdLiteral,
  parseAccountAddressLiteral,
} from "../electron/accountAddress";

const SAMPLE_PUBLIC_KEY_HEX =
  "CE7FA46C9DCE7EA4B125E2E36BDB63EA33073E7590AC92816AE1E861B7048B03";

describe("canonical account-address boundary", () => {
  it("derives one exact I105 accountId for the selected prefix", () => {
    const derived = deriveAccountAddressView({
      publicKeyHex: SAMPLE_PUBLIC_KEY_HEX,
      networkPrefix: 369,
    });
    const expected = AccountAddress.fromAccount({
      publicKey: Buffer.from(SAMPLE_PUBLIC_KEY_HEX, "hex"),
      algorithm: "ed25519",
    }).toI105(369);

    expect(derived).toEqual({
      accountId: expected,
      publicKeyHex: SAMPLE_PUBLIC_KEY_HEX,
      signingAlgorithm: "ed25519",
    });
    expect(derived.accountId.startsWith("test")).toBe(true);
  });

  it("round-trips an exact canonical I105 literal", () => {
    const literal = deriveAccountAddressView({
      publicKeyHex: SAMPLE_PUBLIC_KEY_HEX,
      networkPrefix: 369,
    }).accountId;

    expect(normalizeCanonicalAccountIdLiteral(literal, "accountId", 369)).toBe(
      literal,
    );
    expect(
      parseAccountAddressLiteral(literal, "accountId", 369).toI105(369),
    ).toBe(literal);
  });

  it("rejects aliases and mismatched I105 network prefixes", () => {
    const mainnetLiteral = deriveAccountAddressView({
      publicKeyHex: SAMPLE_PUBLIC_KEY_HEX,
      networkPrefix: 753,
    }).accountId;

    expect(() =>
      normalizeCanonicalAccountIdLiteral(` ${mainnetLiteral}`, "accountId"),
    ).toThrow();
    expect(() =>
      normalizeCanonicalAccountIdLiteral("alice@wonderland", "accountId", 369),
    ).toThrow();
    expect(() =>
      normalizeCanonicalAccountIdLiteral(mainnetLiteral, "accountId", 369),
    ).toThrow();
  });
});
