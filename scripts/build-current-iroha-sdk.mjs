import { spawnSync } from "node:child_process";
import { join } from "node:path";

import {
  resolveCurrentIrohaSdkRoot,
  resolveCurrentIrohaSdkSourceRoot,
} from "./iroha-sdk-current.mjs";

const sdkRoot = resolveCurrentIrohaSdkSourceRoot();
const buildScript = join(sdkRoot, "scripts", "build-dist.mjs");
const result = spawnSync(process.execPath, [buildScript], {
  cwd: sdkRoot,
  env: process.env,
  stdio: "inherit",
  windowsHide: true,
});

if (result.error) {
  throw result.error;
}
if (result.status !== 0) {
  throw new Error(
    `The current linked @iroha/iroha-js distribution build exited with status ${result.status ?? "unknown"}.`,
  );
}

resolveCurrentIrohaSdkRoot();
