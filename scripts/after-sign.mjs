import { lstatSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const AUTHENTICODE_STATUS_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "$signature = Get-AuthenticodeSignature -LiteralPath $env:SORA_WALLET_NATIVE_PATH",
  "if ($null -eq $signature -or $signature.Status.ToString() -cne 'Valid') { exit 1 }",
  "exit 0",
].join("; ");

const POWERSHELL_ENVIRONMENT_KEYS = [
  "SystemRoot",
  "WINDIR",
  "ComSpec",
  "PATHEXT",
  "PATH",
  "PSModulePath",
  "TEMP",
  "TMP",
];
const DEFAULT_MAC_PACKET_TUNNEL_BUNDLE_ID =
  "org.sora.wallet.demo.packet-tunnel";
const DEFAULT_MAC_APP_GROUP_ID = "group.org.sora.wallet.demo.vpn";
const DEFAULT_MAC_NETWORK_EXTENSION_ENTITLEMENT = "packet-tunnel-provider";

const requireRegularDirectory = (path, label, inspectPath) => {
  let stats;
  try {
    stats = inspectPath(path);
  } catch {
    throw new Error(`Signed macOS package is missing ${label}.`);
  }
  if (!stats.isDirectory?.() || stats.isSymbolicLink()) {
    throw new Error(`${label} must be a real, non-symlink directory.`);
  }
};

const runCodesign = (args, label, runProcess) => {
  const result = runProcess("/usr/bin/codesign", args, {
    encoding: "utf8",
    stdio: "pipe",
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(`Post-sign codesign verification failed for ${label}.`);
  }
  return `${result.stdout ?? ""}${result.stderr ?? ""}`;
};

const assertMacEntitlements = (path, label, required, runProcess) => {
  const entitlements = runCodesign(
    ["-d", "--entitlements", ":-", path],
    label,
    runProcess,
  );
  const missing = required.filter((value) => !entitlements.includes(value));
  if (missing.length > 0) {
    throw new Error(
      `${label} is missing post-sign entitlements: ${missing.join(", ")}.`,
    );
  }
};

export function verifyMacVpnPostSign(
  context,
  {
    environment = process.env,
    inspectPath = lstatSync,
    runProcess = spawnSync,
  } = {},
) {
  if (
    context.electronPlatformName !== "darwin" ||
    environment.HAS_MAC_SIGNING !== "true"
  ) {
    return;
  }

  const productFilename = context.packager?.appInfo?.productFilename;
  if (typeof productFilename !== "string" || !productFilename.trim()) {
    throw new Error("Signed macOS package product filename is unavailable.");
  }
  const packetTunnelBundleId =
    environment.SORANET_VPN_PACKET_TUNNEL_BUNDLE_ID?.trim() ||
    DEFAULT_MAC_PACKET_TUNNEL_BUNDLE_ID;
  const appGroupId =
    environment.SORANET_VPN_APP_GROUP_ID?.trim() || DEFAULT_MAC_APP_GROUP_ID;
  const networkExtensionEntitlement =
    environment.APPLE_VPN_NETWORK_EXTENSION_ENTITLEMENT?.trim() ||
    DEFAULT_MAC_NETWORK_EXTENSION_ENTITLEMENT;
  const appPath = join(context.appOutDir, `${productFilename}.app`);
  const helperPath = join(
    appPath,
    "Contents",
    "Helpers",
    "SoraVpnController.app",
  );
  const systemExtensionPath = join(
    helperPath,
    "Contents",
    "Library",
    "SystemExtensions",
    `${packetTunnelBundleId}.systemextension`,
  );

  requireRegularDirectory(helperPath, "the VPN helper app", inspectPath);
  requireRegularDirectory(
    systemExtensionPath,
    "the VPN system extension",
    inspectPath,
  );
  for (const [path, label] of [
    [helperPath, "macOS VPN helper app"],
    [systemExtensionPath, "macOS VPN system extension"],
  ]) {
    runCodesign(
      ["--verify", "--deep", "--strict", "--verbose=2", path],
      label,
      runProcess,
    );
  }
  assertMacEntitlements(
    helperPath,
    "macOS VPN helper app",
    [
      "com.apple.developer.system-extension.install",
      "com.apple.developer.networking.networkextension",
      appGroupId,
      networkExtensionEntitlement,
    ],
    runProcess,
  );
  assertMacEntitlements(
    systemExtensionPath,
    "macOS VPN system extension",
    [
      "com.apple.developer.networking.networkextension",
      appGroupId,
      networkExtensionEntitlement,
    ],
    runProcess,
  );
}

export function verifyWindowsNativeAuthenticode(
  context,
  {
    environment = process.env,
    inspectPath = lstatSync,
    runProcess = spawnSync,
  } = {},
) {
  if (
    context.electronPlatformName !== "win32" ||
    environment.HAS_WIN_SIGNING !== "true"
  ) {
    return;
  }

  const nativePath = join(
    context.appOutDir,
    "resources",
    "app.asar.unpacked",
    "dist",
    "native",
    "iroha_js_host.node",
  );

  let nativeStats;
  try {
    nativeStats = inspectPath(nativePath);
  } catch {
    throw new Error(
      "Signed Windows package is missing the staged Iroha native binding.",
    );
  }
  if (!nativeStats.isFile() || nativeStats.isSymbolicLink()) {
    throw new Error(
      "The staged Iroha native binding must be a regular, non-symlink file.",
    );
  }

  const powershellEnvironment = {
    SORA_WALLET_NATIVE_PATH: nativePath,
  };
  for (const requestedKey of POWERSHELL_ENVIRONMENT_KEYS) {
    const sourceKey = Object.keys(environment).find(
      (candidate) =>
        candidate.toLocaleLowerCase("en-US") ===
        requestedKey.toLocaleLowerCase("en-US"),
    );
    if (sourceKey && typeof environment[sourceKey] === "string") {
      powershellEnvironment[sourceKey] = environment[sourceKey];
    }
  }

  const result = runProcess(
    "powershell.exe",
    [
      "-NoLogo",
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      AUTHENTICODE_STATUS_SCRIPT,
    ],
    {
      env: powershellEnvironment,
      stdio: "ignore",
      windowsHide: true,
    },
  );
  if (result.error || result.status !== 0) {
    throw new Error(
      "The staged Iroha native binding does not have a valid Authenticode signature.",
    );
  }
}

export function verifySignedPackage(context, dependencies) {
  verifyWindowsNativeAuthenticode(context, dependencies);
  verifyMacVpnPostSign(context, dependencies);
}

export default verifySignedPackage;
