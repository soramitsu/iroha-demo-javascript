import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import vue from "@vitejs/plugin-vue";
import {
  buildIrohaSdkAliases,
  resolveCurrentIrohaSdkRoot,
  resolveIrohaSourceGitRevision,
} from "./scripts/iroha-sdk-current.mjs";
import {
  buildIrohaConnectWidgetAliases,
  resolveCurrentIrohaConnectWidgetRoot,
} from "./scripts/iroha-connect-widget-current.mjs";

const projectRoot = process.cwd();
const resolveFromRoot = (...segments: string[]) =>
  resolve(projectRoot, ...segments);
const irohaSdkRoot = resolveCurrentIrohaSdkRoot({ projectRoot });
const irohaSourceGitRevision = resolveIrohaSourceGitRevision({
  sdkRoot: irohaSdkRoot,
});
const nativeSourceDefine = {
  __IROHA_NATIVE_SOURCE_GIT_REVISION__: JSON.stringify(irohaSourceGitRevision),
};
const sharedAliases = [
  {
    find: /^@\//u,
    replacement: `${resolveFromRoot("src")}/`,
  },
  // Pin every runtime entry to the byte-verified current distribution.
  ...buildIrohaSdkAliases(irohaSdkRoot),
];
const rendererAliases = [
  ...sharedAliases,
  {
    find: /^buffer$/u,
    replacement: resolveFromRoot("node_modules/buffer/index.js"),
  },
  // The sakura layer every SORA Nexus app shares, from the same checkout.
  ...buildIrohaConnectWidgetAliases(
    resolveCurrentIrohaConnectWidgetRoot({ projectRoot }),
  ),
];

export default defineConfig({
  main: {
    define: nativeSourceDefine,
    resolve: {
      alias: sharedAliases,
    },
    build: {
      outDir: "dist/main",
      lib: {
        entry: {
          index: resolveFromRoot("electron/main.ts"),
          // Worker thread for IrohaConnect transaction reviews.
          connectTransactionReviewWorker: resolveFromRoot(
            "electron/connectTransactionReviewWorker.ts",
          ),
        },
        formats: ["es"],
      },
      rollupOptions: {
        external: ["electron"],
        output: {
          entryFileNames: "[name].mjs",
          // Shared chunks stay beside the entries: native-binding lookup is
          // relative to the module that runs it.
          chunkFileNames: "[name]-[hash].mjs",
        },
      },
    },
  },
  preload: {
    define: nativeSourceDefine,
    resolve: {
      alias: sharedAliases,
    },
    plugins: [
      {
        name: "wallet-native-preload-resolution",
        enforce: "post",
        config(config) {
          // Electron-vite merges its browser arrays into ssr.resolve. Replace
          // them after that preset: this preload performs native signing.
          config.ssr = {
            ...config.ssr,
            resolve: {
              ...config.ssr?.resolve,
              conditions: ["node"],
              mainFields: ["module", "main"],
            },
          };
        },
      },
    ],
    build: {
      outDir: "dist/preload",
      rollupOptions: {
        input: resolveFromRoot("electron/preload.ts"),
      },
    },
  },
  renderer: {
    root: resolveFromRoot("src"),
    publicDir: resolveFromRoot("public"),
    build: {
      outDir: resolveFromRoot("dist/renderer"),
      rollupOptions: {
        input: resolveFromRoot("src/index.html"),
      },
    },
    resolve: {
      alias: rendererAliases,
    },
    plugins: [vue()],
    server: {
      port: 5173,
    },
  },
});
