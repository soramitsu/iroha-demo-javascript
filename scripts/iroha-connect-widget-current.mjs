import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const defaultProjectRoot = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
);

export const IROHA_CONNECT_WIDGET_PACKAGE = "@iroha/connect-widget";
export const IROHA_CONNECT_WIDGET_SAKURA_ENTRY = "@iroha/connect-widget/sakura";
const WIDGET_RELATIVE_PATH = join("javascript", "iroha_connect_widget");
const SAKURA_EXPORT = Object.freeze({
  types: "./sakura.d.ts",
  import: "./src/sakura-element.js",
});

const isCanonical = (path, kind) => {
  try {
    const metadata = lstatSync(path);
    return (
      (kind === "directory" ? metadata.isDirectory() : metadata.isFile()) &&
      !metadata.isSymbolicLink() &&
      realpathSync.native(path) === path
    );
  } catch {
    return false;
  }
};

/**
 * The SORA Nexus sakura layer is shared with every IrohaConnect app through
 * `@iroha/connect-widget`, which ships beside the SDK in the Iroha checkout.
 * The wallet renders that checkout's current source and never keeps its own
 * copy of the animation. Reviewed release builds take the widget from the
 * same `IROHA_ROOT` source as the SDK; otherwise it is the sibling `../iroha`.
 */
export const resolveCurrentIrohaConnectWidgetRoot = ({
  projectRoot = defaultProjectRoot,
  env = process.env,
} = {}) => {
  const releaseRoot = String(env.IROHA_ROOT ?? "");
  if (releaseRoot && !isAbsolute(releaseRoot)) {
    throw new Error(
      "IROHA_ROOT must be an explicit absolute path for the @iroha/connect-widget sakura layer.",
    );
  }
  const irohaRoot = releaseRoot || resolve(projectRoot, "..", "iroha");
  const widgetRoot = resolve(irohaRoot, WIDGET_RELATIVE_PATH);
  const sakuraEntry = resolve(widgetRoot, SAKURA_EXPORT.import);
  try {
    lstatSync(sakuraEntry);
  } catch {
    throw new Error(
      `The current @iroha/connect-widget sakura layer is unavailable at ${widgetRoot}.`,
    );
  }
  if (!isCanonical(widgetRoot, "directory")) {
    throw new Error(
      `The current @iroha/connect-widget root must be the real Iroha checkout directory at ${widgetRoot}.`,
    );
  }
  let manifest;
  try {
    manifest = JSON.parse(
      readFileSync(resolve(widgetRoot, "package.json"), "utf8"),
    );
  } catch {
    manifest = null;
  }
  const sakuraExport = manifest?.exports?.["./sakura"];
  if (
    manifest?.name !== IROHA_CONNECT_WIDGET_PACKAGE ||
    sakuraExport?.types !== SAKURA_EXPORT.types ||
    sakuraExport?.import !== SAKURA_EXPORT.import ||
    !isCanonical(sakuraEntry, "file") ||
    !isCanonical(resolve(widgetRoot, SAKURA_EXPORT.types), "file")
  ) {
    throw new Error(
      `The @iroha/connect-widget package at ${widgetRoot} does not export the current sakura layer.`,
    );
  }
  return widgetRoot;
};

export const buildIrohaConnectWidgetAliases = (widgetRoot) => [
  {
    find: IROHA_CONNECT_WIDGET_SAKURA_ENTRY,
    replacement: resolve(widgetRoot, SAKURA_EXPORT.import),
  },
];
