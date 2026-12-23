import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  materializeRequiredPackagedIrohaJsNativeSnapshot,
  releaseMaterializedPackagedIrohaJsNativeSnapshot,
} from "./irohaJsNativeProvenance";

const NATIVE_MODULE_FILENAME = "iroha_js_host.node";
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
] as const;
const REQUIRED_CONNECT_NORITO_BRIDGE_ABI_VERSION = 34;
export const REQUIRED_SECURE_PRIVATE_FILE_ABI_VERSION = 1;

const hasOwn = (value: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

type NativeModuleLike = Record<string, unknown>;
type FileExists = (path: string) => boolean;
type LoadNativeModule = (
  moduleUrl: string,
  nativeModulePath: string,
) => unknown;
type MaterializePackagedNativeSnapshot = (nativeDir: string) => string | null;
type NativeGlobalTarget = object;

interface NativeCandidate {
  nativeDir: string;
  packaged: boolean;
}

const provenanceVerifiedPackagedNativeBindings = new WeakSet<object>();
const installedIrohaJsNativeBindings = new WeakSet<object>();
const IROHA_NATIVE_GLOBAL_SLOTS = [
  "__IROHA_NATIVE_BINDING__",
  "__IROHA_NORITO_BINDING__",
] as const;

type IrohaNativeGlobalSlot = (typeof IROHA_NATIVE_GLOBAL_SLOTS)[number];

const ownDataDescriptor = (
  target: NativeGlobalTarget,
  slot: IrohaNativeGlobalSlot,
): PropertyDescriptor | undefined => {
  const descriptor = Object.getOwnPropertyDescriptor(target, slot);
  if (descriptor !== undefined && !("value" in descriptor)) {
    throw new Error(
      "A native binding global slot must be an own data property without accessors.",
    );
  }
  return descriptor;
};

const readConsistentInstalledBinding = (
  target: NativeGlobalTarget,
): NativeModuleLike | null => {
  const values = IROHA_NATIVE_GLOBAL_SLOTS.map((slot) => {
    const descriptor = ownDataDescriptor(target, slot);
    return descriptor !== undefined && "value" in descriptor
      ? descriptor.value
      : undefined;
  }).filter((value) => value !== undefined);
  if (
    values.length === 0 ||
    values.some((value) => value !== values[0]) ||
    typeof values[0] !== "object" ||
    values[0] === null ||
    !installedIrohaJsNativeBindings.has(values[0])
  ) {
    return null;
  }
  return values[0] as NativeModuleLike;
};

export const getInstalledIrohaJsNativeBinding = (
  globalTarget: NativeGlobalTarget = globalThis,
): NativeModuleLike | null => readConsistentInstalledBinding(globalTarget);

const isPackagedElectronModuleUrl = (moduleUrl: string): boolean =>
  /(?:^|[\\/])[^\\/]+\.asar(?:[\\/]|$)/u.test(fileURLToPath(moduleUrl));

const defaultLoadNativeModule: LoadNativeModule = (
  moduleUrl,
  nativeModulePath,
) => {
  const require = createRequire(moduleUrl);
  return require(nativeModulePath);
};

export const hasRequiredIrohaJsNativeExports = (
  nativeModule: unknown,
): nativeModule is NativeModuleLike => {
  if (typeof nativeModule !== "object" || nativeModule === null) {
    return false;
  }
  const typedNativeModule = nativeModule as NativeModuleLike;
  if (
    !REQUIRED_NATIVE_EXPORTS.every(
      (exportName) =>
        hasOwn(typedNativeModule, exportName) &&
        typeof typedNativeModule[exportName] === "function",
    )
  ) {
    return false;
  }
  try {
    const bridgeAbiVersion = (
      typedNativeModule.connectNoritoBridgeAbiVersion as () => unknown
    )();
    if (bridgeAbiVersion !== REQUIRED_CONNECT_NORITO_BRIDGE_ABI_VERSION) {
      return false;
    }
    const securePrivateFileAbiVersion = (
      typedNativeModule.securePrivateFileAbiVersion as () => unknown
    )();
    if (
      securePrivateFileAbiVersion !== REQUIRED_SECURE_PRIVATE_FILE_ABI_VERSION
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

const resolveExactNativeCandidate = (moduleUrl: string): NativeCandidate => {
  const baseDir = dirname(fileURLToPath(moduleUrl));
  if (isPackagedElectronModuleUrl(moduleUrl)) {
    return {
      nativeDir: resolve(baseDir, "..", "native"),
      packaged: true,
    };
  }

  const directoryName = basename(baseDir);
  const parentName = basename(dirname(baseDir));
  if (
    parentName === "dist" &&
    (directoryName === "main" || directoryName === "preload")
  ) {
    return { nativeDir: resolve(baseDir, "..", "native"), packaged: false };
  }
  const projectRoot =
    directoryName === "electron" ? resolve(baseDir, "..") : null;
  if (projectRoot === null) {
    throw new Error(
      "The Iroha native binding loader is running from an unsupported module layout.",
    );
  }
  return {
    nativeDir: resolve(
      projectRoot,
      "node_modules",
      "@iroha",
      "iroha-js",
      "native",
    ),
    packaged: false,
  };
};

const isCompatibleNativeDir = (
  moduleUrl: string,
  nativeDir: string,
  fileExists: FileExists,
  loadNativeModule: LoadNativeModule,
): boolean => {
  const nativeModulePath = join(nativeDir, NATIVE_MODULE_FILENAME);
  if (!fileExists(nativeModulePath)) {
    return false;
  }
  try {
    return hasRequiredIrohaJsNativeExports(
      loadNativeModule(moduleUrl, nativeModulePath),
    );
  } catch {
    return false;
  }
};

export const resolveIrohaJsNativeDir = (
  moduleUrl: string,
  fileExists: FileExists = existsSync,
  loadNativeModule: LoadNativeModule = defaultLoadNativeModule,
  materializePackagedNativeSnapshot: MaterializePackagedNativeSnapshot = materializeRequiredPackagedIrohaJsNativeSnapshot,
): string | null => {
  const candidate = resolveExactNativeCandidate(moduleUrl);
  const nativeModulePath = join(candidate.nativeDir, NATIVE_MODULE_FILENAME);
  if (!fileExists(nativeModulePath)) {
    return null;
  }
  let loadNativeDir = candidate.nativeDir;
  if (candidate.packaged) {
    const snapshotDir = materializePackagedNativeSnapshot(candidate.nativeDir);
    if (snapshotDir === null) return null;
    loadNativeDir = snapshotDir;
  }
  const compatible = isCompatibleNativeDir(
    moduleUrl,
    loadNativeDir,
    fileExists,
    loadNativeModule,
  );
  if (compatible) {
    return loadNativeDir;
  }
  releaseMaterializedPackagedIrohaJsNativeSnapshot(loadNativeDir);
  return null;
};

export const loadIrohaJsNativeBinding = (
  moduleUrl: string,
  loadNativeModule: LoadNativeModule = defaultLoadNativeModule,
  fileExists: FileExists = existsSync,
  materializePackagedNativeSnapshot: MaterializePackagedNativeSnapshot = materializeRequiredPackagedIrohaJsNativeSnapshot,
): NativeModuleLike => {
  const nativeDir = resolveIrohaJsNativeDir(
    moduleUrl,
    fileExists,
    loadNativeModule,
    materializePackagedNativeSnapshot,
  );
  if (!nativeDir) {
    throw new Error(
      "The current Iroha native binding is required. Run npm run build in this wallet to build and stage its verified native binding.",
    );
  }

  try {
    const nativeModule = loadNativeModule(
      moduleUrl,
      join(nativeDir, NATIVE_MODULE_FILENAME),
    );
    if (!hasRequiredIrohaJsNativeExports(nativeModule)) {
      throw new Error(
        "The @iroha/iroha-js native binding is stale or incomplete; rebuild ../iroha/javascript/iroha_js before signing transactions.",
      );
    }
    return nativeModule;
  } finally {
    releaseMaterializedPackagedIrohaJsNativeSnapshot(nativeDir);
  }
};

export const installGlobalIrohaJsNativeBinding = (
  moduleUrl: string,
  loadNativeModule: LoadNativeModule = defaultLoadNativeModule,
  fileExists: FileExists = existsSync,
  materializePackagedNativeSnapshot: MaterializePackagedNativeSnapshot = materializeRequiredPackagedIrohaJsNativeSnapshot,
  globalTarget: NativeGlobalTarget = globalThis,
): NativeModuleLike => {
  const packagedRuntime = isPackagedElectronModuleUrl(moduleUrl);
  const descriptors = IROHA_NATIVE_GLOBAL_SLOTS.map((slot) => ({
    slot,
    descriptor: ownDataDescriptor(globalTarget, slot),
  }));
  const prePopulatedBindings = descriptors
    .map(({ descriptor }) =>
      descriptor !== undefined && "value" in descriptor
        ? descriptor.value
        : undefined,
    )
    .filter((value) => value !== undefined);

  if (
    prePopulatedBindings.length > 1 &&
    prePopulatedBindings.some((value) => value !== prePopulatedBindings[0])
  ) {
    throw new Error(
      "The Iroha native and Norito global binding slots must reference the same module.",
    );
  }
  if (packagedRuntime) {
    for (const { descriptor } of descriptors) {
      if (
        descriptor !== undefined &&
        descriptor.value === undefined &&
        descriptor.configurable === false
      ) {
        throw new Error(
          "A packaged Electron application cannot seal a pre-populated native binding slot.",
        );
      }
    }
    for (const prePopulatedBinding of prePopulatedBindings) {
      if (
        typeof prePopulatedBinding !== "object" ||
        prePopulatedBinding === null ||
        !provenanceVerifiedPackagedNativeBindings.has(prePopulatedBinding)
      ) {
        throw new Error(
          "A packaged Electron application cannot trust a pre-populated native binding without provenance verification.",
        );
      }
    }
  }

  const defineNativeBindingSlots = (nativeModule: NativeModuleLike): void => {
    for (const slot of IROHA_NATIVE_GLOBAL_SLOTS) {
      const current = Object.getOwnPropertyDescriptor(globalTarget, slot);
      if (
        current !== undefined &&
        "value" in current &&
        current.value === nativeModule &&
        current.configurable === !packagedRuntime &&
        current.writable === !packagedRuntime &&
        current.enumerable === false
      ) {
        continue;
      }
      Object.defineProperty(globalTarget, slot, {
        configurable: !packagedRuntime,
        enumerable: false,
        value: nativeModule,
        writable: !packagedRuntime,
      });
    }
  };

  const existingBinding = readConsistentInstalledBinding(globalTarget);
  if (
    existingBinding !== null &&
    hasRequiredIrohaJsNativeExports(existingBinding)
  ) {
    if (packagedRuntime) Object.freeze(existingBinding);
    defineNativeBindingSlots(existingBinding);
    return existingBinding;
  }
  const nativeModule = loadIrohaJsNativeBinding(
    moduleUrl,
    loadNativeModule,
    fileExists,
    materializePackagedNativeSnapshot,
  );
  // Current SDK entrypoints use their verified native loader, not wallet
  // globals. Direct it to the same exact staged pair checked above.
  process.env.IROHA_JS_NATIVE_DIR =
    resolveExactNativeCandidate(moduleUrl).nativeDir;
  if (packagedRuntime) {
    Object.freeze(nativeModule);
    provenanceVerifiedPackagedNativeBindings.add(nativeModule);
  }
  installedIrohaJsNativeBindings.add(nativeModule);
  defineNativeBindingSlots(nativeModule);
  return nativeModule;
};
