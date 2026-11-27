import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { assertKaigiSignalAddressedToHost } from "../electron/preload-utils";

const HOST = "testuHostAccount";
const OTHER_HOST = "testuOtherHostAccount";

describe("Kaigi signal host authority", () => {
  it("accepts a signal whose record and metadata both name the polling host", () => {
    expect(() =>
      assertKaigiSignalAddressedToHost(
        { wireHostAccountId: HOST, metadataHostAccountId: HOST },
        HOST,
      ),
    ).not.toThrow();
  });

  it("rejects a self-consistent signal addressed to another host", () => {
    // Torii binds the record to its metadata, so this is the realistic case:
    // every field agrees, but the signal belongs to a different host.
    expect(() =>
      assertKaigiSignalAddressedToHost(
        { wireHostAccountId: OTHER_HOST, metadataHostAccountId: OTHER_HOST },
        HOST,
      ),
    ).toThrow("addressed to a different host account");
  });

  it.each([
    { wireHostAccountId: OTHER_HOST, metadataHostAccountId: HOST },
    { wireHostAccountId: HOST, metadataHostAccountId: OTHER_HOST },
    { wireHostAccountId: HOST.toUpperCase(), metadataHostAccountId: HOST },
    { wireHostAccountId: "", metadataHostAccountId: "" },
  ])("rejects a signal that only partly names the host: %o", (signal) => {
    expect(() => assertKaigiSignalAddressedToHost(signal, HOST)).toThrow(
      "addressed to a different host account",
    );
  });

  it("checks the host before the answer is decrypted and keeps the carrier check", () => {
    const preload = readFileSync(
      resolve(process.cwd(), "electron/preload.ts"),
      "utf8",
    );
    const start = preload.indexOf("async pollKaigiMeetingSignals(input)");
    const end = preload.indexOf("async endKaigiMeeting(input)", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const poll = preload.slice(start, end);

    const hostCheck = poll.indexOf("assertKaigiSignalAddressedToHost(");
    const decrypt = poll.indexOf("decryptKaigiPayload<unknown>(");
    expect(hostCheck).toBeGreaterThanOrEqual(0);
    expect(decrypt).toBeGreaterThan(hostCheck);
    // The polling account is the canonical account the request was signed as.
    const hostCheckCall = poll.slice(hostCheck, decrypt);
    expect(hostCheckCall).toContain(
      "wireHostAccountId: record.host_account_id",
    );
    expect(hostCheckCall).toContain(
      "metadataHostAccountId: chainSignal.hostAccountId",
    );
    expect(hostCheckCall).toMatch(/\},\s*authority,\s*\);/u);
    expect(poll).toContain(
      "carrierAuthority !== chainSignal.participantAccountId",
    );
  });
});
