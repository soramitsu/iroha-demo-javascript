import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

import {
  verifyMacVpnPostSign,
  verifyWindowsNativeAuthenticode,
  type AfterSignRunProcess,
} from "../scripts/after-sign.mjs";

const windowsContext = {
  electronPlatformName: "win32",
  appOutDir: "C:\\release\\win-unpacked",
};

const regularFileStats = {
  isFile: () => true,
  isSymbolicLink: () => false,
};
const regularDirectoryStats = {
  isDirectory: () => true,
  isSymbolicLink: () => false,
};

describe("Windows native post-sign verification", () => {
  it("does nothing unless this is a signed Windows package", () => {
    const inspectPath = vi.fn();
    const runProcess = vi.fn();

    verifyWindowsNativeAuthenticode(
      { ...windowsContext, electronPlatformName: "darwin" },
      {
        environment: { HAS_WIN_SIGNING: "true" },
        inspectPath,
        runProcess,
      },
    );
    verifyWindowsNativeAuthenticode(windowsContext, {
      environment: { HAS_WIN_SIGNING: "false" },
      inspectPath,
      runProcess,
    });

    expect(inspectPath).not.toHaveBeenCalled();
    expect(runProcess).not.toHaveBeenCalled();
  });

  it("fails when the packaged native binding is missing", () => {
    expect(() =>
      verifyWindowsNativeAuthenticode(windowsContext, {
        environment: { HAS_WIN_SIGNING: "true" },
        inspectPath: () => {
          throw new Error("missing");
        },
        runProcess: vi.fn(),
      }),
    ).toThrow("missing the staged Iroha native binding");
  });

  it.each([
    {
      name: "directory",
      stats: { isFile: () => false, isSymbolicLink: () => false },
    },
    {
      name: "symlink",
      stats: { isFile: () => true, isSymbolicLink: () => true },
    },
  ])("rejects a $name at the native binding path", ({ stats }) => {
    expect(() =>
      verifyWindowsNativeAuthenticode(windowsContext, {
        environment: { HAS_WIN_SIGNING: "true" },
        inspectPath: () => stats,
        runProcess: vi.fn(),
      }),
    ).toThrow("must be a regular, non-symlink file");
  });

  it("accepts only a successful PowerShell Authenticode check", () => {
    const inspectPath = vi.fn(() => regularFileStats);
    const runProcess = vi.fn<AfterSignRunProcess>(() => ({ status: 0 }));

    verifyWindowsNativeAuthenticode(windowsContext, {
      environment: {
        HAS_WIN_SIGNING: "true",
        Path: "C:\\Windows\\System32",
        WIN_CSC_KEY_PASSWORD: "must-not-be-forwarded",
      },
      inspectPath,
      runProcess,
    });

    const expectedNativePath = join(
      windowsContext.appOutDir,
      "resources",
      "app.asar.unpacked",
      "dist",
      "native",
      "iroha_js_host.node",
    );
    expect(inspectPath).toHaveBeenCalledWith(expectedNativePath);
    expect(runProcess).toHaveBeenCalledOnce();
    const firstCall = runProcess.mock.calls[0];
    if (!firstCall) {
      throw new Error("Expected the Authenticode process invocation.");
    }
    const [command, args, options] = firstCall;
    expect(command).toBe("powershell.exe");
    expect(args).toContain("-NoProfile");
    expect(args.at(-1)).toContain("Get-AuthenticodeSignature");
    expect(args.at(-1)).toContain("'Valid'");
    expect(args.at(-1)).not.toContain(expectedNativePath);
    expect(options).toMatchObject({
      env: {
        Path: "C:\\Windows\\System32",
        SORA_WALLET_NATIVE_PATH: expectedNativePath,
      },
      stdio: "ignore",
      windowsHide: true,
    });
    expect(options.env).not.toHaveProperty("WIN_CSC_KEY_PASSWORD");
  });

  it("fails closed when Authenticode status is not Valid", () => {
    expect(() =>
      verifyWindowsNativeAuthenticode(windowsContext, {
        environment: { HAS_WIN_SIGNING: "true" },
        inspectPath: () => regularFileStats,
        runProcess: () => ({ status: 1 }),
      }),
    ).toThrow("does not have a valid Authenticode signature");
  });
});

describe("macOS VPN post-sign verification", () => {
  const macContext = {
    electronPlatformName: "darwin",
    appOutDir: "/release/mac",
    packager: { appInfo: { productFilename: "SORA Wallet" } },
  };
  const signedEntitlements = [
    "com.apple.developer.system-extension.install",
    "com.apple.developer.networking.networkextension",
    "group.org.sora.wallet.demo.vpn",
    "packet-tunnel-provider",
  ].join("\n");

  it("does nothing unless this is a signed macOS package", () => {
    const inspectPath = vi.fn();
    const runProcess = vi.fn();

    verifyMacVpnPostSign(macContext, {
      environment: { HAS_MAC_SIGNING: "false" },
      inspectPath,
      runProcess,
    });

    expect(inspectPath).not.toHaveBeenCalled();
    expect(runProcess).not.toHaveBeenCalled();
  });

  it("verifies the copied helper and system extension after app signing", () => {
    const inspectPath = vi.fn<(path: string) => typeof regularDirectoryStats>(
      () => regularDirectoryStats,
    );
    const runProcess = vi.fn<AfterSignRunProcess>((_command, args) => ({
      status: 0,
      stdout: args.includes("--entitlements") ? signedEntitlements : "",
    }));

    verifyMacVpnPostSign(macContext, {
      environment: { HAS_MAC_SIGNING: "true" },
      inspectPath,
      runProcess,
    });

    const helperPath = join(
      macContext.appOutDir,
      "SORA Wallet.app",
      "Contents",
      "Helpers",
      "SoraVpnController.app",
    );
    const systemExtensionPath = join(
      helperPath,
      "Contents",
      "Library",
      "SystemExtensions",
      "org.sora.wallet.demo.packet-tunnel.systemextension",
    );
    expect(inspectPath.mock.calls.map(([path]) => path)).toEqual([
      helperPath,
      systemExtensionPath,
    ]);
    expect(runProcess).toHaveBeenCalledTimes(4);
    expect(runProcess.mock.calls[0]?.[1]).toEqual([
      "--verify",
      "--deep",
      "--strict",
      "--verbose=2",
      helperPath,
    ]);
    expect(runProcess.mock.calls[2]?.[1]).toEqual([
      "-d",
      "--entitlements",
      ":-",
      helperPath,
    ]);
  });

  it("fails when post-sign entitlements were stripped", () => {
    expect(() =>
      verifyMacVpnPostSign(macContext, {
        environment: { HAS_MAC_SIGNING: "true" },
        inspectPath: () => regularDirectoryStats,
        runProcess: (_command, args) => ({
          status: 0,
          stdout: args.includes("--entitlements")
            ? "com.apple.developer.networking.networkextension"
            : "",
        }),
      }),
    ).toThrow("missing post-sign entitlements");
  });
});

describe("electron-builder Windows signing boundary", () => {
  it("signs native modules and advertises only built x64 artifacts", () => {
    const config = readFileSync(
      resolve(process.cwd(), "electron-builder.yml"),
      "utf8",
    );
    const winStart = config.indexOf("\nwin:\n");
    const winEnd = config.indexOf("\nnsis:\n", winStart);
    expect(winStart).toBeGreaterThanOrEqual(0);
    expect(winEnd).toBeGreaterThan(winStart);

    const winConfig = config.slice(winStart, winEnd);
    expect(config).toMatch(/^afterSign: scripts\/after-sign\.mjs$/mu);
    expect(config).toMatch(
      /^asarUnpack:\n {2}- dist\/native\/iroha_js_host\.node$/mu,
    );
    expect(winConfig).toContain("signExts:");
    expect(winConfig).toContain("- .exe");
    expect(winConfig).toContain("- .node");
    expect(winConfig.match(/- x64/gu)).toHaveLength(2);
    expect(winConfig).not.toContain("arm64");
  });
});
