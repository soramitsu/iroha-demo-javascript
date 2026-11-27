import type { Stats } from "node:fs";

export type AfterSignContext = Readonly<{
  electronPlatformName?: string;
  appOutDir: string;
  packager?: Readonly<{
    appInfo?: Readonly<{ productFilename?: string }>;
  }>;
}>;

export type AfterSignProcessResult = Readonly<{
  error?: unknown;
  status: number | null;
  stdout?: string | Buffer;
  stderr?: string | Buffer;
}>;

export type AfterSignRunProcess = (
  command: string,
  args: readonly string[],
  options: Readonly<{
    encoding?: "utf8";
    env?: Readonly<Record<string, string>>;
    stdio: "ignore" | "pipe";
    windowsHide: true;
  }>,
) => AfterSignProcessResult;

export type AfterSignDependencies = Readonly<{
  environment?: NodeJS.ProcessEnv;
  inspectPath?: (
    path: string,
  ) => Pick<Stats, "isSymbolicLink"> &
    Partial<Pick<Stats, "isDirectory" | "isFile">>;
  runProcess?: AfterSignRunProcess;
}>;

export function verifyWindowsNativeAuthenticode(
  context: AfterSignContext,
  dependencies?: AfterSignDependencies,
): void;

export function verifyMacVpnPostSign(
  context: AfterSignContext,
  dependencies?: AfterSignDependencies,
): void;

export function verifySignedPackage(
  context: AfterSignContext,
  dependencies?: AfterSignDependencies,
): void;

export default verifySignedPackage;
