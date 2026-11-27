import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

// Must equal the channel pinned by the sibling Iroha rust-toolchain.toml.
export const IROHA_NATIVE_RUST_TOOLCHAIN = "1.99.1";
// The current SDK native build requires an explicit macOS deployment target;
// Electron 39 itself requires macOS 12 or later.
export const IROHA_NATIVE_MACOS_DEPLOYMENT_TARGET = "12.0";

const fail = (message) => {
  throw new Error(`Iroha native build environment: ${message}`);
};

const canonicalDirectory = (path, label, { create = false } = {}) => {
  const resolved = resolve(path);
  if (create) mkdirSync(resolved, { mode: 0o700, recursive: true });
  const stat = lstatSync(resolved);
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    fail(`${label} must be a real non-symbolic-link directory`);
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

const resolveToolchainExecutable = (executable, runProcess) => {
  const rustup = process.platform === "win32" ? "rustup.exe" : "rustup";
  const result = runProcess(
    rustup,
    ["which", "--toolchain", IROHA_NATIVE_RUST_TOOLCHAIN, executable],
    { encoding: "utf8", windowsHide: true },
  );
  if (result.error || result.status !== 0) {
    fail(
      `rustup could not resolve ${executable} for ${IROHA_NATIVE_RUST_TOOLCHAIN}`,
    );
  }
  const path = String(result.stdout ?? "").trim();
  const canonical = canonicalFile(path, executable);
  const actual = basename(canonical).toLowerCase();
  if (actual !== executable && actual !== `${executable}.exe`) {
    fail(`${executable} resolved to an unexpected executable`);
  }
  return canonical;
};

export const withoutCargoProfileOverrides = (environment) =>
  Object.fromEntries(
    Object.entries(environment).filter(
      ([key]) => !key.toUpperCase().startsWith("CARGO_PROFILE_"),
    ),
  );

// The current SDK native build rejects any RUSTC_BOOTSTRAP, inherited or not.
const inheritedNativeBuildEnvironment = (environment) =>
  Object.fromEntries(
    Object.entries(withoutCargoProfileOverrides(environment)).filter(
      ([key]) => key.toUpperCase() !== "RUSTC_BOOTSTRAP",
    ),
  );

export const defaultIrohaNativeTargetDirectory = (
  irohaRoot,
  { temporaryDirectory = tmpdir() } = {},
) => {
  const canonicalRoot = canonicalDirectory(irohaRoot, "Iroha repository root");
  const canonicalTemporaryRoot = canonicalDirectory(
    temporaryDirectory,
    "temporary directory",
  );
  const sourceKey = createHash("sha256")
    .update(canonicalRoot)
    .digest("hex")
    .slice(0, 16);
  return join(
    canonicalTemporaryRoot,
    `iroha-js-native-${sourceKey}-${process.platform}-${process.arch}`,
  );
};

export const resolveIrohaNativeBuildEnvironment = ({
  irohaRoot: irohaRootInput,
  targetDirectory,
  baseEnvironment = process.env,
  runProcess = spawnSync,
}) => {
  const irohaRoot = canonicalDirectory(irohaRootInput, "Iroha repository root");
  const cargoLock = canonicalFile(
    join(irohaRoot, "Cargo.lock"),
    "tracked Iroha Cargo.lock",
  );
  const canonicalTarget = canonicalDirectory(
    targetDirectory,
    "native Cargo target directory",
    { create: true },
  );
  const cargo = resolveToolchainExecutable("cargo", runProcess);
  const rustc = resolveToolchainExecutable("rustc", runProcess);
  const rustdoc = resolveToolchainExecutable("rustdoc", runProcess);
  const version = runProcess(rustc, ["--version"], {
    encoding: "utf8",
    windowsHide: true,
  });
  if (
    version.error ||
    version.status !== 0 ||
    !String(version.stdout ?? "").startsWith(
      `rustc ${IROHA_NATIVE_RUST_TOOLCHAIN} `,
    )
  ) {
    fail(
      `the exact rustc ${IROHA_NATIVE_RUST_TOOLCHAIN} toolchain is required`,
    );
  }

  return {
    ...inheritedNativeBuildEnvironment(baseEnvironment),
    CARGO_BUILD_JOBS: "1",
    CARGO_INCREMENTAL: "0",
    CARGO_NET_OFFLINE: "true",
    CARGO_TARGET_DIR: canonicalTarget,
    IROHA_JS_CARGO_LOCKFILE_PATH: cargoLock,
    IROHA_JS_CARGO_PATH: cargo,
    NORITO_SKIP_BINDINGS_SYNC: "1",
    RUSTC: rustc,
    RUSTDOC: rustdoc,
    ...(process.platform === "darwin"
      ? { MACOSX_DEPLOYMENT_TARGET: IROHA_NATIVE_MACOS_DEPLOYMENT_TARGET }
      : {}),
  };
};
