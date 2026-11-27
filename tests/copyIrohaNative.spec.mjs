import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { join } from "node:path";

const mocks = vi.hoisted(() => ({
  sdkRoot: "/reviewed/iroha/javascript/iroha_js",
  stageRoot: "/private/tmp/wallet-native-stage",
  cargoTarget: "/private/tmp/wallet-cargo-target",
  build: vi.fn(),
  inspect: vi.fn(),
  provenance: vi.fn(),
  copy: vi.fn(),
  remove: vi.fn(),
  mkdir: vi.fn(),
  stage: vi.fn(),
  exists: vi.fn(),
}));

vi.mock("node:child_process", () => ({
  default: { spawnSync: mocks.build },
  spawnSync: mocks.build,
}));
vi.mock("node:fs", () => {
  const api = {
    cpSync: mocks.copy,
    existsSync: mocks.exists,
    mkdirSync: mocks.mkdir,
    mkdtempSync: mocks.stage,
    rmSync: mocks.remove,
  };
  return { default: api, ...api };
});
vi.mock("../scripts/iroha-sdk-current.mjs", () => ({
  resolveCurrentIrohaSdkRoot: () => mocks.sdkRoot,
}));
vi.mock("../scripts/iroha-native-build-environment.mjs", () => ({
  defaultIrohaNativeTargetDirectory: () => mocks.cargoTarget,
  resolveIrohaNativeBuildEnvironment: ({ targetDirectory }) => ({
    CARGO_TARGET_DIR: targetDirectory,
  }),
}));
vi.mock("../scripts/postinstallNativeCheck.mjs", () => ({
  resolveNativeBuildRequirement: mocks.inspect,
  resolveNativeProvenanceRequirement: mocks.provenance,
}));

const runCopy = () => import("../scripts/copy-iroha-native.mjs");
const target = join(process.cwd(), "dist", "native");

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.build
    .mockReset()
    .mockReturnValueOnce({ status: 1 })
    .mockReturnValue({ status: 0 });
  mocks.exists
    .mockReset()
    .mockImplementation(
      (path) => path !== join(target, "iroha_js_host.checksums.json"),
    );
  mocks.inspect.mockReset();
  mocks.provenance.mockReset().mockReturnValue(null);
  mocks.stage.mockReset().mockReturnValue(mocks.stageRoot);
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  // Raw native inspection loads the module. Every candidate must go through
  // the child verifier's current-source check before that can happen.
  expect(mocks.inspect).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

describe("wallet native binding publication boundary", () => {
  it("reuses wallet output only after exact-current source and native verification", async () => {
    mocks.exists.mockReturnValue(true);
    mocks.build.mockReset().mockReturnValue({ status: 0 });
    await runCopy();
    expect(mocks.build).toHaveBeenCalledOnce();
    expect(mocks.build.mock.calls[0][1]).toEqual([
      join(process.cwd(), "scripts", "verify-current-iroha-native.mjs"),
      join(process.cwd(), "dist"),
    ]);
    expect(mocks.stage).not.toHaveBeenCalled();
    expect(mocks.copy).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("rebuilds stale wallet output before replacing it", async () => {
    mocks.exists.mockReturnValue(true);
    mocks.build.mockReturnValueOnce({ status: 1 });
    await runCopy();
    expect(mocks.build).toHaveBeenCalledTimes(4);
    expect(mocks.stage).toHaveBeenCalledOnce();
    expect(mocks.build.mock.invocationCallOrder[3]).toBeLessThan(
      mocks.copy.mock.invocationCallOrder[0],
    );
  });

  it("builds outside the sibling and checks the staged pair before replacing wallet output", async () => {
    await runCopy();
    expect(mocks.build).toHaveBeenCalledTimes(3);
    expect(mocks.build.mock.calls[0][1]).toEqual([
      join(process.cwd(), "scripts", "verify-current-iroha-native.mjs"),
      mocks.sdkRoot,
    ]);
    expect(mocks.build.mock.calls[1][2]).toMatchObject({
      cwd: mocks.sdkRoot,
      env: {
        CARGO_TARGET_DIR: mocks.cargoTarget,
        IROHA_JS_NATIVE_DIR: join(mocks.stageRoot, "native"),
      },
    });
    // The staged DLL is inspected in a child that exits before cleanup, never
    // required by this process (which would keep it locked on Windows).
    expect(mocks.build.mock.calls[2]).toEqual([
      process.execPath,
      [
        join(process.cwd(), "scripts", "verify-current-iroha-native.mjs"),
        mocks.stageRoot,
      ],
      { stdio: "inherit", env: process.env },
    ]);
    expect(mocks.copy).toHaveBeenCalledWith(
      join(mocks.stageRoot, "native"),
      target,
      { recursive: true },
    );
    expect(mocks.build.mock.invocationCallOrder[2]).toBeLessThan(
      mocks.copy.mock.invocationCallOrder[0],
    );
    expect(mocks.remove).toHaveBeenLastCalledWith(mocks.stageRoot, {
      recursive: true,
      force: true,
    });
    for (const operation of [mocks.copy, mocks.remove, mocks.mkdir]) {
      expect(
        operation.mock.calls.every(([path]) => !path.startsWith(mocks.sdkRoot)),
      ).toBe(true);
    }
  });

  it.each(["build failure", "invalid staged pair"])(
    "preserves wallet output on %s and cleans staging",
    async (failure) => {
      if (failure === "build failure") {
        mocks.build.mockReturnValueOnce({ status: 1 });
      } else {
        mocks.build
          .mockReturnValueOnce({ status: 0 })
          .mockReturnValueOnce({ status: 1 });
      }
      await expect(runCopy()).rejects.toThrow(
        failure === "build failure" ? "Failed to build" : "verification failed",
      );
      expect(mocks.build).toHaveBeenCalledTimes(
        failure === "build failure" ? 2 : 3,
      );
      expect(mocks.copy).not.toHaveBeenCalled();
      expect(mocks.remove).not.toHaveBeenCalledWith(target, expect.anything());
      expect(mocks.remove).toHaveBeenCalledWith(mocks.stageRoot, {
        recursive: true,
        force: true,
      });
    },
  );

  it("refuses to replace a required release-provenance failure by rebuilding", async () => {
    const requirement = {
      cargoProfile: "release",
      sourceGitRevision: "a".repeat(40),
      sourceTreeClean: true,
    };
    mocks.provenance.mockReturnValue(requirement);
    await expect(runCopy()).rejects.toThrow(
      "Refusing to rebuild a release native binding",
    );
    expect(mocks.build).toHaveBeenCalledOnce();
    expect(mocks.stage).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.copy).not.toHaveBeenCalled();
  });

  it("copies an already verified sibling binding without building or modifying the sibling", async () => {
    mocks.build.mockReset().mockReturnValue({ status: 0 });
    await runCopy();
    expect(mocks.build).toHaveBeenCalledTimes(1);
    expect(mocks.build.mock.calls[0][1]).toEqual([
      join(process.cwd(), "scripts", "verify-current-iroha-native.mjs"),
      mocks.sdkRoot,
    ]);
    expect(mocks.stage).not.toHaveBeenCalled();
    expect(mocks.copy).toHaveBeenCalledWith(
      join(mocks.sdkRoot, "native"),
      target,
      { recursive: true },
    );
    expect(mocks.remove).toHaveBeenCalledTimes(1);
    expect(mocks.remove).toHaveBeenCalledWith(target, {
      recursive: true,
      force: true,
    });
  });

  it("rebuilds an ABI-valid sibling binary rejected by the current SDK before publishing", async () => {
    await runCopy();
    expect(mocks.build).toHaveBeenCalledTimes(3);
    expect(mocks.build.mock.calls[1][2].env.IROHA_JS_NATIVE_DIR).toBe(
      join(mocks.stageRoot, "native"),
    );
    expect(mocks.copy).toHaveBeenCalledWith(
      join(mocks.stageRoot, "native"),
      target,
      { recursive: true },
    );
    expect(mocks.build.mock.invocationCallOrder[2]).toBeLessThan(
      mocks.copy.mock.invocationCallOrder[0],
    );
  });

  it("does not rebuild a release binary rejected by the current SDK", async () => {
    mocks.provenance.mockReturnValue({
      cargoProfile: "release",
      sourceGitRevision: "a".repeat(40),
      sourceTreeClean: true,
    });
    await expect(runCopy()).rejects.toThrow(
      "Refusing to rebuild a release native binding",
    );
    expect(mocks.build).toHaveBeenCalledTimes(1);
    expect(mocks.stage).not.toHaveBeenCalled();
    expect(mocks.copy).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
