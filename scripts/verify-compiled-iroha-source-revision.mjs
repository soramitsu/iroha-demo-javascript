#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  resolveCurrentIrohaSdkRoot,
  resolveIrohaSourceGitRevision,
} from "./iroha-sdk-current.mjs";

const projectRoot = process.cwd();
const sdkRoot = resolveCurrentIrohaSdkRoot({ projectRoot, log: () => {} });
const expectedRevision = resolveIrohaSourceGitRevision({ sdkRoot });
const compiledEntries = [
  resolve(projectRoot, "dist/main/index.mjs"),
  resolve(projectRoot, "dist/preload/preload.mjs"),
];

for (const path of compiledEntries) {
  const source = readFileSync(path, "utf8");
  if (!source.includes(expectedRevision)) {
    throw new Error(
      `Compiled Electron entry does not bind the selected Iroha source revision: ${path}`,
    );
  }
  if (source.includes("__IROHA_NATIVE_SOURCE_GIT_REVISION__")) {
    throw new Error(
      `Compiled Electron entry retains an unresolved Iroha source revision token: ${path}`,
    );
  }
}

console.info(
  `[iroha-native] compiled main and preload bind source revision ${expectedRevision}`,
);
