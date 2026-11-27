import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { defineConfig } from "vitest/config";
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

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const irohaSdkRoot = resolveCurrentIrohaSdkRoot({ projectRoot: __dirname });
const irohaConnectWidgetRoot = resolveCurrentIrohaConnectWidgetRoot({
  projectRoot: __dirname,
});
const irohaSourceGitRevision = resolveIrohaSourceGitRevision({
  sdkRoot: irohaSdkRoot,
});

export default defineConfig({
  define: {
    __IROHA_NATIVE_SOURCE_GIT_REVISION__: JSON.stringify(
      irohaSourceGitRevision,
    ),
  },
  plugins: [vue()],
  resolve: {
    alias: [
      {
        find: /^@\//u,
        replacement: `${resolve(__dirname, "src")}/`,
      },
      ...buildIrohaSdkAliases(irohaSdkRoot),
      ...buildIrohaConnectWidgetAliases(irohaConnectWidgetRoot),
    ],
  },
  test: {
    // Keep normal and coverage runs on the same native-SDK worker model.
    pool: "threads",
    // The SDK allows 60s to verify a dirty source tree on the first native call.
    // Keep that verification inside the test, with time for its assertions.
    testTimeout: 75_000,
    env: {
      IROHA_JS_NATIVE_DIR: resolve(__dirname, "dist/native"),
    },
    environment: "jsdom",
    fileParallelism: false,
    globals: true,
    globalSetup: ["./vitest.global-setup.ts"],
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      clean: true,
      enabled: process.env.VITEST_COVERAGE === "1",
      provider: "v8",
      reporter: ["text", "html", "lcov"],
    },
  },
});
