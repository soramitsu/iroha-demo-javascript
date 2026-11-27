import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

/** Admit only this wallet build's fixed native output against its exact sibling source. */
export const configureCurrentWalletNative = () => {
  const projectRoot = fileURLToPath(new URL("../", import.meta.url));
  const packageRoot = join(projectRoot, "dist");
  const nativeCheck = spawnSync(
    process.execPath,
    [join(projectRoot, "scripts/verify-current-iroha-native.mjs"), packageRoot],
    { cwd: projectRoot, encoding: "utf8" },
  );
  if (nativeCheck.error || nativeCheck.status !== 0) {
    throw new Error(
      "The wallet native binding is not verified for the current source. Run npm run build before this check.",
    );
  }
  process.env.IROHA_JS_NATIVE_DIR = join(packageRoot, "native");
};
