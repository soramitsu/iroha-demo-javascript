import { appendFileSync, lstatSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  IROHA_NATIVE_RUST_TOOLCHAIN,
  resolveIrohaNativeBuildEnvironment,
} from "./iroha-native-build-environment.mjs";

const fail = (message) => {
  throw new Error(`Iroha native release environment: ${message}`);
};

const canonicalDirectory = (path, label) => {
  const resolved = resolve(path);
  const stat = lstatSync(resolved);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    fail(`${label} must be a real directory`);
  }
  return realpathSync(resolved);
};

const canonicalFile = (path, label) => {
  const resolved = resolve(path);
  const stat = lstatSync(resolved);
  if (!stat.isFile() || stat.isSymbolicLink()) {
    fail(`${label} must be a regular non-symbolic-link file`);
  }
  return realpathSync(resolved);
};

const [irohaRootInput] = process.argv.slice(2);
if (!irohaRootInput) fail("the Iroha repository root argument is required");

const irohaRoot = canonicalDirectory(irohaRootInput, "Iroha repository root");
const runnerTemp = canonicalDirectory(
  process.env.RUNNER_TEMP ?? "",
  "RUNNER_TEMP",
);
const githubEnv = canonicalFile(
  process.env.GITHUB_ENV ?? "",
  "GITHUB_ENV command file",
);
const environment = resolveIrohaNativeBuildEnvironment({
  irohaRoot,
  targetDirectory: join(runnerTemp, "iroha-js-native-target"),
});
const exportedKeys = [
  "CARGO_BUILD_JOBS",
  "CARGO_INCREMENTAL",
  "CARGO_NET_OFFLINE",
  "CARGO_TARGET_DIR",
  "IROHA_JS_CARGO_LOCKFILE_PATH",
  "IROHA_JS_CARGO_PATH",
  "NORITO_SKIP_BINDINGS_SYNC",
  "RUSTC",
  "RUSTDOC",
  // Present only for macOS builds, which the current SDK pins explicitly.
  ...(environment.MACOSX_DEPLOYMENT_TARGET === undefined
    ? []
    : ["MACOSX_DEPLOYMENT_TARGET"]),
];
for (const key of exportedKeys) {
  const value = environment[key];
  if (typeof value !== "string" || /[\r\n]/u.test(value)) {
    fail(`${key} is not a safe environment value`);
  }
  appendFileSync(githubEnv, `${key}=${value}\n`, { encoding: "utf8" });
}

console.info(
  `[iroha-native] configured release build with rustc ${IROHA_NATIVE_RUST_TOOLCHAIN} and the tracked Cargo.lock`,
);
