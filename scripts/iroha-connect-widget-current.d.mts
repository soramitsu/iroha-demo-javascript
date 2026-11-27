export interface IrohaConnectWidgetAlias {
  find: string;
  replacement: string;
}

export interface IrohaConnectWidgetResolutionOptions {
  projectRoot?: string;
  env?: NodeJS.ProcessEnv;
}

export const IROHA_CONNECT_WIDGET_PACKAGE: "@iroha/connect-widget";

export const IROHA_CONNECT_WIDGET_SAKURA_ENTRY: "@iroha/connect-widget/sakura";

/** `javascript/iroha_connect_widget` of the reviewed `IROHA_ROOT`, or of the sibling `../iroha`. */
export function resolveCurrentIrohaConnectWidgetRoot(
  options?: IrohaConnectWidgetResolutionOptions,
): string;

export function buildIrohaConnectWidgetAliases(
  widgetRoot: string,
): IrohaConnectWidgetAlias[];
