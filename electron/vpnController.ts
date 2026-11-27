import { access } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import { execFile } from "node:child_process";
import { isAbsolute, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import type { VpnExitClass } from "../src/types/iroha";
import { sanitizeErrorMessage } from "../src/utils/errorMessage";

const execFileAsync = promisify(execFile);

export type VpnControllerStatus = {
  installed: boolean;
  active: boolean;
  controllerKind: string | null;
  interfaceName: string | null;
  networkService: string | null;
  version: string | null;
  controllerPath: string | null;
  repairRequired: boolean;
  bytesIn: number;
  bytesOut: number;
  message: string;
};

export type VpnControllerConnectInput = {
  sessionId: string;
  relayEndpoint: string;
  exitClass: VpnExitClass;
  helperTicketHex: string;
  routePushes: string[];
  excludedRoutes: string[];
  dnsServers: string[];
  tunnelAddresses: string[];
  mtuBytes: number;
};

export interface VpnLocalController {
  refreshCapability(): Promise<VpnControllerStatus>;
  getStatus(): Promise<VpnControllerStatus>;
  connect(input: VpnControllerConnectInput): Promise<VpnControllerStatus>;
  disconnect(): Promise<VpnControllerStatus>;
  repair(): Promise<VpnControllerStatus>;
}

type ControllerCommand =
  | "install-check"
  | "status"
  | "connect"
  | "disconnect"
  | "repair";

type JsonControllerResponse = {
  installed?: boolean;
  active?: boolean;
  controller_kind?: string | null;
  interface_name?: string | null;
  network_service?: string | null;
  version?: string | null;
  controller_path?: string | null;
  repair_required?: boolean;
  bytes_in?: number;
  bytes_out?: number;
  message?: string;
};

const supportsNativeVpnController = (platform: string) =>
  platform === "darwin" || platform === "linux";

const defaultControllerBinaryName = () => "sora-vpn-controller";

const missingStatus = (
  platform: string,
  controllerPath: string | null,
): VpnControllerStatus => ({
  installed: false,
  active: false,
  controllerKind:
    platform === "darwin"
      ? "macos-network-extension"
      : platform === "linux"
        ? "linux-helperd"
        : null,
  interfaceName: null,
  networkService: null,
  version: null,
  controllerPath,
  repairRequired: false,
  bytesIn: 0,
  bytesOut: 0,
  message:
    platform === "darwin" || platform === "linux"
      ? "Bundled VPN controller is not installed. Build or package the platform controller first."
      : "Bundled VPN controller is unavailable on this platform; native tunnel control ships only on macOS and Linux.",
});

const normalizeNumber = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : 0;

export const hasRequiredMacVpnEntitlements = (entitlements: string) =>
  entitlements.includes("com.apple.developer.system-extension.install") &&
  entitlements.includes("com.apple.developer.networking.networkextension");

export const getMacVpnProvisioningMessage = (input: {
  entitlements: string;
  signatureDetails?: string;
}) => {
  const normalizedEntitlements = input.entitlements.trim();
  const normalizedSignatureDetails = String(
    input.signatureDetails ?? "",
  ).trim();
  const adHocOrUnsigned =
    /Signature=adhoc/i.test(normalizedSignatureDetails) ||
    /TeamIdentifier=not set/i.test(normalizedSignatureDetails);
  if (adHocOrUnsigned) {
    return "Bundled VPN helper is ad hoc-signed and cannot install the macOS VPN system extension. Rebuild the macOS helper app with Apple provisioning and the VPN capabilities enabled for its App ID.";
  }
  return hasRequiredMacVpnEntitlements(normalizedEntitlements)
    ? null
    : "Bundled VPN helper is missing Apple system-extension or NetworkExtension entitlements. Rebuild the macOS helper app with the VPN capabilities enabled for its App ID.";
};

const normalizeStatus = (
  platform: string,
  fallbackPath: string | null,
  payload: JsonControllerResponse,
): VpnControllerStatus => ({
  installed: Boolean(payload.installed),
  active: Boolean(payload.active),
  controllerKind:
    typeof payload.controller_kind === "string"
      ? payload.controller_kind
      : null,
  interfaceName:
    typeof payload.interface_name === "string" ? payload.interface_name : null,
  networkService:
    typeof payload.network_service === "string"
      ? payload.network_service
      : null,
  version: typeof payload.version === "string" ? payload.version : null,
  controllerPath:
    typeof payload.controller_path === "string"
      ? payload.controller_path
      : fallbackPath,
  repairRequired: Boolean(payload.repair_required),
  bytesIn: normalizeNumber(payload.bytes_in),
  bytesOut: normalizeNumber(payload.bytes_out),
  message:
    typeof payload.message === "string"
      ? payload.message
      : missingStatus(platform, fallbackPath).message,
});

const resolveCandidatePaths = (platform: string, env: NodeJS.ProcessEnv) => {
  if (!supportsNativeVpnController(platform)) {
    return [];
  }
  const explicit = env["SORANET_VPN_CONTROLLER"]?.trim();
  const binaryName = defaultControllerBinaryName();
  const candidates = [];
  if (explicit) {
    if (
      platform === "darwin" &&
      (!isAbsolute(explicit) ||
        !resolve(explicit).endsWith(
          `${sep}SoraVpnController.app${sep}Contents${sep}MacOS${sep}${binaryName}`,
        ))
    ) {
      throw new Error(
        "SORANET_VPN_CONTROLLER must point to the current SoraVpnController.app executable.",
      );
    }
    return [explicit];
  }
  const resourcesPath =
    "resourcesPath" in process &&
    typeof (process as NodeJS.Process & { resourcesPath?: string })
      .resourcesPath === "string"
      ? (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
      : null;
  if (resourcesPath) {
    if (platform === "darwin") {
      candidates.push(
        join(
          resourcesPath,
          "..",
          "Helpers",
          "SoraVpnController.app",
          "Contents",
          "MacOS",
          binaryName,
        ),
      );
    } else {
      candidates.push(join(resourcesPath, "vpn", binaryName));
    }
  }
  if (platform === "darwin") {
    candidates.push(
      join(
        process.cwd(),
        "dist-native",
        "vpn",
        platform,
        "SoraVpnController.app",
        "Contents",
        "MacOS",
        binaryName,
      ),
    );
  } else {
    candidates.push(
      join(process.cwd(), "dist-native", "vpn", platform, binaryName),
    );
  }
  return candidates;
};

const firstExistingPath = async (paths: string[]) => {
  for (const path of paths) {
    try {
      await access(path, fsConstants.X_OK);
      return path;
    } catch {
      continue;
    }
  }
  return null;
};

const resolveMacBundlePath = (controllerPath: string) => {
  const marker = "/Contents/MacOS/";
  const markerIndex = controllerPath.lastIndexOf(marker);
  return markerIndex >= 0
    ? controllerPath.slice(0, markerIndex)
    : controllerPath;
};

export class BundledVpnController implements VpnLocalController {
  private readonly platform: string;

  private readonly env: NodeJS.ProcessEnv;

  private controllerPath: string | null = null;

  private provisioningError: string | null = null;

  constructor(options?: { platform?: string; env?: NodeJS.ProcessEnv }) {
    this.platform = options?.platform ?? process.platform;
    this.env = options?.env ?? process.env;
  }

  async refreshCapability(): Promise<VpnControllerStatus> {
    this.controllerPath = await firstExistingPath(
      resolveCandidatePaths(this.platform, this.env),
    );
    if (!this.controllerPath) {
      return missingStatus(this.platform, null);
    }
    this.provisioningError = await this.validateMacProvisioning(
      this.controllerPath,
    );
    if (this.provisioningError) {
      return {
        ...missingStatus(this.platform, this.controllerPath),
        controllerPath: this.controllerPath,
        repairRequired: true,
        message: this.provisioningError,
      };
    }
    try {
      return await this.run("install-check");
    } catch (error) {
      return {
        ...missingStatus(this.platform, this.controllerPath),
        controllerPath: this.controllerPath,
        message: sanitizeErrorMessage(
          error instanceof Error ? error.message : String(error),
        ),
      };
    }
  }

  async getStatus(): Promise<VpnControllerStatus> {
    const controllerPath =
      this.controllerPath ??
      (await firstExistingPath(resolveCandidatePaths(this.platform, this.env)));
    this.controllerPath = controllerPath;
    if (!controllerPath) {
      return missingStatus(this.platform, null);
    }
    return this.run("status");
  }

  async connect(
    input: VpnControllerConnectInput,
  ): Promise<VpnControllerStatus> {
    if (!(await this.ensureInstalled())) {
      throw new Error(
        this.provisioningError ??
          missingStatus(this.platform, this.controllerPath).message,
      );
    }
    return this.run("connect", input);
  }

  async disconnect(): Promise<VpnControllerStatus> {
    if (!(await this.ensureInstalled())) {
      return missingStatus(this.platform, this.controllerPath);
    }
    return this.run("disconnect");
  }

  async repair(): Promise<VpnControllerStatus> {
    if (!(await this.ensureInstalled())) {
      return missingStatus(this.platform, this.controllerPath);
    }
    return this.run("repair");
  }

  private async ensureInstalled() {
    this.controllerPath ??= await firstExistingPath(
      resolveCandidatePaths(this.platform, this.env),
    );
    if (!this.controllerPath) {
      this.provisioningError = null;
      return false;
    }
    this.provisioningError = await this.validateMacProvisioning(
      this.controllerPath,
    );
    return this.provisioningError === null;
  }

  private async validateMacProvisioning(controllerPath: string) {
    if (this.platform !== "darwin") {
      return null;
    }
    try {
      const inspectPath = resolveMacBundlePath(controllerPath);
      const [
        { stdout: entitlementStdout, stderr: entitlementStderr },
        { stdout: signatureStdout, stderr: signatureStderr },
      ] = await Promise.all([
        execFileAsync("/usr/bin/codesign", [
          "-d",
          "--entitlements",
          ":-",
          inspectPath,
        ]),
        execFileAsync("/usr/bin/codesign", ["-dvv", inspectPath]),
      ]);
      return getMacVpnProvisioningMessage({
        entitlements: `${entitlementStdout ?? ""}${entitlementStderr ?? ""}`,
        signatureDetails: `${signatureStdout ?? ""}${signatureStderr ?? ""}`,
      });
    } catch (error) {
      return `Unable to verify the bundled macOS VPN helper provisioning: ${sanitizeErrorMessage(
        error instanceof Error ? error.message : String(error),
      )}`;
    }
  }

  private async run(command: ControllerCommand, payload?: unknown) {
    if (!(await this.ensureInstalled()) || !this.controllerPath) {
      return {
        ...missingStatus(this.platform, this.controllerPath),
        ...(this.provisioningError
          ? { repairRequired: true, message: this.provisioningError }
          : {}),
      };
    }
    const args = [command, "--json"];
    if (payload !== undefined) {
      args.push(JSON.stringify(payload));
    }
    const result = await execFileAsync(this.controllerPath, args, {
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
    });
    const parsed = JSON.parse(result.stdout || "{}") as JsonControllerResponse;
    return normalizeStatus(this.platform, this.controllerPath, parsed);
  }
}
