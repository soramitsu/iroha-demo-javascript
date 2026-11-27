// @vitest-environment node

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { NetworkId } from "@iroha/iroha-js/canonical-request";
import { describe, expect, it } from "vitest";
import { NETWORK_ID_BYTE_LENGTH } from "../src/utils/networkIdByteLength";

const walletRoot = resolve(__dirname, "..");

const sourceFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return entry === "legacy" ? [] : sourceFiles(path);
    }
    return /\.(?:ts|mts|vue)$/u.test(entry) ? [path] : [];
  });

describe("NetworkId byte length in bundled wallet code", () => {
  it("equals the SDK genesis-hash length", () => {
    // Node keeps the SDK's static; only bundles drop it.
    expect(NetworkId.BYTE_LENGTH).toBe(NETWORK_ID_BYTE_LENGTH);
    expect(
      NetworkId.parse(`hash:${"2B".repeat(32)}#DD3F`).toBytes(),
    ).toHaveLength(NETWORK_ID_BYTE_LENGTH);
  });

  it("keeps the bundler-dropped NetworkId.BYTE_LENGTH static out of wallet sources", () => {
    const offenders = [
      ...sourceFiles(join(walletRoot, "electron")),
      ...sourceFiles(join(walletRoot, "src")),
    ].filter((path) =>
      readFileSync(path, "utf8").includes("NetworkId.BYTE_LENGTH"),
    );
    expect(offenders).toEqual([]);
  });
});
