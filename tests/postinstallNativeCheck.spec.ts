import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

type NativeBuildRequirement = {
  shouldBuild: boolean;
  reason: string;
  missingExports?: string[];
};
type ResolveNativeBuildRequirement = (
  irohaPackagePath: string,
  platformKey?: string,
  loadNativeModule?: (nativeModulePath: string) => unknown,
  provenanceRequirement?: {
    cargoProfile: "release";
    sourceGitRevision: string;
    sourceTreeClean: true;
  },
) => NativeBuildRequirement;

const moduleUrl = pathToFileURL(
  resolve(process.cwd(), "scripts", "postinstallNativeCheck.mjs"),
).href;
const { resolveNativeBuildRequirement } = (await import(moduleUrl)) as {
  resolveNativeBuildRequirement: ResolveNativeBuildRequirement;
};

const REQUIRED_EXPORTS = [
  "supportedCryptoAlgorithms",
  "cryptoKeypair",
  "cryptoPublicKeyFromPrivate",
  "cryptoSign",
  "buildTransactionPayload",
  "signQuotedTransactionPayload",
  "noritoDecodeInstruction",
  "instructionJsonFromWirePair",
  "connectNoritoBridgeAbiVersion",
  "securePrivateFileAbiVersion",
  "securePrivateDirectoryEnsure",
  "securePrivateFileRead",
  "securePrivateFileWriteAtomic",
] as const;

const currentNativeModule = () => ({
  supportedCryptoAlgorithms() {},
  cryptoKeypair() {},
  cryptoPublicKeyFromPrivate() {},
  cryptoSign() {},
  buildTransactionPayload() {},
  signQuotedTransactionPayload() {},
  noritoDecodeInstruction() {},
  instructionJsonFromWirePair() {},
  connectNoritoBridgeAbiVersion() {
    return 34;
  },
  securePrivateFileAbiVersion() {
    return 1;
  },
  securePrivateDirectoryEnsure() {},
  securePrivateFileRead() {},
  securePrivateFileWriteAtomic() {},
});
const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const SOURCE_GIT_REVISION = "a".repeat(40);
const RELEASE_REQUIREMENT = {
  cargoProfile: "release" as const,
  sourceGitRevision: SOURCE_GIT_REVISION,
  sourceTreeClean: true as const,
};
const MACOS_BUILD = {
  sdk_root:
    "/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk",
  sdk_version: "27.2",
  sdk_settings_sha256: "b".repeat(64),
  deployment_target: "12.0",
  clang_path:
    "/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang",
  clang_version: "Apple clang version 21.0.0 (clang-2100.4.1.1)",
  linker_path:
    "/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/ld",
  linker_version: "@(#)PROGRAM:ld PROJECT:ld-27106.1",
};

const tempRoots: string[] = [];
const makePackage = (expectedSha256 = sha256("native-binary")) => {
  const root = mkdtempSync(join(tmpdir(), "iroha-postinstall-"));
  const nativeDir = join(root, "native");
  tempRoots.push(root);
  mkdirSync(nativeDir, { recursive: true });
  writeFileSync(join(nativeDir, "iroha_js_host.node"), "native-binary");
  writeFileSync(
    join(nativeDir, "iroha_js_host.checksums.json"),
    JSON.stringify({
      entries: { "darwin-arm64": { sha256: expectedSha256 } },
    }),
  );
  return root;
};

const makeReleasePackage = (
  platformKey = "darwin-arm64",
  overrides: Record<string, unknown> = {},
) => {
  const root = makePackage();
  const entry = {
    sha256: sha256("native-binary"),
    build_provenance_version: 4,
    build_execution_policy: "trusted-local-cargo-v1",
    cargo_profile: "release",
    source_git_revision: SOURCE_GIT_REVISION,
    source_tree_clean: true,
    source_tree_sha256: "c".repeat(64),
    ...(platformKey.startsWith("darwin-")
      ? {
          macos_build: MACOS_BUILD,
          mach_o_signing_independent_sha256: "d".repeat(64),
        }
      : platformKey.startsWith("win32-")
        ? {
            pe_signing_independent_sha256: "d".repeat(64),
            pe_unsigned_size: 512,
          }
        : {}),
    ...overrides,
  };
  writeFileSync(
    join(root, "native", "iroha_js_host.checksums.json"),
    `${JSON.stringify({ entries: { [platformKey]: entry } }, null, 2)}\n`,
  );
  return root;
};

afterEach(() => {
  for (const root of tempRoots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("current iroha-js postinstall native check", () => {
  it.each(["darwin-arm64", "linux-x64", "win32-x64"])(
    "accepts current v4 release provenance for %s",
    (platformKey) => {
      expect(
        resolveNativeBuildRequirement(
          makeReleasePackage(platformKey),
          platformKey,
          currentNativeModule,
          RELEASE_REQUIREMENT,
        ).shouldBuild,
      ).toBe(false);
    },
  );

  it.each([
    ["retired version", { build_provenance_version: 3 }],
    ["absent macOS identity", { macos_build: undefined }],
    ["incomplete macOS identity", { macos_build: {} }],
    [
      "extra macOS field",
      { macos_build: { ...MACOS_BUILD, unexpected: true } },
    ],
    [
      "relative SDK path",
      { macos_build: { ...MACOS_BUILD, sdk_root: "SDKs/MacOSX.sdk" } },
    ],
    [
      "noncanonical compiler path",
      { macos_build: { ...MACOS_BUILD, clang_path: "/usr/../bin/clang" } },
    ],
    [
      "invalid SDK hash",
      { macos_build: { ...MACOS_BUILD, sdk_settings_sha256: "invalid" } },
    ],
    [
      "invalid deployment target",
      { macos_build: { ...MACOS_BUILD, deployment_target: "12" } },
    ],
    [
      "non-Apple compiler",
      {
        macos_build: { ...MACOS_BUILD, clang_version: "clang version 21.0.0" },
      },
    ],
    [
      "invalid linker",
      { macos_build: { ...MACOS_BUILD, linker_version: "ld 27106.1" } },
    ],
  ])("rejects %s before loading a release binary", (_label, overrides) => {
    const load = vi.fn(currentNativeModule);
    expect(
      resolveNativeBuildRequirement(
        makeReleasePackage(
          "darwin-arm64",
          overrides as Record<string, unknown>,
        ),
        "darwin-arm64",
        load,
        RELEASE_REQUIREMENT,
      ).shouldBuild,
    ).toBe(true);
    expect(load).not.toHaveBeenCalled();
  });

  it("rejects macOS identity on a non-macOS artifact", () => {
    expect(
      resolveNativeBuildRequirement(
        makeReleasePackage("linux-x64", { macos_build: MACOS_BUILD }),
        "linux-x64",
        currentNativeModule,
        RELEASE_REQUIREMENT,
      ).shouldBuild,
    ).toBe(true);
  });

  it("requests a build when the native module is absent", () => {
    const root = mkdtempSync(join(tmpdir(), "iroha-postinstall-"));
    tempRoots.push(root);

    const result = resolveNativeBuildRequirement(root, "darwin-arm64");

    expect(result.shouldBuild).toBe(true);
    expect(result.reason).toContain("missing");
  });

  it("accepts matching native bytes with the current export set", () => {
    const result = resolveNativeBuildRequirement(
      makePackage(),
      "darwin-arm64",
      currentNativeModule,
    );

    expect(result).toMatchObject({
      shouldBuild: false,
      reason: "native binding is current",
    });
  });

  it("rejects the retired top-level checksum map", () => {
    const root = makePackage();
    writeFileSync(
      join(root, "native", "iroha_js_host.checksums.json"),
      JSON.stringify({ "darwin-arm64": { sha256: sha256("native-binary") } }),
    );

    const result = resolveNativeBuildRequirement(
      root,
      "darwin-arm64",
      currentNativeModule,
    );

    expect(result.shouldBuild).toBe(true);
    expect(result.reason).toBe(
      "checksum manifest must use the exact entries wrapper",
    );
  });

  it.each(REQUIRED_EXPORTS)("requests a build when %s is missing", (name) => {
    const nativeModule = currentNativeModule();
    Reflect.deleteProperty(nativeModule, name);

    const result = resolveNativeBuildRequirement(
      makePackage(),
      "darwin-arm64",
      () => nativeModule,
    );

    expect(result.shouldBuild).toBe(true);
    expect(result.missingExports).toContain(name);
  });

  it("requests a build for a foreign Connect Norito ABI", () => {
    const nativeModule = currentNativeModule();
    nativeModule.connectNoritoBridgeAbiVersion = () => 22;

    const result = resolveNativeBuildRequirement(
      makePackage(),
      "darwin-arm64",
      () => nativeModule,
    );

    expect(result.shouldBuild).toBe(true);
    expect(result.reason).toContain("connect Norito bridge ABI mismatch");
  });

  it("requests a build when the checksum does not match", () => {
    const result = resolveNativeBuildRequirement(
      makePackage(sha256("different-binary")),
      "darwin-arm64",
      currentNativeModule,
    );

    expect(result.shouldBuild).toBe(true);
    expect(result.reason).toContain("checksum mismatch");
  });
});
