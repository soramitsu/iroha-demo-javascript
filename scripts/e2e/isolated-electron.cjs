// Test-only Electron bootstrap for the disposable local smoke checks. Load it
// with `electron -r scripts/e2e/isolated-electron.cjs <app>` from a temporary
// working directory. It never runs in a packaged or ordinary development app.
//
// - Profile: Electron appData moves into the temporary directory, so the
//   wallet's dev userData, vault file and identity pins are disposable.
// - Vault: safeStorage uses a per-run AES-256-GCM test key instead of the
//   macOS Keychain, Windows DPAPI or a Linux keyring; Chromium uses its mock
//   keychain. No system credential prompt can appear.
// - Network: Node sockets in the main and renderer processes, and Chromium's
//   resolver, reach only loopback. The release write origin named in
//   IROHA_WALLET_TEST_TORII is answered by the local fixture, whose temporary
//   certificate is trusted for that host in this child only. Any other
//   destination is refused and recorded in <profile>/blocked-network.jsonl.
// - The system iroha: protocol handler is never changed.
"use strict";

const { appendFileSync, readFileSync, realpathSync } = require("node:fs");
const { isIP } = require("node:net");
const { join } = require("node:path");

const profile = process.env.IROHA_WALLET_TEST_PROFILE;
const toriiMap = (() => {
  try {
    const value = JSON.parse(process.env.IROHA_WALLET_TEST_TORII ?? "null");
    if (
      value &&
      typeof value.host === "string" &&
      /^[a-z0-9.-]+$/u.test(value.host) &&
      Number.isSafeInteger(value.port) &&
      value.port > 0 &&
      value.port < 65536 &&
      typeof value.caPath === "string"
    ) {
      return { ...value, ca: readFileSync(value.caPath, "utf8") };
    }
  } catch {
    /* Reported below. */
  }
  return null;
})();
if (!profile || !toriiMap) {
  throw new Error(
    "The isolated Electron test needs its own profile and loopback Torii fixture.",
  );
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const isLoopbackHost = (host) =>
  LOOPBACK_HOSTS.has(host) ||
  (isIP(host) === 4 && host.startsWith("127.")) ||
  host.endsWith(".localhost");
const recordBlocked = (entry) => {
  try {
    appendFileSync(
      join(profile, "blocked-network.jsonl"),
      `${JSON.stringify({ process: process.type, ...entry })}\n`,
    );
  } catch {
    /* Recording is diagnostic only. */
  }
};

const recordRouted = (entry) => {
  try {
    appendFileSync(
      join(profile, "routed-network.jsonl"),
      `${JSON.stringify({ process: process.type, at: Date.now(), ...entry })}\n`,
    );
  } catch {
    /* Recording is diagnostic only. */
  }
};

// Route one Node connection. Returns the rewritten options object.
const routeConnection = (options, secure) => {
  if (!options || typeof options !== "object" || options.socket) {
    return options;
  }
  if (typeof options.path === "string" && options.host === undefined) {
    return options;
  }
  const rawHost = String(options.host ?? options.hostname ?? "localhost")
    .toLowerCase()
    .replace(/\.$/u, "");
  const host = rawHost.replace(/^\[|\]$/gu, "");
  const port = Number(options.port ?? (secure ? 443 : 80));
  if (host === toriiMap.host) {
    if (!secure || port !== 443) {
      recordBlocked({ host, port, reason: "release origin without TLS/443" });
      return { ...options, host: "127.0.0.1", port: 1 };
    }
    recordRouted({ host, secure });
    return {
      ...options,
      host: "127.0.0.1",
      hostname: undefined,
      port: toriiMap.port,
      servername: toriiMap.host,
      ca: toriiMap.ca,
      lookup: undefined,
    };
  }
  if (isLoopbackHost(host)) {
    return options;
  }
  recordBlocked({ host, port, reason: "not loopback" });
  // Nothing listens on loopback port 1; the caller sees ECONNREFUSED.
  return {
    ...options,
    host: "127.0.0.1",
    hostname: undefined,
    port: 1,
    servername: undefined,
    lookup: undefined,
  };
};

const normalizeConnectArgs = (args) => {
  const [first, second, third] = args;
  if (first !== null && typeof first === "object") {
    return { options: first, rest: args.slice(1) };
  }
  if (typeof first === "number" || /^\d+$/u.test(String(first))) {
    const options = { port: Number(first) };
    let index = 1;
    if (typeof second === "string") {
      options.host = second;
      index = 2;
    }
    const extra = args[index];
    if (extra !== null && typeof extra === "object") {
      Object.assign(options, extra);
      index += 1;
    }
    return { options, rest: args.slice(index) };
  }
  if (typeof first === "string") {
    // A local IPC path is not a network destination.
    const options = { path: first };
    if (second !== null && typeof second === "object") {
      Object.assign(options, second);
      return { options, rest: args.slice(2), path: true };
    }
    void third;
    return { options, rest: args.slice(1), path: true };
  }
  return { options: first, rest: args.slice(1) };
};

const installNodeNetworkJail = () => {
  const net = require("node:net");
  const tls = require("node:tls");
  const dns = require("node:dns");
  if (tls.connect.irohaWalletTestJail) return;
  const originalTlsConnect = tls.connect;
  const originalNetConnect = net.connect;
  const originalNetCreateConnection = net.createConnection;
  const wrap = (original, secure) => {
    const wrapped = function (...args) {
      const { options, rest, path } = normalizeConnectArgs(args);
      if (path) return original.apply(this, args);
      return original.call(this, routeConnection(options, secure), ...rest);
    };
    wrapped.irohaWalletTestJail = true;
    return wrapped;
  };
  tls.connect = wrap(originalTlsConnect, true);
  net.connect = wrap(originalNetConnect, false);
  net.createConnection = wrap(originalNetCreateConnection, false);
  // A direct lookup of any remote name fails instead of reaching a resolver.
  const originalLookup = dns.lookup;
  dns.lookup = function (hostname, options, callback) {
    const host = String(hostname).toLowerCase();
    if (isLoopbackHost(host) || host === toriiMap.host) {
      return originalLookup.call(
        this,
        host === toriiMap.host ? "127.0.0.1" : hostname,
        options,
        callback,
      );
    }
    recordBlocked({ host, reason: "dns lookup" });
    const done = typeof options === "function" ? options : callback;
    const error = Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), {
      code: "ENOTFOUND",
      hostname: host,
    });
    process.nextTick(() => done(error));
    return {};
  };
  try {
    require("node:module").syncBuiltinESMExports();
  } catch {
    /* Older runtimes do not expose ESM builtin synchronization. */
  }
};

installNodeNetworkJail();

if (process.type === "browser") {
  const keyHex = process.env.IROHA_WALLET_TEST_STORAGE_KEY;
  if (
    realpathSync(profile) !== realpathSync(process.cwd()) ||
    !/^[0-9a-f]{64}$/u.test(keyHex ?? "")
  ) {
    throw new Error(
      "The isolated Electron test needs its own profile and storage key.",
    );
  }
  const { app, safeStorage, session } = require("electron");
  const {
    createCipheriv,
    createDecipheriv,
    createHash,
    randomBytes,
  } = require("node:crypto");
  const key = Buffer.from(keyHex, "hex");
  // Renderer and helper processes never inherit the test key.
  delete process.env.IROHA_WALLET_TEST_STORAGE_KEY;
  app.setPath("appData", profile);
  app.commandLine.appendSwitch("use-mock-keychain");
  app.commandLine.appendSwitch(
    "host-resolver-rules",
    [
      `MAP ${toriiMap.host} 127.0.0.1:${toriiMap.port}`,
      "MAP * ~NOTFOUND",
      "EXCLUDE localhost",
      "EXCLUDE 127.0.0.1",
    ].join(", "),
  );
  app.setAsDefaultProtocolClient = () => false;
  app.removeAsDefaultProtocolClient = () => false;
  safeStorage.isEncryptionAvailable = () => true;
  safeStorage.getSelectedStorageBackend = () => "gnome_libsecret";
  safeStorage.encryptString = (text) => {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    const ciphertext = Buffer.concat([
      cipher.update(String(text), "utf8"),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
  };
  safeStorage.decryptString = (bytes) => {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key,
      bytes.subarray(0, 12),
    );
    decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([
      decipher.update(bytes.subarray(28)),
      decipher.final(),
    ]).toString("utf8");
  };
  const fixtureDer = (() => {
    const body = toriiMap.ca
      .replace(/-----(BEGIN|END) CERTIFICATE-----/gu, "")
      .replace(/\s+/gu, "");
    return createHash("sha256").update(Buffer.from(body, "base64")).digest();
  })();
  const pemDigest = (pem) => {
    const body = String(pem)
      .replace(/-----(BEGIN|END) CERTIFICATE-----/gu, "")
      .replace(/\s+/gu, "");
    return createHash("sha256").update(Buffer.from(body, "base64")).digest();
  };
  app.once("ready", () => {
    // Chromium (renderer WebSocket/fetch) trusts the fixture certificate only
    // for the mapped release origin; everything else keeps normal checks.
    session.defaultSession.setCertificateVerifyProc((request, callback) => {
      if (
        request.hostname === toriiMap.host &&
        pemDigest(request.certificate?.data ?? "").equals(fixtureDer)
      ) {
        callback(0);
        return;
      }
      callback(-3);
    });
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      let url;
      try {
        url = new URL(details.url);
      } catch {
        callback({ cancel: true });
        return;
      }
      const host = url.hostname.replace(/^\[|\]$/gu, "");
      const network = ["http:", "https:", "ws:", "wss:"].includes(url.protocol);
      if (network && host !== toriiMap.host && !isLoopbackHost(host)) {
        recordBlocked({ host, port: url.port, reason: "chromium request" });
        callback({ cancel: true });
        return;
      }
      callback({});
    });
    const preload = { type: "frame", filePath: __filename };
    if (typeof session.defaultSession.registerPreloadScript === "function") {
      session.defaultSession.registerPreloadScript(preload);
    } else {
      session.defaultSession.setPreloads([__filename]);
    }
  });
}
