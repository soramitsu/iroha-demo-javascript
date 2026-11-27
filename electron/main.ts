import {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  ipcMain,
  nativeTheme,
  protocol,
  session,
  systemPreferences,
} from "electron";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { VpnRuntime } from "./vpnRuntime";
import { AppearanceController } from "./appearance";
import { AppearanceReadiness } from "./appearanceReadiness";
import { registerWalletFileHandlers } from "./walletFiles";
import { SecureVault } from "./secureVault";
import {
  extractKaigiDeepLinkFromArgv,
  parseKaigiDeepLinkToHashRoute,
} from "./deepLink";
import {
  registerDisplayMediaRequestHandler,
  registerMediaPermissionHandlers,
} from "./mediaPermissions";
import {
  RENDERER_PROTOCOL_PRIVILEGES,
  RENDERER_PROTOCOL_SCHEME,
  readRendererProtocolAsset,
  resolveRendererEntryUrl,
} from "./rendererProtocol";
import {
  IROHA_CONNECT_CONFIRMATION_CHANNEL,
  type IrohaConnectConfirmation,
} from "./irohaConnectBoundary";
import {
  SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL,
  isSoraCloudLeaseJoinConfirmation,
} from "./soraCloudLeaseJoinBoundary";
import { installGlobalIrohaJsNativeBinding } from "./irohaJsNativeDir";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

installGlobalIrohaJsNativeBinding(import.meta.url);

const isMac = process.platform === "darwin";
const WEBRTC_IP_HANDLING_POLICY = "default_public_and_private_interfaces";
const requestSystemMediaAccess = isMac
  ? (kind: "camera" | "microphone") => systemPreferences.askForMediaAccess(kind)
  : undefined;
const getSystemMediaAccessStatus = isMac
  ? (kind: "camera" | "microphone") =>
      systemPreferences.getMediaAccessStatus(kind)
  : undefined;
const getTrustedRendererUrl = () =>
  resolveRendererEntryUrl({
    isPackaged: app.isPackaged,
    environmentUrl: process.env["ELECTRON_RENDERER_URL"],
  });
let mainWindow: BrowserWindow | null = null;
let appearance: AppearanceController;
const appearanceReadiness = new WeakMap<BrowserWindow, AppearanceReadiness>();
let pendingKaigiHashRoute: string | null = extractKaigiDeepLinkFromArgv(
  process.argv,
);
const devProfileSuffix = createHash("sha1")
  .update(process.cwd())
  .digest("hex")
  .slice(0, 10);

protocol.registerSchemesAsPrivileged([
  {
    scheme: RENDERER_PROTOCOL_SCHEME,
    privileges: RENDERER_PROTOCOL_PRIVILEGES,
  },
]);

if (!app.isPackaged) {
  const scopedUserDataPath = join(
    app.getPath("appData"),
    `${app.getName()}-dev-${devProfileSuffix}`,
  );
  app.setPath("userData", scopedUserDataPath);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

const formatHashRoute = (hashRoute: string) => `#${hashRoute}`;

const flushPendingKaigiHashRoute = async (window: BrowserWindow | null) => {
  if (!window || window.isDestroyed() || !pendingKaigiHashRoute) {
    return;
  }
  const hashRoute = pendingKaigiHashRoute;
  pendingKaigiHashRoute = null;
  try {
    await window.webContents.executeJavaScript(
      `window.location.hash = ${JSON.stringify(formatHashRoute(hashRoute))};`,
      true,
    );
  } catch (_error) {
    pendingKaigiHashRoute = hashRoute;
  }
};

const queueKaigiHashRoute = (hashRoute: string | null) => {
  if (!hashRoute) {
    return;
  }
  pendingKaigiHashRoute = hashRoute;
  const window = mainWindow;
  if (!window || window.isDestroyed()) {
    return;
  }
  if (appearanceReadiness.get(window)?.ready) {
    if (window.isMinimized()) {
      window.restore();
    }
    window.focus();
  }
  if (!window.webContents.isLoadingMainFrame()) {
    void flushPendingKaigiHashRoute(window);
  }
};

const registerKaigiProtocol = () => {
  if (process.defaultApp && process.argv.length >= 2) {
    app.setAsDefaultProtocolClient("iroha", process.execPath, [
      process.argv[1]!,
    ]);
    return;
  }
  app.setAsDefaultProtocolClient("iroha");
};

const registerRendererProtocol = () => {
  const rendererRoot = join(__dirname, "../renderer");
  protocol.handle(RENDERER_PROTOCOL_SCHEME, async (request) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }
    try {
      const asset = await readRendererProtocolAsset({
        requestUrl: request.url,
        rendererRoot,
      });
      const body =
        request.method === "HEAD" ? null : Uint8Array.from(asset.bytes).buffer;
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": asset.contentType,
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return new Response("Invalid renderer asset path", { status: 400 });
    }
  });
};

app.on("second-instance", (_event, argv) => {
  queueKaigiHashRoute(extractKaigiDeepLinkFromArgv(argv));
});

app.on("open-url", (event, url) => {
  event.preventDefault();
  queueKaigiHashRoute(parseKaigiDeepLinkToHashRoute(url));
});

const createWindow = () => {
  const window = new BrowserWindow({
    show: false,
    paintWhenInitiallyHidden: true,
    width: 1280,
    height: 900,
    minWidth: 1024,
    minHeight: 720,
    backgroundColor:
      appearance.get().effective === "dark" ? "#05060b" : "#f4f1ed",
    titleBarStyle: isMac ? "hidden" : "default",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      // Keep browser security on; preload bridges Torii/Nexus traffic over Node HTTP.
      webSecurity: true,
    },
  });
  appearanceReadiness.set(
    window,
    new AppearanceReadiness(
      () => appearance.get(),
      () => window.show(),
    ),
  );
  // Keep WebRTC on the OS default route so Chromium does not probe AWDL/link-local
  // interfaces that routinely time out on macOS during Kaigi STUN gathering.
  window.webContents.setWebRTCIPHandlingPolicy(WEBRTC_IP_HANDLING_POLICY);
  window.webContents.on("did-finish-load", () => {
    void flushPendingKaigiHashRoute(window);
  });
  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  mainWindow = window;
  window.loadURL(getTrustedRendererUrl());
  return window;
};

const vpnRuntime = new VpnRuntime({
  userDataPath: app.getPath("userData"),
  helperVersion: `embedded-${app.getVersion()}`,
});
const secureVault = new SecureVault(app.getPath("userData"));

const registerVpnHandlers = () => {
  ipcMain.handle("vpn:getAvailability", (_event, input) =>
    vpnRuntime.getAvailability(input),
  );
  ipcMain.handle("vpn:getProfile", (_event, input) =>
    vpnRuntime.getProfile(input),
  );
  ipcMain.handle("vpn:getStatus", (_event, input) =>
    vpnRuntime.getStatus(input),
  );
  ipcMain.handle("vpn:connect", (_event, input) => vpnRuntime.connect(input));
  ipcMain.handle("vpn:disconnect", (_event, input) =>
    vpnRuntime.disconnect(input),
  );
  ipcMain.handle("vpn:disconnectLocal", () => vpnRuntime.disconnectLocal());
  ipcMain.handle("vpn:repair", () => vpnRuntime.repair());
  ipcMain.handle("vpn:listReceipts", (_event, input) =>
    vpnRuntime.listReceipts(input),
  );
};

const registerVaultHandlers = () => {
  ipcMain.handle("vault:isAvailable", () => secureVault.isAvailable());
  ipcMain.handle("vault:storeAccountSecret", (_event, input) =>
    secureVault.storeAccountSecret(input),
  );
  ipcMain.handle("vault:getAccountSecretMaterial", (_event, input) =>
    secureVault.getAccountSecretMaterial(input.accountId),
  );
  ipcMain.handle("vault:listAccountSecretFlags", (_event, input) =>
    secureVault.listAccountSecretFlags(
      Array.isArray(input?.accountIds) ? input.accountIds : [],
    ),
  );
  ipcMain.handle("vault:storeKaigiHostSessionSecret", (_event, input) =>
    secureVault.storeKaigiHostSessionSecret(input),
  );
  ipcMain.handle("vault:getKaigiHostSessionSecret", (_event, input) =>
    secureVault.getKaigiHostSessionSecret(input?.secretId),
  );
  ipcMain.handle("vault:deleteKaigiHostSessionSecret", (_event, input) =>
    secureVault.deleteKaigiHostSessionSecret(input?.secretId),
  );
};

const confirmationText = (value: unknown, maxLength = 512) =>
  Array.from(String(value ?? ""))
    .map((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint < 32 || codePoint === 127 ? " " : character;
    })
    .join("")
    .trim()
    .slice(0, maxLength);

const isIrohaConnectConfirmation = (
  value: unknown,
): value is IrohaConnectConfirmation => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const kind = (value as { kind?: unknown }).kind;
  return (
    kind === "session" ||
    kind === "sign_request_raw" ||
    kind === "sign_request_tx"
  );
};

const registerIrohaConnectConfirmationHandler = () => {
  ipcMain.handle(
    IROHA_CONNECT_CONFIRMATION_CHANNEL,
    async (event, input: unknown) => {
      const owner = BrowserWindow.fromWebContents(event.sender);
      if (
        !owner ||
        owner !== mainWindow ||
        owner.isDestroyed() ||
        !isIrohaConnectConfirmation(input)
      ) {
        return false;
      }
      const requestKind =
        input.kind === "session"
          ? "Connect this app to your wallet?"
          : input.kind === "sign_request_tx"
            ? "Sign this IrohaConnect transaction?"
            : "Sign this IrohaConnect message?";
      const detail = [
        `Account: ${confirmationText(input.accountId)}`,
        `Session: ${confirmationText(input.sid)}`,
        `Endpoint: ${confirmationText(input.toriiUrl)}`,
        `Chain: ${confirmationText(input.chainId)}`,
      ];
      if (input.kind === "session") {
        detail.push(
          `Methods: ${confirmationText(input.permissions?.methods.join(", ") || "none")}`,
          `Resources: ${confirmationText(input.permissions?.resources?.join(", ") || (input.permissions?.resources === null ? "unrestricted" : "none"))}`,
        );
      } else {
        detail.push(
          `Domain: ${confirmationText(input.domainTag || "not applicable")}`,
          `Bytes: ${Number.isSafeInteger(input.byteLength) ? input.byteLength : 0}`,
          `Preview: ${confirmationText(input.payloadPreviewHex, 192)}`,
        );
      }
      const result = await dialog.showMessageBox(owner, {
        type: "warning",
        title: "IrohaConnect wallet approval",
        message: requestKind,
        detail: detail.join("\n"),
        buttons: ["Reject", "Approve"],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      return result.response === 1;
    },
  );
};

const registerSoraCloudLeaseJoinConfirmationHandler = () => {
  ipcMain.handle(
    SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL,
    async (event, input: unknown) => {
      const owner = BrowserWindow.fromWebContents(event.sender);
      if (
        !owner ||
        owner !== mainWindow ||
        owner.isDestroyed() ||
        !isSoraCloudLeaseJoinConfirmation(input)
      ) {
        return false;
      }
      const result = await dialog.showMessageBox(owner, {
        type: "warning",
        title: "SoraCloud lease approval",
        message: "Join this exact SoraCloud shared lease?",
        detail: [
          `Account: ${confirmationText(input.accountId)}`,
          `Endpoint: ${confirmationText(input.toriiUrl)}`,
          `NetworkId: ${confirmationText(input.networkId)}`,
          `Source: ${confirmationText(`${input.repoId}@${input.revision}`)}`,
          `Service: ${confirmationText(input.serviceName)}`,
          ...(input.apartmentName
            ? [`Apartment: ${confirmationText(input.apartmentName)}`]
            : []),
          `Storage: ${confirmationText(input.storageClass)} for ${input.leaseTermMs} ms`,
          `Lease asset: ${confirmationText(input.leaseAssetDefinitionId)}`,
          `Base fee: ${confirmationText(input.baseFee)}`,
        ].join("\n"),
        buttons: ["Reject", "Approve"],
        defaultId: 0,
        cancelId: 0,
        noLink: true,
      });
      return result.response === 1;
    },
  );
};

app.whenReady().then(async () => {
  registerWalletFileHandlers(() => mainWindow);
  appearance = new AppearanceController(
    nativeTheme,
    join(app.getPath("userData"), "appearance.json"),
  );
  await appearance.hydrate();
  const assertAppearanceSender = (event: Electron.IpcMainInvokeEvent) => {
    if (
      !mainWindow ||
      mainWindow.isDestroyed() ||
      event.sender !== mainWindow.webContents ||
      event.senderFrame !== event.sender.mainFrame
    ) {
      throw new Error(
        "Appearance request must originate in the wallet window.",
      );
    }
  };
  ipcMain.handle("appearance:get", (event) => {
    assertAppearanceSender(event);
    return appearance.get();
  });
  ipcMain.handle("appearance:set", (event, preference) => {
    assertAppearanceSender(event);
    return appearance.set(preference);
  });
  ipcMain.handle("appearance:ready", (event, applied: unknown) => {
    assertAppearanceSender(event);
    const readiness = mainWindow && appearanceReadiness.get(mainWindow);
    if (!readiness) throw new Error("Wallet appearance is not initialized.");
    return readiness.confirmApplied(applied);
  });
  appearance.subscribe((state) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.setBackgroundColor(
      state.effective === "dark" ? "#05060b" : "#f4f1ed",
    );
    mainWindow.webContents.send("appearance:changed", state);
  });
  registerRendererProtocol();
  registerVpnHandlers();
  registerVaultHandlers();
  registerIrohaConnectConfirmationHandler();
  registerSoraCloudLeaseJoinConfirmationHandler();
  registerMediaPermissionHandlers(
    session.defaultSession,
    getTrustedRendererUrl,
    requestSystemMediaAccess,
    getSystemMediaAccessStatus,
  );
  registerDisplayMediaRequestHandler(
    session.defaultSession,
    () => desktopCapturer.getSources({ types: ["screen", "window"] }),
    getTrustedRendererUrl,
  );
  registerKaigiProtocol();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      return;
    }
    queueKaigiHashRoute(pendingKaigiHashRoute);
  });
});

app.on("window-all-closed", () => {
  if (!isMac) {
    app.quit();
  }
});
