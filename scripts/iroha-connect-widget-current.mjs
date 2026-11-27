import { existsSync, lstatSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const defaultProjectRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
);

export const IROHA_CONNECT_WIDGET_SAKURA_ENTRY = "@iroha/connect-widget/sakura";

/**
 * The SORA Nexus sakura layer is shared with every IrohaConnect app through
 * `@iroha/connect-widget`, which ships beside the SDK in the sibling Iroha
 * checkout. The wallet renders that checkout's current source; it never keeps
 * its own copy of the animation.
 */
export const resolveCurrentIrohaConnectWidgetRoot = ({
  projectRoot = defaultProjectRoot,
} = {}) => {
  const widgetRoot = resolve(
    projectRoot,
    "../iroha/javascript/iroha_connect_widget",
  );
  if (!existsSync(resolve(widgetRoot, "src", "sakura-element.js"))) {
    throw new Error(
      `The current @iroha/connect-widget sakura layer is unavailable at ${widgetRoot}.`,
    );
  }
  const widgetRootStat = lstatSync(widgetRoot);
  if (
    !widgetRootStat.isDirectory() ||
    widgetRootStat.isSymbolicLink() ||
    realpathSync(widgetRoot) !== widgetRoot
  ) {
    throw new Error(
      `The current @iroha/connect-widget root must be the real sibling directory at ${widgetRoot}.`,
    );
  }
  return widgetRoot;
};

export const buildIrohaConnectWidgetAliases = (widgetRoot) => [
  {
    find: IROHA_CONNECT_WIDGET_SAKURA_ENTRY,
    replacement: resolve(widgetRoot, "src", "sakura-element.js"),
  },
];
