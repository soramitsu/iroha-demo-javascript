import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  assertCurrentIrohaSdkDistribution,
  resolveCurrentIrohaSdkRoot,
  resolveIrohaSourceGitRevision,
} from "../scripts/iroha-sdk-current.mjs";

const REVISION = "a".repeat(40);

describe("current Iroha SDK source revision", () => {
  it("selects only the direct sibling SDK", () => {
    expect(
      resolveCurrentIrohaSdkRoot({ projectRoot: process.cwd(), log: () => {} }),
    ).toBe(resolve(process.cwd(), "../iroha/javascript/iroha_js"));
    // This reads and compares the complete current SDK source/distribution trees.
  }, 15_000);

  it("requires the release-provided source revision to match the checkout", () => {
    const readGitRevision = vi.fn(() => `${REVISION}\n`);
    const sdkRoot = "/workspace/iroha/javascript/iroha_js";

    expect(
      resolveIrohaSourceGitRevision({
        sdkRoot,
        env: { IROHA_JS_NATIVE_SOURCE_GIT_REVISION: REVISION },
        readGitRevision,
      }),
    ).toBe(REVISION);
    expect(readGitRevision).toHaveBeenCalledWith(resolve(sdkRoot, "../.."));
  });

  it("requires dist to be a byte-exact publication of src", () => {
    const sdkRoot = mkdtempSync(resolve(tmpdir(), "iroha-sdk-current-"));
    try {
      mkdirSync(resolve(sdkRoot, "src", "nested"), { recursive: true });
      mkdirSync(resolve(sdkRoot, "dist", "nested"), { recursive: true });
      writeFileSync(
        resolve(sdkRoot, "src", "index.js"),
        "export const v = 1;\n",
      );
      writeFileSync(
        resolve(sdkRoot, "dist", "index.js"),
        "export const v = 1;\n",
      );
      writeFileSync(
        resolve(sdkRoot, "src", "nested", "types.d.ts"),
        "export {};\n",
      );
      writeFileSync(
        resolve(sdkRoot, "dist", "nested", "types.d.ts"),
        "export {};\n",
      );

      expect(() => assertCurrentIrohaSdkDistribution(sdkRoot)).not.toThrow();

      writeFileSync(
        resolve(sdkRoot, "dist", "index.js"),
        "export const v = 0;\n",
      );
      expect(() => assertCurrentIrohaSdkDistribution(sdkRoot)).toThrow(
        "dist tree does not exactly match its src tree",
      );
    } finally {
      rmSync(sdkRoot, { recursive: true, force: true });
    }
  });

  it("derives a local build revision from the current sibling checkout", () => {
    const readGitRevision = vi.fn(() => `${REVISION}\n`);
    const sdkRoot = "/workspace/iroha/javascript/iroha_js";

    expect(
      resolveIrohaSourceGitRevision({ sdkRoot, env: {}, readGitRevision }),
    ).toBe(REVISION);
    expect(readGitRevision).toHaveBeenCalledWith(resolve(sdkRoot, "../.."));
  });

  it("rejects missing SDK roots and non-canonical revisions", () => {
    expect(() => resolveIrohaSourceGitRevision()).toThrow(
      "The current Iroha SDK root is required.",
    );
    expect(() =>
      resolveIrohaSourceGitRevision({
        sdkRoot: "/workspace/iroha/javascript/iroha_js",
        env: { IROHA_JS_NATIVE_SOURCE_GIT_REVISION: REVISION.toUpperCase() },
        readGitRevision: () => `${REVISION}\n`,
      }),
    ).toThrow(
      "IROHA_JS_NATIVE_SOURCE_GIT_REVISION must exactly match the selected Iroha checkout HEAD.",
    );
    expect(() =>
      resolveIrohaSourceGitRevision({
        sdkRoot: "/workspace/iroha/javascript/iroha_js",
        env: { IROHA_JS_NATIVE_SOURCE_GIT_REVISION: "b".repeat(40) },
        readGitRevision: () => `${REVISION}\n`,
      }),
    ).toThrow(
      "IROHA_JS_NATIVE_SOURCE_GIT_REVISION must exactly match the selected Iroha checkout HEAD.",
    );
  });
});
