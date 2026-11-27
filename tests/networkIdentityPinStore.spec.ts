// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { NetworkIdentityPinStore } from "../electron/networkIdentityPinStore";
import {
  TEST_PREVIOUS_TAIRA_NETWORK_ID,
  TEST_TAIRA_NETWORK_ID,
} from "./helpers/networkIdentityFixture";

const TEST_RESET_TAIRA_NETWORK_ID =
  "hash:CA7BEBB1579D7F490C23BCBABD27E116BF2F921A7DB69862F0AD28E22257B465#450F";

describe("network identity pin store", () => {
  const directories: string[] = [];
  const store = () => {
    const directory = mkdtempSync(join(tmpdir(), "wallet-pins-"));
    directories.push(directory);
    return new NetworkIdentityPinStore(directory, { now: () => 42 });
  };
  afterEach(() => {
    for (const directory of directories.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("refreshes official TAIRA pins after successive resets and persists each identity", () => {
    const pins = store();
    expect(pins.read("https://taira.sora.org")).toBeNull();
    const first = pins.pinFirstUse("https://taira.sora.org/", {
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      networkPrefix: 369,
    });
    expect(first).toMatchObject({
      toriiUrl: "https://taira.sora.org",
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      confirmedAtMs: 42,
      confirmation: "first-use",
    });
    for (const networkId of [
      TEST_TAIRA_NETWORK_ID,
      TEST_RESET_TAIRA_NETWORK_ID,
    ]) {
      const refreshed = pins.pinFirstUse("https://taira.sora.org", {
        networkId,
        networkPrefix: 369,
      });
      expect(refreshed).toMatchObject({
        networkId,
        networkPrefix: 369,
        confirmedAtMs: 42,
        confirmation: "testnet-current",
      });
      expect(pins.read("https://taira.sora.org")).toEqual(refreshed);
      const reloaded = new NetworkIdentityPinStore(join(pins.filePath, ".."));
      expect(reloaded.read("https://taira.sora.org")).toEqual(refreshed);
    }
    expect(JSON.parse(readFileSync(pins.filePath, "utf8")).pins).toHaveLength(
      1,
    );
  });

  it("preserves non-TAIRA pins until the user confirms a replacement", () => {
    for (const [toriiUrl, networkPrefix] of [
      ["https://minamoto.sora.org", 753],
      ["https://example.test", 369],
      ["https://taira.sora.org:8443", 369],
      ["https://taira.sora.org/proxy", 369],
      ["https://taira.sora.org", 753],
    ] as const) {
      const pins = store();
      const first = pins.pinFirstUse(toriiUrl, {
        networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
        networkPrefix,
      });
      expect(
        pins.pinFirstUse(toriiUrl, {
          networkId: TEST_TAIRA_NETWORK_ID,
          networkPrefix,
        }),
      ).toEqual(first);
      const confirmed = pins.replaceConfirmed(toriiUrl, {
        networkId: TEST_TAIRA_NETWORK_ID,
        networkPrefix,
      });
      expect(confirmed).toMatchObject({
        networkId: TEST_TAIRA_NETWORK_ID,
        confirmation: "user-confirmed",
      });
      expect(pins.read(toriiUrl)).toEqual(confirmed);
    }
  });

  it("never refreshes a TAIRA pin across a network-prefix change", () => {
    const pins = store();
    const previous = pins.pinFirstUse("https://taira.sora.org", {
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      networkPrefix: 753,
    });
    expect(
      pins.pinFirstUse("https://taira.sora.org", {
        networkId: TEST_TAIRA_NETWORK_ID,
        networkPrefix: 369,
      }),
    ).toEqual(previous);
  });

  it("fails closed on a malformed store instead of re-pinning", () => {
    const pins = store();
    writeFileSync(pins.filePath, JSON.stringify({ schema: "other", pins: [] }));
    expect(() => pins.read("https://taira.sora.org")).toThrow("malformed");
    expect(() =>
      pins.pinFirstUse("https://taira.sora.org", {
        networkId: TEST_TAIRA_NETWORK_ID,
        networkPrefix: 369,
      }),
    ).toThrow("malformed");
  });
});
