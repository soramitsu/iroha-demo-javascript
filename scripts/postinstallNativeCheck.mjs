import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, posix } from "node:path";

const NATIVE_MODULE_FILENAME = "iroha_js_host.node";
const CHECKSUM_FILENAME = "iroha_js_host.checksums.json";
const SHA256_PATTERN = /^[0-9a-f]{64}$/u;
const GIT_REVISION_PATTERN = /^[0-9a-f]{40}$/u;
const PE_DOS_HEADER_BYTES = 64;
const REQUIRED_NATIVE_BUILD_PROVENANCE_VERSION = 4;
const REQUIRED_NATIVE_BUILD_EXECUTION_POLICY = "trusted-local-cargo-v1";
const REQUIRED_NATIVE_EXPORTS = [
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
];
const REQUIRED_CONNECT_NORITO_BRIDGE_ABI_VERSION = 34;
const REQUIRED_SECURE_PRIVATE_FILE_ABI_VERSION = 1;

const defaultLoadNativeModule = (nativeModulePath) => {
  const require = createRequire(import.meta.url);
  return require(nativeModulePath);
};

const isPlainObject = (value) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const hasExactFields = (value, fields) => {
  if (!isPlainObject(value)) return false;
  const actual = Object.keys(value).sort();
  const expected = [...fields].sort();
  return (
    actual.length === expected.length &&
    actual.every((field, index) => field === expected[index])
  );
};

// Current SDK native.js provenance v4 binds Darwin artifacts to this exact
// build identity in addition to the reviewed source and signing-independent hash.
const validMacosBuildIdentity = (identity) => {
  if (
    !hasExactFields(identity, [
      "sdk_root",
      "sdk_version",
      "sdk_settings_sha256",
      "deployment_target",
      "clang_path",
      "clang_version",
      "linker_path",
      "linker_version",
    ])
  ) {
    return false;
  }
  const version = /^\d+(?:\.\d+){1,2}$/u;
  return (
    [identity.sdk_root, identity.clang_path, identity.linker_path].every(
      (value) =>
        typeof value === "string" &&
        posix.isAbsolute(value) &&
        posix.normalize(value) === value,
    ) &&
    typeof identity.sdk_version === "string" &&
    version.test(identity.sdk_version) &&
    typeof identity.sdk_settings_sha256 === "string" &&
    SHA256_PATTERN.test(identity.sdk_settings_sha256) &&
    typeof identity.deployment_target === "string" &&
    version.test(identity.deployment_target) &&
    typeof identity.clang_version === "string" &&
    identity.clang_version.startsWith("Apple clang version ") &&
    typeof identity.linker_version === "string" &&
    identity.linker_version.startsWith("@(#)PROGRAM:ld PROJECT:ld-")
  );
};

const isRegularNonSymbolicLink = (path) => {
  try {
    const stat = lstatSync(path);
    return stat.isFile() && !stat.isSymbolicLink();
  } catch {
    return false;
  }
};

export const resolveNativeProvenanceRequirement = (
  environment = process.env,
) => {
  if (environment.IROHA_JS_NATIVE_BUILD_PROFILE !== "release") {
    return null;
  }
  const sourceGitRevision = environment.IROHA_JS_NATIVE_SOURCE_GIT_REVISION;
  if (
    typeof sourceGitRevision !== "string" ||
    !GIT_REVISION_PATTERN.test(sourceGitRevision)
  ) {
    throw new Error(
      "IROHA_JS_NATIVE_SOURCE_GIT_REVISION must be an explicit 40-character lowercase Git SHA when IROHA_JS_NATIVE_BUILD_PROFILE=release",
    );
  }
  return Object.freeze({
    cargoProfile: "release",
    sourceGitRevision,
    sourceTreeClean: true,
  });
};

const describeReleaseProvenanceFailure = (
  checksumEntry,
  platformKey,
  provenanceRequirement,
) => {
  if (provenanceRequirement === null) {
    return null;
  }
  if (
    !isPlainObject(provenanceRequirement) ||
    provenanceRequirement.cargoProfile !== "release" ||
    typeof provenanceRequirement.sourceGitRevision !== "string" ||
    !GIT_REVISION_PATTERN.test(provenanceRequirement.sourceGitRevision) ||
    provenanceRequirement.sourceTreeClean !== true
  ) {
    return "release native provenance requirement is malformed";
  }
  if (!isPlainObject(checksumEntry)) {
    return `checksum entry for ${platformKey} is not a plain object`;
  }

  const allowedFields = new Set([
    "build_execution_policy",
    "build_provenance_version",
    "cargo_profile",
    "sha256",
    "source_git_revision",
    "source_tree_clean",
    "source_tree_sha256",
  ]);
  if (platformKey.startsWith("darwin-")) {
    allowedFields.add("macos_build");
    allowedFields.add("mach_o_signing_independent_sha256");
  } else if (platformKey.startsWith("win32-")) {
    allowedFields.add("pe_signing_independent_sha256");
    allowedFields.add("pe_unsigned_size");
  }
  const unknownFields = Object.keys(checksumEntry).filter(
    (field) => !allowedFields.has(field),
  );
  if (unknownFields.length > 0) {
    return `unknown checksum manifest fields for ${platformKey}: ${unknownFields.join(", ")}`;
  }

  const requiredProvenanceFields = [
    "build_execution_policy",
    "build_provenance_version",
    "cargo_profile",
    "source_git_revision",
    "source_tree_clean",
    "source_tree_sha256",
  ];
  if (platformKey.startsWith("darwin-")) {
    requiredProvenanceFields.push(
      "macos_build",
      "mach_o_signing_independent_sha256",
    );
  } else if (platformKey.startsWith("win32-")) {
    requiredProvenanceFields.push(
      "pe_signing_independent_sha256",
      "pe_unsigned_size",
    );
  }
  const missingProvenanceFields = requiredProvenanceFields.filter(
    (field) => !Object.hasOwn(checksumEntry, field),
  );
  if (missingProvenanceFields.length > 0) {
    return `missing release native provenance fields for ${platformKey}: ${missingProvenanceFields.join(", ")}`;
  }
  if (checksumEntry.cargo_profile !== "release") {
    return `native Cargo profile mismatch for ${platformKey}: expected release, observed ${String(
      checksumEntry.cargo_profile,
    )}`;
  }
  if (
    checksumEntry.build_provenance_version !==
    REQUIRED_NATIVE_BUILD_PROVENANCE_VERSION
  ) {
    return `native build provenance version mismatch for ${platformKey}: expected ${REQUIRED_NATIVE_BUILD_PROVENANCE_VERSION}, observed ${String(
      checksumEntry.build_provenance_version,
    )}`;
  }
  if (
    checksumEntry.build_execution_policy !==
    REQUIRED_NATIVE_BUILD_EXECUTION_POLICY
  ) {
    return `native build execution policy mismatch for ${platformKey}: expected ${REQUIRED_NATIVE_BUILD_EXECUTION_POLICY}, observed ${String(
      checksumEntry.build_execution_policy,
    )}`;
  }
  if (
    platformKey.startsWith("darwin-") &&
    !validMacosBuildIdentity(checksumEntry.macos_build)
  ) {
    return `macOS build identity is malformed for ${platformKey}`;
  }
  if (
    typeof checksumEntry.source_git_revision !== "string" ||
    !GIT_REVISION_PATTERN.test(checksumEntry.source_git_revision)
  ) {
    return `native source Git revision is malformed for ${platformKey}`;
  }
  if (
    checksumEntry.source_git_revision !==
    provenanceRequirement.sourceGitRevision
  ) {
    return `native source Git revision mismatch for ${platformKey}: expected ${provenanceRequirement.sourceGitRevision}, observed ${checksumEntry.source_git_revision}`;
  }
  if (checksumEntry.source_tree_clean !== true) {
    return `native source tree is not clean for ${platformKey}`;
  }
  if (
    typeof checksumEntry.source_tree_sha256 !== "string" ||
    !SHA256_PATTERN.test(checksumEntry.source_tree_sha256)
  ) {
    return `native source tree SHA-256 is malformed for ${platformKey}`;
  }
  if (
    typeof checksumEntry.sha256 !== "string" ||
    !SHA256_PATTERN.test(checksumEntry.sha256)
  ) {
    return `native SHA-256 is malformed for ${platformKey}`;
  }

  if (
    Object.hasOwn(checksumEntry, "mach_o_signing_independent_sha256") &&
    (typeof checksumEntry.mach_o_signing_independent_sha256 !== "string" ||
      !SHA256_PATTERN.test(checksumEntry.mach_o_signing_independent_sha256))
  ) {
    return `Mach-O signing-independent SHA-256 is malformed for ${platformKey}`;
  }
  const hasPeSigningHash = Object.hasOwn(
    checksumEntry,
    "pe_signing_independent_sha256",
  );
  const hasPeUnsignedSize = Object.hasOwn(checksumEntry, "pe_unsigned_size");
  if (
    hasPeSigningHash !== hasPeUnsignedSize ||
    (hasPeSigningHash &&
      (typeof checksumEntry.pe_signing_independent_sha256 !== "string" ||
        !SHA256_PATTERN.test(checksumEntry.pe_signing_independent_sha256) ||
        !Number.isSafeInteger(checksumEntry.pe_unsigned_size) ||
        checksumEntry.pe_unsigned_size < PE_DOS_HEADER_BYTES))
  ) {
    return `PE signing-independent provenance is malformed for ${platformKey}`;
  }
  return null;
};

const listMissingNativeExports = (nativeModule) =>
  REQUIRED_NATIVE_EXPORTS.filter(
    (exportName) =>
      !nativeModule ||
      typeof nativeModule !== "object" ||
      typeof nativeModule[exportName] !== "function",
  );

const describeNativeCompatibilityFailure = (nativeModule) => {
  let observedBridgeAbiVersion;
  try {
    observedBridgeAbiVersion = nativeModule.connectNoritoBridgeAbiVersion();
  } catch (error) {
    return `connectNoritoBridgeAbiVersion failed: ${
      error instanceof Error ? error.message : String(error)
    }`;
  }
  if (observedBridgeAbiVersion !== REQUIRED_CONNECT_NORITO_BRIDGE_ABI_VERSION) {
    return `connect Norito bridge ABI mismatch: expected ${REQUIRED_CONNECT_NORITO_BRIDGE_ABI_VERSION}, observed ${String(
      observedBridgeAbiVersion,
    )}`;
  }

  let observedSecurePrivateFileAbiVersion;
  try {
    observedSecurePrivateFileAbiVersion =
      nativeModule.securePrivateFileAbiVersion();
  } catch (error) {
    return `securePrivateFileAbiVersion failed: ${
      error instanceof Error ? error.message : String(error)
    }`;
  }
  if (
    observedSecurePrivateFileAbiVersion !==
    REQUIRED_SECURE_PRIVATE_FILE_ABI_VERSION
  ) {
    return `secure private-file ABI mismatch: expected ${REQUIRED_SECURE_PRIVATE_FILE_ABI_VERSION}, observed ${String(
      observedSecurePrivateFileAbiVersion,
    )}`;
  }
  return null;
};

export const resolveNativeBuildRequirement = (
  irohaPackagePath,
  platformKey = `${process.platform}-${process.arch}`,
  loadNativeModule = defaultLoadNativeModule,
  provenanceRequirement = null,
) => {
  const nativeModulePath = join(
    irohaPackagePath,
    "native",
    NATIVE_MODULE_FILENAME,
  );
  const checksumManifestPath = join(
    irohaPackagePath,
    "native",
    CHECKSUM_FILENAME,
  );

  if (!existsSync(nativeModulePath)) {
    return {
      shouldBuild: true,
      reason: "missing native binary",
      nativeModulePath,
      checksumManifestPath,
    };
  }
  if (!isRegularNonSymbolicLink(nativeModulePath)) {
    return {
      shouldBuild: true,
      reason: "native binary is not a regular non-symbolic-link file",
      nativeModulePath,
      checksumManifestPath,
    };
  }

  if (!existsSync(checksumManifestPath)) {
    return {
      shouldBuild: true,
      reason: "missing checksum manifest",
      nativeModulePath,
      checksumManifestPath,
    };
  }
  if (!isRegularNonSymbolicLink(checksumManifestPath)) {
    return {
      shouldBuild: true,
      reason: "checksum manifest is not a regular non-symbolic-link file",
      nativeModulePath,
      checksumManifestPath,
    };
  }

  let checksumManifest;
  let checksumManifestSource;
  try {
    checksumManifestSource = readFileSync(checksumManifestPath, "utf8");
    checksumManifest = JSON.parse(checksumManifestSource);
  } catch (error) {
    return {
      shouldBuild: true,
      reason: `unreadable checksum manifest: ${error instanceof Error ? error.message : String(error)}`,
      nativeModulePath,
      checksumManifestPath,
    };
  }

  if (
    !hasExactFields(checksumManifest, ["entries"]) ||
    !isPlainObject(checksumManifest.entries)
  ) {
    return {
      shouldBuild: true,
      reason: "checksum manifest must use the exact entries wrapper",
      nativeModulePath,
      checksumManifestPath,
    };
  }
  const checksumEntries = checksumManifest.entries;
  if (provenanceRequirement !== null) {
    if (!hasExactFields(checksumEntries, [platformKey])) {
      return {
        shouldBuild: true,
        reason: `release checksum manifest must contain only entries.${platformKey}`,
        nativeModulePath,
        checksumManifestPath,
      };
    }
    const canonicalManifest = `${JSON.stringify(
      { entries: { [platformKey]: checksumEntries[platformKey] } },
      null,
      2,
    )}\n`;
    if (checksumManifestSource !== canonicalManifest) {
      return {
        shouldBuild: true,
        reason: "release checksum manifest encoding is not canonical",
        nativeModulePath,
        checksumManifestPath,
      };
    }
  }
  const checksumEntry = checksumEntries?.[platformKey];
  const expectedSha256 = checksumEntry?.sha256;
  if (typeof expectedSha256 !== "string" || !expectedSha256.trim()) {
    return {
      shouldBuild: true,
      reason: `missing checksum entry for ${platformKey}`,
      nativeModulePath,
      checksumManifestPath,
    };
  }

  const provenanceFailure = describeReleaseProvenanceFailure(
    checksumEntry,
    platformKey,
    provenanceRequirement,
  );
  if (provenanceFailure !== null) {
    return {
      shouldBuild: true,
      reason: provenanceFailure,
      nativeModulePath,
      checksumManifestPath,
      expectedSha256,
    };
  }

  const actualSha256 = createHash("sha256")
    .update(readFileSync(nativeModulePath))
    .digest("hex");
  if (actualSha256 !== expectedSha256) {
    return {
      shouldBuild: true,
      reason: `checksum mismatch for ${platformKey}`,
      nativeModulePath,
      checksumManifestPath,
      expectedSha256,
      actualSha256,
    };
  }

  let nativeModule;
  try {
    nativeModule = loadNativeModule(nativeModulePath);
  } catch (error) {
    return {
      shouldBuild: true,
      reason: `native module failed to load: ${error instanceof Error ? error.message : String(error)}`,
      nativeModulePath,
      checksumManifestPath,
      expectedSha256,
      actualSha256,
    };
  }

  const missingExports = listMissingNativeExports(nativeModule);
  if (missingExports.length > 0) {
    return {
      shouldBuild: true,
      reason: `missing native exports: ${missingExports.join(", ")}`,
      nativeModulePath,
      checksumManifestPath,
      expectedSha256,
      actualSha256,
      missingExports,
    };
  }

  const compatibilityFailure = describeNativeCompatibilityFailure(nativeModule);
  if (compatibilityFailure !== null) {
    return {
      shouldBuild: true,
      reason: compatibilityFailure,
      nativeModulePath,
      checksumManifestPath,
      expectedSha256,
      actualSha256,
    };
  }

  return {
    shouldBuild: false,
    reason: "native binding is current",
    nativeModulePath,
    checksumManifestPath,
    expectedSha256,
    actualSha256,
  };
};
