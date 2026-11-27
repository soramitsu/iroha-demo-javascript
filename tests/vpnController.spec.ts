import {
  chmodSync,
  mkdtempSync,
  mkdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it, vi } from "vitest";
import {
  BundledVpnController,
  getMacVpnProvisioningMessage,
  hasRequiredMacVpnEntitlements,
} from "../electron/vpnController";

describe("BundledVpnController", () => {
  it("detects whether macOS VPN entitlements are present", () => {
    expect(
      hasRequiredMacVpnEntitlements(`
        <key>com.apple.developer.system-extension.install</key>
        <key>com.apple.developer.networking.networkextension</key>
      `),
    ).toBe(true);
    expect(
      hasRequiredMacVpnEntitlements(`
        <key>com.apple.security.app-sandbox</key>
      `),
    ).toBe(false);
  });

  it("requires exact Apple VPN entitlements for macOS provisioning", () => {
    expect(
      getMacVpnProvisioningMessage({
        entitlements: "",
        signatureDetails: `
          Signature=adhoc
          TeamIdentifier=not set
        `,
      }),
    ).toContain("ad hoc-signed");
    expect(
      getMacVpnProvisioningMessage({
        entitlements: `
          Executable=/tmp/SoraVpnController.app/Contents/MacOS/sora-vpn-controller
          warning: Specifying ':' in the path is deprecated and will not work in a future release
        `,
        signatureDetails: `
          TeamIdentifier=6A4BK72ZFV
          Signature=Apple Development
        `,
      }),
    ).toContain(
      "missing Apple system-extension or NetworkExtension entitlements",
    );
    expect(
      getMacVpnProvisioningMessage({
        entitlements: `
          <key>com.apple.security.app-sandbox</key>
        `,
      }),
    ).toContain(
      "missing Apple system-extension or NetworkExtension entitlements",
    );
    expect(
      getMacVpnProvisioningMessage({
        entitlements: `
          <key>com.apple.developer.system-extension.install</key>
          <key>com.apple.developer.networking.networkextension</key>
        `,
      }),
    ).toBeNull();
  });

  it("reports a missing controller cleanly when no bundled binary exists", async () => {
    const controller = new BundledVpnController({
      platform: "darwin",
      env: {
        SORANET_VPN_CONTROLLER:
          "/tmp/SoraVpnController.app/Contents/MacOS/sora-vpn-controller",
      },
    });

    const status = await controller.refreshCapability();

    expect(status.installed).toBe(false);
    expect(status.active).toBe(false);
    expect(status.controllerKind).toBe("macos-network-extension");
    expect(status.message).toContain("Bundled VPN controller is not installed");
  });

  it("keeps Windows native tunnel control fail-closed even if a binary is present", async () => {
    const tempRoot = mkdtempSync(join(tmpdir(), "vpn-controller-win32-"));
    const controllerPath = join(tempRoot, "sora-vpn-controller.exe");

    try {
      writeFileSync(
        controllerPath,
        `#!/bin/sh
printf '%s' '{"installed":true,"active":true,"controller_kind":"unsupported-windows-helper","repair_required":false,"bytes_in":1,"bytes_out":1,"message":"unexpected Windows controller execution"}'
`,
      );
      chmodSync(controllerPath, 0o755);
      const controller = new BundledVpnController({
        platform: "win32",
        env: { SORANET_VPN_CONTROLLER: controllerPath },
      });

      const status = await controller.refreshCapability();

      expect(status).toMatchObject({
        installed: false,
        active: false,
        controllerKind: null,
        controllerPath: null,
        repairRequired: false,
        bytesIn: 0,
        bytesOut: 0,
      });
      expect(status.message).toMatch(
        /only (?:on )?macOS and Linux|macOS and Linux only/iu,
      );
      await expect(
        controller.connect({
          sessionId: "session-1",
          relayEndpoint: "https://relay.example",
          exitClass: "standard",
          helperTicketHex: "ab",
          routePushes: ["0.0.0.0/0"],
          excludedRoutes: [],
          dnsServers: ["1.1.1.1"],
          tunnelAddresses: ["10.0.0.2/32"],
          mtuBytes: 1280,
        }),
      ).rejects.toThrow(/only (?:on )?macOS and Linux|macOS and Linux only/iu);
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("rejects a macOS override outside the current app layout", async () => {
    const controller = new BundledVpnController({
      platform: "darwin",
      env: {
        SORANET_VPN_CONTROLLER: "/tmp/sora-vpn-controller",
      },
    });

    await expect(controller.refreshCapability()).rejects.toThrow(
      "must point to the current SoraVpnController.app executable",
    );
  });

  it("selects only the macOS controller app wrapper when it is staged", async () => {
    const tempRoot = mkdtempSync(join(tmpdir(), "vpn-controller-"));
    const appControllerPath = join(
      tempRoot,
      "dist-native",
      "vpn",
      "darwin",
      "SoraVpnController.app",
      "Contents",
      "MacOS",
      "sora-vpn-controller",
    );
    const bundleControllerPath = join(
      tempRoot,
      "dist-native",
      "vpn",
      "darwin",
      "SoraVpnController.bundle",
      "Contents",
      "MacOS",
      "sora-vpn-controller",
    );

    const cwdSpy = vi
      .spyOn(process, "cwd")
      .mockReturnValue(realpathSync(tempRoot));
    try {
      mkdirSync(join(appControllerPath, ".."), { recursive: true });
      mkdirSync(join(bundleControllerPath, ".."), { recursive: true });
      writeFileSync(
        appControllerPath,
        `#!/bin/sh
printf '%s' '{"installed":true,"active":false,"controller_kind":"macos-network-extension","controller_path":"${appControllerPath}","version":"1.0.0","repair_required":false,"bytes_in":0,"bytes_out":0,"message":"ready"}'
`,
      );
      writeFileSync(
        bundleControllerPath,
        `#!/bin/sh
printf '%s' '{"installed":true,"active":false,"controller_kind":"macos-network-extension","controller_path":"${bundleControllerPath}","version":"0.9.0","repair_required":false,"bytes_in":0,"bytes_out":0,"message":"bundle"}'
`,
      );
      chmodSync(appControllerPath, 0o755);
      chmodSync(bundleControllerPath, 0o755);

      const controller = new BundledVpnController({
        platform: "darwin",
        env: {},
      });

      const status = await controller.refreshCapability();

      expect(status.installed).toBe(false);
      expect(status.controllerPath).toBe(realpathSync(appControllerPath));
      expect(status.repairRequired).toBe(true);
      expect(status.message).toContain(
        "Unable to verify the bundled macOS VPN helper provisioning",
      );
    } finally {
      cwdSpy.mockRestore();
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
