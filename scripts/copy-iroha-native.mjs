#!/usr/bin/env node

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import {
  defaultIrohaNativeTargetDirectory,
  resolveIrohaNativeBuildEnvironment,
} from "./iroha-native-build-environment.mjs";
import { resolveNativeProvenanceRequirement } from "./postinstallNativeCheck.mjs";
import { resolveCurrentIrohaSdkRoot } from "./iroha-sdk-current.mjs";

const projectRoot = process.cwd();
const sdkRoot = resolveCurrentIrohaSdkRoot({ projectRoot });
const irohaRoot = resolve(sdkRoot, "../..");
let source = join(sdkRoot, "native");
const target = join(projectRoot, "dist", "native");
const npmExecPath = process.env.npm_execpath;
const npmCommand = npmExecPath
  ? process.execPath
  : process.platform === "win32"
    ? "cmd.exe"
    : "npm";
const npmBuildNativeArgs = npmExecPath
  ? [npmExecPath, "run", "build:native"]
  : process.platform === "win32"
    ? ["/d", "/s", "/c", "npm run build:native"]
    : ["run", "build:native"];
const nativeProvenanceRequirement = resolveNativeProvenanceRequirement(
  process.env,
);
// Verify exact current source before loading any candidate native code, then
// exercise its ABI, manifest and SDK loader in an isolated child process.
const verifyNativeBinding = (packageRoot) =>
  spawnSync(
    process.execPath,
    [
      join(projectRoot, "scripts", "verify-current-iroha-native.mjs"),
      packageRoot,
    ],
    { stdio: "inherit", env: process.env },
  );
// Reuse only the wallet's fixed output after the same exact-source, ABI and
// checksum checks. The sibling remains the sole SDK/source authority.
const stagedVerification = existsSync(
  join(target, "iroha_js_host.checksums.json"),
)
  ? verifyNativeBinding(dirname(target))
  : null;
const stagedIsCurrent =
  stagedVerification !== null &&
  !stagedVerification.error &&
  stagedVerification.status === 0;
let requirement;
if (stagedIsCurrent) {
  source = target;
  requirement = { shouldBuild: false };
} else {
  const verification = verifyNativeBinding(sdkRoot);
  requirement = {
    shouldBuild: Boolean(verification.error) || verification.status !== 0,
    reason: "current source/native verification rejected the sibling binding",
  };
}

if (requirement.shouldBuild) {
  if (nativeProvenanceRequirement !== null) {
    throw new Error(
      `Refusing to rebuild a release native binding from the installed package (${requirement.reason}). Build the reviewed sibling source and stage its verified native pair first.`,
    );
  }
  console.log(
    `Building @iroha/iroha-js native bindings before copy (${requirement.reason})...`,
  );
  const nativeBuildEnvironment = resolveIrohaNativeBuildEnvironment({
    irohaRoot,
    targetDirectory: defaultIrohaNativeTargetDirectory(irohaRoot),
  });
  // The SDK supports publishing its verified build to an explicit directory.
  // Keep generated native artifacts outside the active sibling checkout.
  const stageRoot = mkdtempSync(join(tmpdir(), "wallet-iroha-native-"));
  try {
    const result = spawnSync(npmCommand, npmBuildNativeArgs, {
      cwd: sdkRoot,
      stdio: "inherit",
      env: {
        ...nativeBuildEnvironment,
        IROHA_JS_NATIVE_DIR: join(stageRoot, "native"),
      },
    });
    if (result.error || result.status !== 0) {
      throw new Error(
        `Failed to build @iroha/iroha-js native binding before copy (status ${result.status ?? "unknown"}${result.error ? `; ${result.error.message}` : ""}).`,
      );
    }
    // A loaded .node DLL cannot be deleted on Windows. Probe in a process that
    // exits before staging cleanup, keeping the parent free of staged handles.
    const verification = verifyNativeBinding(stageRoot);
    if (verification.error || verification.status !== 0) {
      throw new Error(
        "Staged @iroha/iroha-js native binding verification failed.",
      );
    }
    mkdirSync(dirname(target), { recursive: true });
    rmSync(target, { recursive: true, force: true });
    cpSync(join(stageRoot, "native"), target, { recursive: true });
    source = target;
  } finally {
    rmSync(stageRoot, { recursive: true, force: true });
  }
}

if (!existsSync(source)) {
  throw new Error(`@iroha/iroha-js native directory is missing at ${source}`);
}

if (source !== target) {
  mkdirSync(dirname(target), { recursive: true });
  rmSync(target, { recursive: true, force: true });
  cpSync(source, target, { recursive: true });
}
console.log(`Copied @iroha/iroha-js native binding to ${target}`);
