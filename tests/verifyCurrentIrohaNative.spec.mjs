import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: {
    sourceGitRevision: "a".repeat(40),
    sourceTreeClean: true,
    sourceTreeSha256: "b".repeat(64),
  },
  entry: {},
  inspect: vi.fn(),
  load: vi.fn(),
}));
vi.mock("node:child_process", () => {
  const api = { execFileSync: () => JSON.stringify(mocks.state) };
  return { default: api, ...api };
});
vi.mock("node:fs", () => {
  const api = {
    readFileSync: () =>
      JSON.stringify({
        entries: { [`${process.platform}-${process.arch}`]: mocks.entry },
      }),
  };
  return { default: api, ...api };
});
vi.mock("../scripts/iroha-sdk-current.mjs", () => ({
  resolveCurrentIrohaSdkRoot: () => "/reviewed/iroha/javascript/iroha_js",
}));
vi.mock("../scripts/postinstallNativeCheck.mjs", () => ({
  resolveNativeBuildRequirement: mocks.inspect,
  resolveNativeProvenanceRequirement: () => null,
}));
vi.mock("@iroha/iroha-js", () => ({ supportedCryptoAlgorithms: mocks.load }));
const runVerification = () =>
  import("../scripts/verify-current-iroha-native.mjs");

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubGlobal("process", {
    ...process,
    argv: ["node", "verify", "/staged/package"],
    env: { ...process.env },
  });
  mocks.state.sourceTreeClean = true;
  mocks.entry = {
    source_git_revision: mocks.state.sourceGitRevision,
    source_tree_clean: true,
    source_tree_sha256: mocks.state.sourceTreeSha256,
  };
  mocks.inspect.mockReturnValue({ shouldBuild: false });
});
afterEach(() => vi.unstubAllGlobals());

describe("current native source verification", () => {
  it("resolves relative package paths before loading native code", async () => {
    process.argv[2] = "dist";
    await runVerification();
    expect(mocks.inspect.mock.calls[0][0]).toBe(join(process.cwd(), "dist"));
    expect(process.env.IROHA_JS_NATIVE_DIR).toBe(
      join(process.cwd(), "dist/native"),
    );
  });

  it.each([true, false])(
    "loads a native binding for the exact current tree (clean=%s)",
    async (clean) => {
      mocks.state.sourceTreeClean = clean;
      mocks.entry.source_tree_clean = clean;
      await runVerification();
      expect(mocks.inspect).toHaveBeenCalledOnce();
      expect(mocks.load).toHaveBeenCalledOnce();
      expect(process.env.IROHA_JS_NATIVE_DIR).toBe("/staged/package/native");
    },
  );

  it.each([
    ["source_git_revision", "c".repeat(40)],
    ["source_tree_sha256", "d".repeat(64)],
    ["source_tree_clean", false],
  ])(
    "rejects stale %s even when a clean binding would pass the SDK loader",
    async (field, value) => {
      mocks.entry[field] = value;
      await expect(runVerification()).rejects.toThrow(
        "does not match the current Iroha source tree",
      );
      expect(mocks.inspect).not.toHaveBeenCalled();
      expect(mocks.load).not.toHaveBeenCalled();
    },
  );

  it("still rejects an invalid ABI or checksum after matching the source", async () => {
    mocks.inspect.mockReturnValue({
      shouldBuild: true,
      reason: "checksum mismatch",
    });
    await expect(runVerification()).rejects.toThrow("checksum mismatch");
    expect(mocks.load).not.toHaveBeenCalled();
  });
});
