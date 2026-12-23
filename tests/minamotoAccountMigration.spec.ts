// @vitest-environment node

import { describe, expect, it } from "vitest";
import { publicKeyFromPrivate } from "@iroha/iroha-js/crypto";
import { previousMinamotoPublicKeyHex } from "@/utils/minamotoAccountMigration";
import { deriveAccountAddressView } from "../electron/accountAddress";
import capture from "./fixtures/sora-cars-settlement-20261120/capture.json";

const publicKeyHex = (seed: number) =>
  Buffer.from(
    publicKeyFromPrivate(Buffer.alloc(32, seed), { algorithm: "ed25519" }),
  )
    .toString("hex")
    .toUpperCase();

describe("previous Minamoto account IDs", () => {
  it("reads the key out of IDs that the previous Iroha release wrote", () => {
    // Recorded on November 20 from test seeds 11 and 12 with prefix 753.
    expect(previousMinamotoPublicKeyHex(capture.authority)).toBe(
      publicKeyHex(11),
    );
    expect(previousMinamotoPublicKeyHex(capture.wrongAuthority)).toBe(
      publicKeyHex(12),
    );
  });

  it("refuses every one-symbol change, truncation and extension", () => {
    const id = capture.authority;
    for (let index = 4; index < id.length; index += 1) {
      const symbol = id[index] === "2" ? "3" : "2";
      expect(
        previousMinamotoPublicKeyHex(
          id.slice(0, index) + symbol + id.slice(index + 1),
        ),
      ).toBeNull();
    }
    for (const literal of [
      id.slice(0, -1),
      `${id}1`,
      `sora1${id.slice(4)}`,
      ` ${id}`,
      `${id}@sora`,
      "sora",
      "",
      null,
      42,
    ]) {
      expect(previousMinamotoPublicKeyHex(literal)).toBeNull();
    }
  });

  it("ignores current IDs and other networks", () => {
    for (const networkPrefix of [753, 369]) {
      expect(
        previousMinamotoPublicKeyHex(
          deriveAccountAddressView({
            publicKeyHex: publicKeyHex(11),
            networkPrefix,
          }).accountId,
        ),
      ).toBeNull();
    }
    expect(
      previousMinamotoPublicKeyHex(
        "testuﾛ1PｸCｶrﾑhyﾜｴﾄhｳﾔSqP2GFGﾗヱﾐｹﾇﾏzﾍｵﾐMﾇﾖﾄksJヱRRJXVB",
      ),
    ).toBeNull();
  });
});
