// Node-side stand-in for the wallet's transaction review worker
// (dist/main/connectTransactionReviewWorker.cjs), for the harnesses that load
// wallet modules through Vite SSR with the SDK selected by IROHA_JS_SDK_ROOT.
//
// The worker thread runs the production worker core
// (electron/connectTransactionReviewWorkerCore.ts) and therefore the
// production reviewer. Unlike the packaged entry it does not install the
// wallet's provenance-checked native binding first: a harness SDK may not pass
// those gates, and the settlement inspector is pure JavaScript.
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  isMainThread,
  parentPort,
  Worker,
  workerData,
} from "node:worker_threads";

const WORKER_FILE = fileURLToPath(import.meta.url);
const MARKER = "iroha.wallet.harness-connect-review-worker.v1";

/** Start one review worker for `ConnectTransactionReviewRunner`. */
export const createHarnessConnectReviewWorker = ({
  repoRoot,
  sdkRoot,
  heapMb,
}) =>
  new Worker(WORKER_FILE, {
    workerData: { marker: MARKER, repoRoot, sdkRoot },
    resourceLimits: { maxOldGenerationSizeMb: heapMb },
  });

if (!isMainThread && workerData?.marker === MARKER) {
  const { repoRoot, sdkRoot } = workerData;
  const { createServer } = await import("vite");
  const { buildIrohaSdkAliases } = await import("../iroha-sdk-compat.mjs");
  const server = await createServer({
    root: repoRoot,
    configFile: false,
    logLevel: "error",
    appType: "custom",
    resolve: {
      alias: [
        { find: /^@\//u, replacement: `${join(repoRoot, "src")}/` },
        {
          find: /^@noble\/hashes\/webcrypto\.js$/u,
          replacement: join(
            repoRoot,
            "node_modules/@scure/bip39/node_modules/@noble/hashes/webcrypto.js",
          ),
        },
        ...buildIrohaSdkAliases(sdkRoot),
      ],
      dedupe: ["@noble/curves", "@noble/hashes"],
    },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const core = await server.ssrLoadModule(
    "/electron/connectTransactionReviewWorkerCore.ts",
  );
  core.runConnectTransactionReviewWorker(parentPort);
}
