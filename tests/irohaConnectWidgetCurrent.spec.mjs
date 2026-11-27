import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildIrohaConnectWidgetAliases,
  resolveCurrentIrohaConnectWidgetRoot,
} from "../scripts/iroha-connect-widget-current.mjs";

const SAKURA_EXPORT = {
  types: "./sakura.d.ts",
  import: "./src/sakura-element.js",
};

const writeWidget = (widgetRoot, manifest) => {
  mkdirSync(resolve(widgetRoot, "src"), { recursive: true });
  writeFileSync(
    resolve(widgetRoot, "src", "sakura-element.js"),
    "export {};\n",
  );
  writeFileSync(resolve(widgetRoot, "sakura.d.ts"), "export {};\n");
  writeFileSync(
    resolve(widgetRoot, "package.json"),
    JSON.stringify(
      manifest ?? {
        name: "@iroha/connect-widget",
        exports: { "./sakura": SAKURA_EXPORT },
      },
    ),
  );
};

const withWorkspace = (run) => {
  const workspace = realpathSync.native(
    mkdtempSync(resolve(tmpdir(), "iroha-connect-widget-current-")),
  );
  try {
    const projectRoot = resolve(workspace, "iroha-demo-javascript");
    mkdirSync(projectRoot);
    run({ workspace, projectRoot });
  } finally {
    rmSync(workspace, { recursive: true, force: true });
  }
};

describe("current IrohaConnect widget sakura layer", () => {
  it("selects the direct sibling widget and pins its sakura entry", () => {
    const widgetRoot = resolveCurrentIrohaConnectWidgetRoot({
      projectRoot: process.cwd(),
      env: {},
    });

    expect(widgetRoot).toBe(
      resolve(process.cwd(), "../iroha/javascript/iroha_connect_widget"),
    );
    const manifest = JSON.parse(
      readFileSync(resolve(widgetRoot, "package.json"), "utf8"),
    );
    expect(manifest.exports["./sakura"]).toEqual(SAKURA_EXPORT);
    expect(buildIrohaConnectWidgetAliases(widgetRoot)).toEqual([
      {
        find: "@iroha/connect-widget/sakura",
        replacement: resolve(widgetRoot, "src", "sakura-element.js"),
      },
    ]);
  });

  it("takes the widget from the reviewed IROHA_ROOT release source", () => {
    withWorkspace(({ workspace, projectRoot }) => {
      const releaseRoot = resolve(workspace, "reviewed-iroha");
      writeWidget(resolve(releaseRoot, "javascript", "iroha_connect_widget"));

      expect(
        resolveCurrentIrohaConnectWidgetRoot({
          projectRoot,
          env: { IROHA_ROOT: releaseRoot },
        }),
      ).toBe(resolve(releaseRoot, "javascript", "iroha_connect_widget"));
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({
          projectRoot,
          env: { IROHA_ROOT: "reviewed-iroha" },
        }),
      ).toThrow(/explicit absolute path/u);
    });
  });

  it("refuses a missing or linked widget checkout", () => {
    withWorkspace(({ workspace, projectRoot }) => {
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({ projectRoot, env: {} }),
      ).toThrow(/sakura layer is unavailable/u);

      const elsewhere = resolve(workspace, "elsewhere");
      writeWidget(elsewhere);
      mkdirSync(resolve(workspace, "iroha", "javascript"), { recursive: true });
      symlinkSync(
        elsewhere,
        resolve(workspace, "iroha", "javascript", "iroha_connect_widget"),
        "dir",
      );
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({ projectRoot, env: {} }),
      ).toThrow(/real Iroha checkout directory/u);
    });
  });

  it("refuses a checkout whose package no longer exports that sakura entry", () => {
    withWorkspace(({ workspace, projectRoot }) => {
      const widgetRoot = resolve(
        workspace,
        "iroha",
        "javascript",
        "iroha_connect_widget",
      );
      writeWidget(widgetRoot, {
        name: "@iroha/connect-widget",
        exports: { "./sakura": { ...SAKURA_EXPORT, import: "./dist/x.js" } },
      });
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({ projectRoot, env: {} }),
      ).toThrow(/does not export the current sakura layer/u);

      writeWidget(widgetRoot, {
        name: "@example/sakura-copy",
        exports: { "./sakura": SAKURA_EXPORT },
      });
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({ projectRoot, env: {} }),
      ).toThrow(/does not export the current sakura layer/u);
    });
  });
});
