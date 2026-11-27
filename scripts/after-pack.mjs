import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

export default async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") {
    return;
  }

  const appBundlePath = join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
  );
  const controllerAppSource = join(
    context.packager.projectDir,
    "dist-native",
    "vpn",
    "darwin",
    "SoraVpnController.app",
  );
  if (!existsSync(controllerAppSource)) {
    throw new Error(
      `Expected macOS VPN controller app at ${controllerAppSource}. Run npm run build:vpn:macos-controller first.`,
    );
  }

  const helpersDir = join(appBundlePath, "Contents", "Helpers");
  mkdirSync(helpersDir, { recursive: true });
  const controllerTarget = join(helpersDir, "SoraVpnController.app");
  cpSync(controllerAppSource, controllerTarget, { recursive: true });
}
