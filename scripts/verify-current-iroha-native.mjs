#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { resolveCurrentIrohaSdkRoot } from "./iroha-sdk-current.mjs";
import {
  resolveNativeBuildRequirement,
  resolveNativeProvenanceRequirement,
} from "./postinstallNativeCheck.mjs";

const packageDirectory = process.argv[2];
if (!packageDirectory || process.argv.length !== 3) {
  throw new Error("Pass one staged Iroha package directory to verify.");
}
const packageRoot = resolve(packageDirectory);
// A clean binary from an older commit can pass the SDK loader. Check all
// source identity fields against the current sibling before loading any code.
const sdkRoot = resolveCurrentIrohaSdkRoot({ projectRoot: process.cwd() });
const sourceState = JSON.parse(
  execFileSync(
    process.execPath,
    [
      join(sdkRoot, "scripts", "read-native-build-source-state.mjs"),
      "--",
      resolve(sdkRoot, "../.."),
    ],
    { encoding: "utf8" },
  ),
);
const manifest = JSON.parse(
  readFileSync(
    join(packageRoot, "native", "iroha_js_host.checksums.json"),
    "utf8",
  ),
);
const entry = manifest.entries?.[`${process.platform}-${process.arch}`];
if (
  !entry ||
  !/^[0-9a-f]{40}$/u.test(sourceState.sourceGitRevision) ||
  typeof sourceState.sourceTreeClean !== "boolean" ||
  !/^[0-9a-f]{64}$/u.test(sourceState.sourceTreeSha256) ||
  entry.source_git_revision !== sourceState.sourceGitRevision ||
  entry.source_tree_clean !== sourceState.sourceTreeClean ||
  entry.source_tree_sha256 !== sourceState.sourceTreeSha256
) {
  throw new Error(
    "Native binding does not match the current Iroha source tree.",
  );
}
const result = resolveNativeBuildRequirement(
  packageRoot,
  undefined,
  undefined,
  resolveNativeProvenanceRequirement(process.env),
);
if (result.shouldBuild) {
  throw new Error(`Staged Iroha native binding is invalid: ${result.reason}.`);
}

// Exercise the same current SDK loader used by Electron. ABI/checksum checks
// alone do not prove that a dirty native build still matches the source tree.
process.env.IROHA_JS_NATIVE_DIR = join(packageRoot, "native");
const { supportedCryptoAlgorithms } = await import("@iroha/iroha-js");
supportedCryptoAlgorithms();
