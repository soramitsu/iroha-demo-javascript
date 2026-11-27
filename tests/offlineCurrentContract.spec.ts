import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

describe("current read-only SDK surfaces", () => {
  it("does not expose retired offline methods across the wallet boundary", () => {
    for (const file of [
      "electron/preload.ts",
      "src/services/iroha.ts",
      "src/types/iroha.d.ts",
      "scripts/e2e/taira-api-smoke.mjs",
    ]) {
      const source = read(file);
      expect(source).not.toMatch(
        /getKagemushaReadiness|getOfflineReadiness|getOfflineCapability|KagemushaReadinessV1/,
      );
    }
  });
});
