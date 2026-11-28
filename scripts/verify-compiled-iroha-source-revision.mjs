#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  resolveCurrentIrohaSdkRoot,
  resolveIrohaSourceGitRevision,
} from "./iroha-sdk-current.mjs";

const projectRoot = process.cwd();
const sdkRoot = resolveCurrentIrohaSdkRoot({ projectRoot, log: () => {} });
const expectedRevision = resolveIrohaSourceGitRevision({ sdkRoot });
const compiledEntries = [
  resolve(projectRoot, "dist/main/index.mjs"),
  resolve(projectRoot, "dist/main/connectTransactionReviewWorker.mjs"),
  resolve(projectRoot, "dist/preload/preload.mjs"),
];
const STATIC_LOCAL_IMPORT = /\b(?:from|import)\s*["'](\.\/[^"']+\.mjs)["']/gu;

/**
 * An entry and every chunk it statically imports from its own directory. The
 * main bundle has two entries (the process and the review worker), so the
 * code they share, the native source binding included, lives in a chunk
 * beside them.
 */
const staticModuleGraph = (entry) => {
  const graph = new Map();
  const pending = [entry];
  while (pending.length > 0) {
    const path = pending.pop();
    if (graph.has(path)) continue;
    if (!existsSync(path)) {
      throw new Error(`Compiled Electron module is missing: ${path}`);
    }
    const source = readFileSync(path, "utf8");
    graph.set(path, source);
    for (const [, specifier] of source.matchAll(STATIC_LOCAL_IMPORT)) {
      pending.push(resolve(dirname(path), specifier));
    }
  }
  return graph;
};

for (const entry of compiledEntries) {
  const graph = staticModuleGraph(entry);
  if (
    ![...graph.values()].some((source) => source.includes(expectedRevision))
  ) {
    throw new Error(
      `Compiled Electron entry does not bind the selected Iroha source revision: ${entry}`,
    );
  }
  for (const [path, source] of graph) {
    if (source.includes("__IROHA_NATIVE_SOURCE_GIT_REVISION__")) {
      throw new Error(
        `Compiled Electron module retains an unresolved Iroha source revision token: ${path}`,
      );
    }
  }
}

console.info(
  `[iroha-native] compiled main, review worker and preload bind source revision ${expectedRevision}`,
);
