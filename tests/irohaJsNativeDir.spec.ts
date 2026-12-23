import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hasRequiredIrohaJsNativeExports,
  installGlobalIrohaJsNativeBinding,
  resolveIrohaJsNativeDir,
} from "../electron/irohaJsNativeDir";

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

describe("current iroha-js native binding boundary", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("accepts the exact first-release native export set", () => {
    expect(hasRequiredIrohaJsNativeExports(currentNativeModule())).toBe(true);
  });

  it.each(REQUIRED_EXPORTS)("rejects a binding missing %s", (exportName) => {
    const nativeModule = currentNativeModule();
    Reflect.deleteProperty(nativeModule, exportName);
    expect(hasRequiredIrohaJsNativeExports(nativeModule)).toBe(false);
  });

  it.each([33, 35, "34", null])(
    "rejects Connect Norito ABI %j",
    (abiVersion) => {
      const nativeModule = currentNativeModule();
      nativeModule.connectNoritoBridgeAbiVersion = () => abiVersion as number;
      expect(hasRequiredIrohaJsNativeExports(nativeModule)).toBe(false);
    },
  );

  it.each([0, 2, "1", null])(
    "rejects secure private-file ABI %j",
    (abiVersion) => {
      const nativeModule = currentNativeModule();
      nativeModule.securePrivateFileAbiVersion = () => abiVersion as number;
      expect(hasRequiredIrohaJsNativeExports(nativeModule)).toBe(false);
    },
  );

  it("resolves a current installed binding from the TypeScript layout", () => {
    const resolved = resolveIrohaJsNativeDir(
      "file:///Users/test/app/electron/preload.ts",
      (path) =>
        path ===
        "/Users/test/app/node_modules/@iroha/iroha-js/native/iroha_js_host.node",
      () => currentNativeModule(),
    );

    expect(resolved).toBe(
      "/Users/test/app/node_modules/@iroha/iroha-js/native",
    );
  });

  it.each(["main/index.mjs", "preload/preload.mjs"])(
    "loads the staged binding beside compiled %s",
    (entry) => {
      const expected = "/Users/test/app/dist/native/iroha_js_host.node";
      const resolved = resolveIrohaJsNativeDir(
        `file:///Users/test/app/dist/${entry}`,
        (path) => path === expected,
        () => currentNativeModule(),
      );

      expect(resolved).toBe("/Users/test/app/dist/native");
    },
  );

  it("does not substitute a linked binding for a missing compiled binding", () => {
    const visited: string[] = [];
    expect(
      resolveIrohaJsNativeDir(
        "file:///Users/test/app/dist/main/index.mjs",
        (path) => {
          visited.push(path);
          return path.includes("node_modules");
        },
        () => currentNativeModule(),
      ),
    ).toBeNull();
    expect(visited).toEqual(["/Users/test/app/dist/native/iroha_js_host.node"]);
  });

  it("does not probe parent projects or alternate module layouts", () => {
    const visited: string[] = [];
    expect(() =>
      resolveIrohaJsNativeDir(
        "file:///Users/test/app/custom/preload.mjs",
        (path) => {
          visited.push(path);
          return true;
        },
        () => currentNativeModule(),
      ),
    ).toThrow("unsupported module layout");
    expect(visited).toEqual([]);
  });

  it("uses only the fixed staged native path in packaged builds", () => {
    const staged =
      "/Applications/SORA Wallet.app/Contents/Resources/app.asar/dist/native";
    const snapshot = "/private/tmp/verified-native";
    const resolved = resolveIrohaJsNativeDir(
      "file:///Applications/SORA%20Wallet.app/Contents/Resources/app.asar/dist/main/index.mjs",
      (path) =>
        path === `${staged}/iroha_js_host.node` ||
        path === `${snapshot}/iroha_js_host.node`,
      () => currentNativeModule(),
      (nativeDir) => (nativeDir === staged ? snapshot : null),
    );

    expect(resolved).toBe(snapshot);
  });

  it("installs one verified binding into both SDK global slots", () => {
    vi.stubEnv("IROHA_JS_NATIVE_DIR", "/untrusted/override");
    const nativeModule = currentNativeModule();
    const globalTarget = {} as Record<string, unknown>;
    const installed = installGlobalIrohaJsNativeBinding(
      "file:///Users/test/app/electron/preload.ts",
      () => nativeModule,
      (path) =>
        path ===
        "/Users/test/app/node_modules/@iroha/iroha-js/native/iroha_js_host.node",
      undefined,
      globalTarget,
    );

    expect(installed).toBe(nativeModule);
    expect(process.env.IROHA_JS_NATIVE_DIR).toBe(
      "/Users/test/app/node_modules/@iroha/iroha-js/native",
    );
    expect(globalTarget.__IROHA_NATIVE_BINDING__).toBe(nativeModule);
    expect(globalTarget.__IROHA_NORITO_BINDING__).toBe(nativeModule);
  });
});
