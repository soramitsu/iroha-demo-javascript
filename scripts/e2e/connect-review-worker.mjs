// Node-side stand-in for the wallet's transaction review worker
// (dist/main/connectTransactionReviewWorker.mjs), for the harnesses that load
// wallet modules through Vite SSR against the current sibling SDK
// (scripts/iroha-sdk-current.mjs).
//
// The worker thread runs the production worker core
// (electron/connectTransactionReviewWorkerCore.ts) and therefore the
// production reviewer, the SDK's `reviewTransactionPayload`. Unlike the
// packaged entry it does not install the wallet's provenance-checked native
// binding first (that installer accepts only the built bundle and electron/
// layouts). The SDK's review decodes natively, so the SDK's own loader
// resolves and verifies its binding (IROHA_JS_NATIVE_DIR or the SDK's native
// directory); without one every review is refused.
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
  const { buildIrohaSdkAliases } = await import("../iroha-sdk-current.mjs");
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
