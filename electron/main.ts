import { requireClipboardText } from "./clipboard";
import { ToriiClient, discoverNetworkIdentity } from "@iroha/iroha-js";
import {
  TAIRA_TORII_URL,
  TAIRA_NETWORK_PREFIX,
  MINAMOTO_TORII_URL,
  MINAMOTO_NETWORK_PREFIX,
} from "../src/utils/firstReleaseNetworkIdentity";
import {
  NetworkIdentityPinStore,
  pinMatchesIdentity,
} from "./networkIdentityPinStore";
import { nodeFetch } from "./nodeFetch";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import { assertTrustedMainFrameIpcSender } from "./ipcTrustedMainFrame";
import {
  IROHA_CONNECT_DEEP_LINK_AVAILABLE_CHANNEL,
  IROHA_CONNECT_TAKE_DEEP_LINK_CHANNEL,
} from "./irohaConnectDeepLinkChannels";
import { formatConnectTransactionReviewLines } from "../src/utils/connectTransactionReview";
import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  ipcMain,
  nativeTheme,
  protocol,
  session,
  shell,
  systemPreferences,
} from "electron";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import { VpnRuntime } from "./vpnRuntime";
import { AppearanceController } from "./appearance";
import { AppearanceReadiness } from "./appearanceReadiness";
import { registerWalletFileHandlers } from "./walletFiles";
import { SecureVault } from "./secureVault";
import {
  extractKaigiDeepLinkFromArgv,
  parseWalletDeepLink,
  extractIrohaConnectDeepLinkFromArgv,
} from "./deepLink";
import {
  registerDisplayMediaRequestHandler,
  registerMediaPermissionHandlers,
} from "./mediaPermissions";
import {
  RENDERER_PROTOCOL_PRIVILEGES,
  RENDERER_PROTOCOL_SCHEME,
  readRendererProtocolAsset,
  rendererSecurityHeadersForDestination,
  isTrustedRendererNavigationUrl,
  isSafeExternalNavigationUrl,
  resolveRendererEntryUrl,
} from "./rendererProtocol";
import {
  IROHA_CONNECT_CONFIRMATION_CHANNEL,
  isIrohaConnectConfirmation,
} from "./irohaConnectBoundary";
import {
  SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL,
  isSoraCloudLeaseJoinConfirmation,
} from "./soraCloudLeaseJoinBoundary";
import { installGlobalIrohaJsNativeBinding } from "./irohaJsNativeDir";
import { IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL } from "./connectTransactionReviewProtocol";
import {
  CONNECT_TRANSACTION_REVIEW_WORKER_HEAP_MB,
  ConnectTransactionReviewRunner,
  reviewConnectTransactionForIpc,
} from "./connectTransactionReviewRunner";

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
let pendingIrohaConnectUri = extractIrohaConnectDeepLinkFromArgv(process.argv);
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

const queueIrohaConnectDeepLink = (uri: string | null) => {
  if (!uri) {
    return;
  }
  pendingIrohaConnectUri = uri;
  const window = mainWindow;
  if (!window || window.isDestroyed()) {
    return;
  }
  if (window.isMinimized()) window.restore();
  window.focus();
  if (!window.webContents.isLoadingMainFrame()) {
    window.webContents.send(IROHA_CONNECT_DEEP_LINK_AVAILABLE_CHANNEL);
  }
};

const handleWalletDeepLink = (url: string) => {
  const link = parseWalletDeepLink(url);
  if (link?.kind === "kaigi") {
    queueKaigiHashRoute(link.hashRoute);
  } else if (link?.kind === "connect") {
    queueIrohaConnectDeepLink(link.uri);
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
          ...rendererSecurityHeadersForDestination(
            request.destination || request.headers.get("Sec-Fetch-Dest") || "",
          ),
        },
      });
    } catch {
      return new Response("Invalid renderer asset path", { status: 400 });
    }
  });
};

app.on("second-instance", (_event, argv) => {
  queueKaigiHashRoute(extractKaigiDeepLinkFromArgv(argv));
  queueIrohaConnectDeepLink(extractIrohaConnectDeepLinkFromArgv(argv));
});

app.on("open-url", (event, url) => {
  event.preventDefault();
  handleWalletDeepLink(url);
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
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalNavigationUrl(url))
      void shell.openExternal(url).catch(() => undefined);
    return { action: "deny" };
  });
  const guardNavigation = (event: { url: string; preventDefault(): void }) => {
    if (!isTrustedRendererNavigationUrl(event.url, getTrustedRendererUrl()))
      event.preventDefault();
  };
  window.webContents.on("will-navigate", guardNavigation);
  window.webContents.on("will-redirect", guardNavigation);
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

// IrohaConnect transaction reviews (up to a ~10 s settlement inspection) run
// in this worker thread, never on the renderer's preload thread. The worker
// receives only payload bytes and public binding constraints.
const connectTransactionReviewRunner = new ConnectTransactionReviewRunner({
  createWorker: () =>
    new Worker(join(__dirname, "connectTransactionReviewWorker.mjs"), {
      resourceLimits: {
        maxOldGenerationSizeMb: CONNECT_TRANSACTION_REVIEW_WORKER_HEAP_MB,
      },
    }),
});

const pins = new NetworkIdentityPinStore(app.getPath("userData"));
const discoverIdentity = async (toriiUrl: string) => {
  const client = new ToriiClient(toriiUrl, {
    fetchImpl: nodeFetch,
    maxRetries: 0,
  });
  const result = await discoverNetworkIdentity(client, {
    signal: AbortSignal.timeout(15_000),
  });
  if (
    (toriiUrl === TAIRA_TORII_URL &&
      result.networkPrefix !== TAIRA_NETWORK_PREFIX) ||
    (toriiUrl === MINAMOTO_TORII_URL &&
      result.networkPrefix !== MINAMOTO_NETWORK_PREFIX)
  )
    throw new Error(
      "Endpoint reports a different network prefix from its release profile.",
    );
  return {
    networkId: result.networkId.literal,
    networkPrefix: result.networkPrefix,
  };
};
const registerNetworkIdentityHandlers = () => {
  ipcMain.handle("network-identity:resolve", async (event, url: string) => {
    assertTrustedMainFrameIpcEvent(event);
    const endpoint = normalizeEndpointUrl(url);
    const identity = await discoverIdentity(endpoint);
    const pin = pins.pinFirstUse(endpoint, identity);
    return { ...pin, matchesObservation: pinMatchesIdentity(pin, identity) };
  });
  ipcMain.handle(
    "network-identity:confirm",
    async (event, url: string, expectedId: string) => {
      assertTrustedMainFrameIpcEvent(event);
      const owner = BrowserWindow.fromWebContents(event.sender);
      if (!owner) throw new Error("Wallet window is unavailable.");
      const endpoint = normalizeEndpointUrl(url);
      const identity = await discoverIdentity(endpoint);
      const previous = pins.read(endpoint);
      if (!previous || identity.networkId !== expectedId)
        throw new Error("Endpoint identity changed during review.");
      if (pinMatchesIdentity(previous, identity)) return;
      const answer = await dialog.showMessageBox(owner, {
        type: "warning",
        buttons: ["Cancel", "Trust new network"],
        defaultId: 0,
        cancelId: 0,
        message: "Trust the new network identity for this endpoint?",
        detail: [
          endpoint,
          "Previously trusted: " + previous.networkId,
          "Observed: " + identity.networkId,
        ].join("\n"),
      });
      if (answer.response !== 1) return;
      const current = await discoverIdentity(endpoint);
      if (
        !pinMatchesIdentity(identity, current) ||
        !pinMatchesIdentity(previous, pins.read(endpoint) ?? current)
      ) {
        throw new Error("Endpoint identity changed during review.");
      }
      pins.replaceConfirmed(endpoint, current);
    },
  );
};

const handleTrustedIpc = (
  channel: string,
  handler: Parameters<typeof ipcMain.handle>[1],
) => {
  ipcMain.handle(channel, (event, ...args) => {
    assertTrustedMainFrameIpcEvent(event);
    return handler(event, ...args);
  });
};

const registerVpnHandlers = () => {
  handleTrustedIpc("vpn:getAvailability", (_event, input) =>
    vpnRuntime.getAvailability(input),
  );
  handleTrustedIpc("vpn:getProfile", (_event, input) =>
    vpnRuntime.getProfile(input),
  );
  handleTrustedIpc("vpn:getStatus", (_event, input) =>
    vpnRuntime.getStatus(input),
  );
  handleTrustedIpc("vpn:connect", (_event, input) => vpnRuntime.connect(input));
  handleTrustedIpc("vpn:disconnect", (_event, input) =>
    vpnRuntime.disconnect(input),
  );
  handleTrustedIpc("vpn:disconnectLocal", () => vpnRuntime.disconnectLocal());
  handleTrustedIpc("vpn:repair", () => vpnRuntime.repair());
  handleTrustedIpc("vpn:listReceipts", (_event, input) =>
    vpnRuntime.listReceipts(input),
  );
};

const registerVaultHandlers = () => {
  handleTrustedIpc("vault:isAvailable", () => secureVault.isAvailable());
  handleTrustedIpc("vault:storeAccountSecret", (_event, input) =>
    secureVault.storeAccountSecret(input),
  );
  handleTrustedIpc("vault:getAccountSecretMaterial", (_event, input) =>
    secureVault.getAccountSecretMaterial(input.accountId),
  );
  handleTrustedIpc("vault:listAccountSecretFlags", (_event, input) =>
    secureVault.listAccountSecretFlags(
      Array.isArray(input?.accountIds) ? input.accountIds : [],
    ),
  );
  handleTrustedIpc("vault:migrateMinamotoAccountSecrets", (_event, input) =>
    secureVault.migrateMinamotoAccountSecrets(
      Array.isArray(input?.publicKeysHex) ? input.publicKeysHex : [],
    ),
  );
  handleTrustedIpc("vault:storeKaigiHostSessionSecret", (_event, input) =>
    secureVault.storeKaigiHostSessionSecret(input),
  );
  handleTrustedIpc("vault:getKaigiHostSessionSecret", (_event, input) =>
    secureVault.getKaigiHostSessionSecret(input?.secretId),
  );
  handleTrustedIpc("vault:deleteKaigiHostSessionSecret", (_event, input) =>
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

const assertTrustedMainFrameIpcEvent = (
  event: Electron.IpcMainInvokeEvent,
): void => {
  assertTrustedMainFrameIpcSender({
    owner: BrowserWindow.fromWebContents(event.sender),
    mainWindow,
    senderFrame: event.senderFrame,
    mainFrame: event.sender.mainFrame,
    trustedRendererUrl: getTrustedRendererUrl(),
  });
};

const registerIrohaConnectDeepLinkHandler = () => {
  ipcMain.handle(
    IROHA_CONNECT_TAKE_DEEP_LINK_CHANNEL,
    (event, ...args: unknown[]) => {
      assertTrustedMainFrameIpcEvent(event);
      if (args.length)
        throw new Error("Unexpected IrohaConnect deep-link arguments.");
      const uri = pendingIrohaConnectUri;
      pendingIrohaConnectUri = null;
      return uri;
    },
  );
};

const registerIrohaConnectTransactionReviewHandler = () => {
  ipcMain.handle(
    IROHA_CONNECT_REVIEW_TRANSACTION_CHANNEL,
    async (event, ...args: unknown[]) => {
      assertTrustedMainFrameIpcEvent(event);
      if (args.length !== 1) {
        throw new Error("IrohaConnect transaction review takes one input.");
      }
      // The runner validates the exact request shape before any worker sees
      // it. A worker failure, timeout or malformed reply becomes a refusal
      // that preload relays as INVALID_TRANSACTION.
      return reviewConnectTransactionForIpc(
        connectTransactionReviewRunner,
        args[0],
      );
    },
  );
};

const registerIrohaConnectConfirmationHandler = () => {
  ipcMain.handle(
    IROHA_CONNECT_CONFIRMATION_CHANNEL,
    async (event, input: unknown) => {
      assertTrustedMainFrameIpcEvent(event);
      const owner = BrowserWindow.fromWebContents(event.sender);
      if (!owner || !isIrohaConnectConfirmation(input)) {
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
        `Network ID: ${confirmationText(input.networkId)}`,
        `Network prefix: ${input.networkPrefix}`,
      ];
      if (input.kind === "session") {
        detail.push(
          `Methods: ${confirmationText(input.permissions?.methods.join(", ") || "none")}`,
          `Raw-signing domains: ${confirmationText(input.permissions?.resources?.join(", ") || (input.permissions?.resources === null ? "unrestricted" : "none"))}`,
        );
      } else if (input.kind === "sign_request_tx") {
        // Every decoded instruction is listed; the wallet signs only the
        // payload hash shown here.
        detail.push(
          "",
          ...formatConnectTransactionReviewLines(input.review).map(
            (line) => (/^ */u.exec(line)?.[0] ?? "") + line.trimStart(),
          ),
        );
      } else {
        detail.push(
          `Domain: ${confirmationText(input.domainTag)}`,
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
  registerNetworkIdentityHandlers();
  handleTrustedIpc("clipboard:writeText", (_event, text: unknown) =>
    clipboard.writeText(requireClipboardText(text)),
  );
  registerVpnHandlers();
  registerVaultHandlers();
  registerIrohaConnectDeepLinkHandler();
  registerIrohaConnectTransactionReviewHandler();
  registerIrohaConnectConfirmationHandler();
  registerSoraCloudLeaseJoinConfirmationHandler();
  registerMediaPermissionHandlers(session.defaultSession, {
    getRendererUrl: getTrustedRendererUrl,
    getTrustedWebContents: () => mainWindow?.webContents ?? null,
    requestSystemMediaAccess,
    getSystemMediaAccessStatus,
  });
  registerDisplayMediaRequestHandler(session.defaultSession, {
    getSources: () =>
      desktopCapturer.getSources({ types: ["screen", "window"] }),
    getRendererUrl: getTrustedRendererUrl,
    getTrustedMainFrame: () => mainWindow?.webContents.mainFrame ?? null,
  });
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

app.on("before-quit", () => {
  connectTransactionReviewRunner.dispose();
});

app.on("window-all-closed", () => {
  if (!isMac) {
    app.quit();
  }
});
