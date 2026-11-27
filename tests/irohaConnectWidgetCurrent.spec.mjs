import {
  mkdirSync,
  mkdtempSync,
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

describe("current IrohaConnect widget sakura layer", () => {
  it("selects the direct sibling widget and pins its sakura entry", () => {
    const widgetRoot = resolveCurrentIrohaConnectWidgetRoot({
      projectRoot: process.cwd(),
    });

    expect(widgetRoot).toBe(
      resolve(process.cwd(), "../iroha/javascript/iroha_connect_widget"),
    );
    expect(buildIrohaConnectWidgetAliases(widgetRoot)).toEqual([
      {
        find: "@iroha/connect-widget/sakura",
        replacement: resolve(widgetRoot, "src", "sakura-element.js"),
      },
    ]);
  });

  it("refuses a missing or linked widget checkout", () => {
    const workspace = realpathSync(
      mkdtempSync(resolve(tmpdir(), "iroha-connect-widget-current-")),
    );
    try {
      const projectRoot = resolve(workspace, "iroha-demo-javascript");
      mkdirSync(projectRoot);
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({ projectRoot }),
      ).toThrow(/sakura layer is unavailable/u);

      const elsewhere = resolve(workspace, "elsewhere");
      mkdirSync(resolve(elsewhere, "src"), { recursive: true });
      writeFileSync(
        resolve(elsewhere, "src", "sakura-element.js"),
        "export {};\n",
      );
      mkdirSync(resolve(workspace, "iroha", "javascript"), { recursive: true });
      symlinkSync(
        elsewhere,
        resolve(workspace, "iroha", "javascript", "iroha_connect_widget"),
        "dir",
      );
      expect(() =>
        resolveCurrentIrohaConnectWidgetRoot({ projectRoot }),
      ).toThrow(/real sibling directory/u);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });
});
