#!/usr/bin/env node
/* global globalThis */
// Disposable local smoke check for the built Electron wallet (run after
// `npm run build`). It launches the real main, preload, native SDK and vault
// in a temporary profile with a per-run test vault key, and answers the
// release Torii origin with a loopback fixture (see isolated-electron.cjs).
// Nothing reaches a public network and no ledger mutation is possible.
//
//   node scripts/e2e/wallet-local-smoke.mjs [--scenario <name>]
//     [--output <dir>] [--locales ja-JP,de-DE] [--no-matrix]
//
// --scenario selects the identity scenario for the first launch (default
// agreement). Unless --no-matrix is given, the restarted wallet then runs the
// identity scenario matrix and records each write gate.
import assert from "node:assert/strict";
import {
  createPublicKey,
  hkdfSync,
  randomBytes,
  verify as verifySignature,
} from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { mnemonicToSeedSync } from "@scure/bip39";
import {
  IDENTITY_SCENARIOS,
  RELEASE_CHAIN_ID,
  RELEASE_NETWORK_PREFIX,
  RELEASE_TORII_URL,
  WALLET_ROOT,
  closeIsolatedWallet,
  createConnectRelay,
  createLocalFixtureTls,
  createWalletToriiFixture,
  hasCanonicalAuth,
  launchIsolatedWallet,
  loadCurrentSdkModules,
  readBlockedNetwork,
  refusePlaywrightDebugLogging,
  verifyCanonicalRequest,
} from "./current-read-api-fixture.mjs";

refusePlaywrightDebugLogging();
const { values: options } = parseArgs({
  options: {
    scenario: { type: "string", default: "agreement" },
    output: { type: "string" },
    locales: { type: "string", default: "ja-JP,de-DE" },
    "no-matrix": { type: "boolean", default: false },
  },
});
if (!IDENTITY_SCENARIOS[options.scenario]) {
  throw new Error(
    `Unknown scenario ${options.scenario}; use one of ${Object.keys(IDENTITY_SCENARIOS).join(", ")}.`,
  );
}
const outputRoot = resolve(
  options.output ?? join(WALLET_ROOT, "output/wallet-local-smoke"),
);
mkdirSync(outputRoot, { recursive: true });
const locales = options.locales.split(",").filter(Boolean);
const { _electron: electron } = await import("playwright");
const sdk = await loadCurrentSdkModules({
  networkId: "networkId.js",
  canonicalRequest: "canonicalRequest.js",
  connect: "connect.browser.js",
  crypto: "crypto.js",
  address: "address.js",
});
const sdkCanonical = {
  NetworkId: sdk.networkId.NetworkId,
  canonicalRequestSignatureMessage:
    sdk.canonicalRequest.canonicalRequestSignatureMessage,
};

const profile = mkdtempSync(join(tmpdir(), "wallet-local-smoke-"));
const storageKeyHex = randomBytes(32).toString("hex");
const downloads = join(profile, "downloads");
mkdirSync(downloads);
const report = {
  scenario: options.scenario,
  expectedFirstLaunchWrites: IDENTITY_SCENARIOS[options.scenario].writes,
  profileIsolation:
    "temporary appData, test-only AES-GCM safeStorage key, mock keychain, loopback-only network",
  checks: [],
  failures: [],
  matrix: [],
  rendererErrors: [],
};
let stage = "setup";
let secrets = [];
const redact = (value) => {
  let text = String(value);
  for (const secret of secrets) {
    if (secret) text = text.split(secret).join("[redacted]");
  }
  return text;
};
const pass = (name, detail) => {
  report.checks.push({ name, ok: true, ...(detail ? { detail } : {}) });
  console.log(`PASS ${name}`);
};
const fail = (name, error) => {
  const message = redact(error instanceof Error ? error.message : error);
  report.checks.push({ name, ok: false, error: message.slice(0, 1500) });
  report.failures.push(name);
  console.log(`FAIL ${name}: ${message.slice(0, 400)}`);
};
// A check that fails is recorded; later independent checks still run.
const attempt = async (name, run) => {
  stage = name;
  try {
    const detail = await run();
    pass(name, detail);
    return true;
  } catch (error) {
    fail(name, error);
    return false;
  }
};

// ---- Loopback Torii -------------------------------------------------------
const relay = createConnectRelay();
let walletAccount = null;
// The key a canonical request must verify under: the smoke's wallet once it is
// known, and before that (the App inspects the moment a new wallet is saved)
// the single-key controller of the request's own account, as Torii resolves it.
const canonicalSignerKeyHex = (req) => {
  if (walletAccount) return walletAccount.publicKeyHex;
  // X-Iroha-Account carries the account's canonical address bytes as hex.
  const header = String(req.headers["x-iroha-account"] ?? "").replace(
    /^0x/u,
    "",
  );
  if (!/^(?:[0-9a-f]{2})+$/u.test(header)) return null;
  try {
    const controller = sdk.address.AccountAddress.fromCanonicalBytes(
      Uint8Array.from(Buffer.from(header, "hex")),
    ).controllerInfo();
    return controller.publicKey
      ? Buffer.from(controller.publicKey).toString("hex")
      : null;
  } catch {
    return null;
  }
};
const authenticatedReads = [];
const tls = createLocalFixtureTls(profile);
const fixture = await createWalletToriiFixture({
  tls,
  sdk: { NetworkId: sdk.networkId.NetworkId },
  scenario: options.scenario,
  routes: [
    relay.route,
    async ({ req, res, url, path, body, send }) => {
      if (req.method === "GET" && path === "/v1/gov/unlocks/stats") {
        const publicKeyHex = canonicalSignerKeyHex(req);
        const verified =
          publicKeyHex &&
          hasCanonicalAuth(req.headers) &&
          (await verifyCanonicalRequest({
            sdk: sdkCanonical,
            req,
            url,
            body,
            networkId: fixture.networkId,
            publicKeyHex,
          }));
        authenticatedReads.push({ path, verified: Boolean(verified) });
        if (!verified) {
          send(res, 401, { code: "canonical_auth_invalid" });
          return true;
        }
        send(res, 200, {
          height_current: 42,
          expired_locks_now: 0,
          referenda_with_expired: 0,
          last_sweep_height: 0,
        });
        return true;
      }
      return false;
    },
  ],
  upgradeHandlers: [relay.upgrade],
  verifyGovernanceAuth: async ({ req, url, body }) => {
    const publicKeyHex = canonicalSignerKeyHex(req);
    return (
      Boolean(publicKeyHex) &&
      verifyCanonicalRequest({
        sdk: sdkCanonical,
        req,
        url,
        body,
        networkId: fixture.networkId,
        publicKeyHex,
      })
    );
  },
});
report.fixture = {
  networkId: fixture.networkId,
  foreignNetworkId: fixture.foreignNetworkId,
  routedOrigin: RELEASE_TORII_URL,
};

// ---- Renderer helpers ------------------------------------------------------
const releaseConnection = {
  toriiUrl: RELEASE_TORII_URL,
  chainId: RELEASE_CHAIN_ID,
  networkPrefix: RELEASE_NETWORK_PREFIX,
};
const watchRenderer = (page) => {
  page.on("pageerror", (error) =>
    report.rendererErrors.push(redact(error.message).slice(0, 300)),
  );
};
const gotoRoute = async (page, route) => {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, `#${route}`);
  await page.waitForFunction(
    (hash) => window.location.hash.split("?")[0] === hash,
    `#${route}`,
  );
};
const setLocale = async (page, locale) => {
  await page.getByTestId("locale-select").selectOption(locale);
  await page.waitForFunction(
    (value) => document.documentElement.lang === value,
    locale,
    { timeout: 10_000 },
  );
};
const WAITING_PREREQUISITE =
  "Wait for endpoint capability inspection to finish.";
// Read one write gate after the App's endpoint inspection settles.
const readWriteGate = async (page, route, testId) => {
  await gotoRoute(page, route);
  let last = null;
  const deadline = Date.now() + 45_000;
  for (;;) {
    const state = await page.evaluate((id) => {
      const banner = document.querySelector(
        "[data-testid='endpoint-safety-banner']",
      );
      const prerequisite = document.querySelector(`[data-testid='${id}']`);
      return {
        checking: Boolean(banner?.classList.contains("is-checking")),
        prerequisite: prerequisite?.textContent?.trim() ?? null,
      };
    }, testId);
    const settled =
      !state.checking && state.prerequisite !== WAITING_PREREQUISITE;
    if (settled && last && last.prerequisite === state.prerequisite) {
      return state.prerequisite === null ? "enabled" : "paused";
    }
    last = settled ? state : null;
    if (Date.now() > deadline) {
      throw new Error(`${route} write gate never settled.`);
    }
    await page.waitForTimeout(500);
  }
};
const inspectIdentity = (page) =>
  page.evaluate(
    async (connection) => {
      try {
        const inspection = await window.iroha.inspectEndpoint(connection);
        return {
          identityStatus: inspection.identityStatus,
          accessMode: inspection.accessMode,
          code: inspection.diagnostic.code,
          observed: inspection.observed?.networkId ?? null,
          pinned: inspection.networkIdentity?.pinned?.networkId ?? null,
          evidence: inspection.evidence.map((entry) => entry.source),
        };
      } catch (error) {
        return { error: String(error?.message ?? error) };
      }
    },
    // The selected account signs the optional governance cross-check, as in
    // the App's own inspection.
    walletAccount
      ? { ...releaseConnection, accountId: walletAccount.accountId }
      : releaseConnection,
  );
// The bridge's own write gate: a staking bond that passes it stops at the
// fixture's missing fee quote, so nothing is signed for submission.
const probeBridgeStakingGate = async (page) => {
  const quotesBefore = fixture.state.requests.filter(
    (request) => request.path === "/v1/fees/quote",
  ).length;
  const message = await page.evaluate(
    async (input) => {
      try {
        await window.iroha.bondPublicLaneStake(input);
        return "submitted";
      } catch (error) {
        return String(error?.message ?? error);
      }
    },
    {
      ...releaseConnection,
      stakeAccountId: walletAccount.accountId,
      validator: walletAccount.accountId,
      amount: "1",
    },
  );
  const quoted =
    fixture.state.requests.filter(
      (request) => request.path === "/v1/fees/quote",
    ).length > quotesBefore;
  const code = /\[(endpoint_[a-z_]+)\]/u.exec(message)?.[1] ?? null;
  // The pinned SDK has no builder for the current BondPublicLaneStake (lane_id,
  // staker, metadata, monetary_plan), so the wallet's bond stops in the native
  // encoder, which runs only after the endpoint write gate has passed. Record
  // that refusal as the open gap it is instead of reading it as a block.
  const encoderRefusal =
    !code &&
    !quoted &&
    /BondPublicLaneStake: JSON error: missing field/u.test(message);
  return {
    gate: code ? "paused" : quoted || encoderRefusal ? "enabled" : "unknown",
    code,
    ...(encoderRefusal
      ? { encoderRefusal: redact(message).slice(0, 200) }
      : {}),
    detail:
      code || quoted || encoderRefusal
        ? undefined
        : redact(message).slice(0, 200),
  };
};
const readGates = async (page) => ({
  send: await readWriteGate(page, "/send", "send-write-prerequisite"),
  staking: await readWriteGate(page, "/staking", "staking-write-prerequisite"),
  bridgeStaking: walletAccount ? await probeBridgeStakingGate(page) : null,
  diagnostic: await inspectIdentity(page),
});
const screenshot = async (page, name) => {
  try {
    await page.screenshot({ path: join(outputRoot, `${name}.png`) });
  } catch {
    /* Diagnostic only. */
  }
};

// ---- Translations from the exact renderer source --------------------------
// Locators use catalog keys; uiText resolves the English text the wallet
// actually renders once the catalog is loaded.
let uiText = (key) => key;
const loadTranslations = async () => {
  const { createServer } = await import("vite");
  const server = await createServer({
    configFile: false,
    root: WALLET_ROOT,
    logLevel: "error",
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
    resolve: {
      alias: [{ find: /^@\//u, replacement: `${join(WALLET_ROOT, "src")}/` }],
    },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    return await server.ssrLoadModule("/src/i18n/messages.ts");
  } finally {
    await server.close();
  }
};
// Labels the staking screen always renders, whatever the read results.
const STAKING_LABELS = [
  "Stake XOR",
  "Choose a validator and manage stake",
  "Nominated proof of stake",
  "Staking position",
  "Available to stake",
  "Bonded across lane",
  "Pending rewards / fees",
  "APY estimate",
  "Staking group",
  "Lane",
  "Active validators",
  "Stake Token Balance",
  "Unbond Delay",
  "Validator nominations",
  "Select a validator, then bond XOR to nominate it.",
];
const stakingSourceKeys = () => {
  const source = readFileSync(
    join(WALLET_ROOT, "src/views/StakingView.vue"),
    "utf8",
  );
  const keys = new Set();
  for (const match of source.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)+)"/gu)) {
    keys.add(JSON.parse(`"${match[1]}"`));
  }
  return [...keys];
};
const checkStakingTranslations = async (page, messages, locale) => {
  await setLocale(page, locale);
  await gotoRoute(page, "/staking");
  await page.locator(".staking-shell").waitFor();
  await page.waitForTimeout(1_000);
  const texts = await page.evaluate(() => {
    const roots = [
      document.querySelector(".workspace-header"),
      document.querySelector(".staking-shell"),
    ].filter(Boolean);
    const values = [];
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const value = walker.currentNode.textContent.trim();
        if (value) values.push(value);
      }
    }
    return values;
  });
  const joined = texts.join("\n");
  const rendered = [];
  const untranslated = [];
  const missing = [];
  for (const key of STAKING_LABELS) {
    const translated = messages.translate(locale, key);
    if (!messages.hasLocaleTranslation(locale, key) || translated === key) {
      untranslated.push(key);
      continue;
    }
    if (joined.includes(translated)) rendered.push(key);
    else missing.push({ key, translated });
  }
  const leaked = [];
  for (const key of stakingSourceKeys()) {
    if (key.length < 4 || /\{\w+\}/u.test(key)) continue;
    const translated = messages.translate(locale, key);
    if (translated !== key && texts.includes(key)) leaked.push(key);
  }
  const placeholders = texts.filter((value) => /\{[A-Za-z]\w*\}/u.test(value));
  await screenshot(page, `staking-${locale}`);
  return { rendered, untranslated, missing, leaked, placeholders };
};

// ---- IrohaConnect counterpart -----------------------------------------------
const stubNativeConfirmation = (app, response) =>
  app.evaluate(({ dialog }, answer) => {
    globalThis.walletSmokeConfirmations ??= [];
    globalThis.walletSmokeConfirmAnswer = answer;
    if (!dialog.walletSmokeStubbed) {
      dialog.walletSmokeStubbed = true;
      dialog.showMessageBox = async (...args) => {
        const options = args.find(
          (value) => value && typeof value === "object" && "buttons" in value,
        );
        globalThis.walletSmokeConfirmations.push(String(options?.message));
        return {
          response: globalThis.walletSmokeConfirmAnswer,
          checkboxChecked: false,
        };
      };
    }
  }, response);
const confirmationsSeen = (app) =>
  app.evaluate(() => [...(globalThis.walletSmokeConfirmations ?? [])]);
// The off-chain signing key the dApp side believes the account registered. The
// SDK app session reads it before every raw request; the wallet reads Torii's
// committed state (the fixture) on its own, so the two views can disagree.
let appSigningKeyView = null;
// The wallet's off-chain signing key for a phrase, derived exactly as the
// wallet does: mnemonic seed -> SDK Ed25519 key pair (the vault key) -> HKDF
// under the v1 wallet tag (electron/offchainSigningKey.ts). An operator would
// register this public key; the wallet itself has no registration codec.
const walletOffchainSigningKeyFor = (phrase) => {
  const seed = Buffer.from(mnemonicToSeedSync(phrase).subarray(0, 32));
  const account = sdk.crypto.generateKeyPair({ algorithm: "ed25519", seed });
  const signingSeed = Buffer.from(
    hkdfSync(
      "sha256",
      sdk.crypto.loadKeyPair(account.privateKey, { algorithm: "ed25519" })
        .privateKey,
      Buffer.alloc(0),
      Buffer.from("iroha:wallet:offchain-signing-key:v1", "utf8"),
      32,
    ),
  );
  const publicKey = Buffer.from(
    sdk.crypto.publicKeyFromPrivate(signingSeed, { algorithm: "ed25519" }),
  );
  seed.fill(0);
  signingSeed.fill(0);
  account.privateKey.fill(0);
  return {
    accountPublicKeyHex: Buffer.from(account.publicKey).toString("hex"),
    publicKey,
  };
};
const createConnectCounterpart = async () => {
  const appToken = randomBytes(32).toString("base64url");
  const walletToken = randomBytes(32).toString("base64url");
  const relayToken = randomBytes(32).toString("base64url");
  const preview = sdk.connect.createConnectSessionPreview({
    networkId: sdk.networkId.NetworkId.parse(fixture.networkId),
    node: RELEASE_TORII_URL,
  });
  relay.register({ sid: preview.sidBase64Url, appToken, walletToken });
  const params = new URLSearchParams(preview.walletUri.split("?")[1]);
  const walletUri = `iroha://connect?${new URLSearchParams([
    ["sid", params.get("sid")],
    ["network_id", params.get("network_id")],
    ["app_pk", params.get("app_pk")],
    ["nonce", params.get("nonce")],
    ["node", RELEASE_TORII_URL],
    ["v", "1"],
    ["role", "wallet"],
    ["token", walletToken],
    ["relay", relayToken],
  ]).toString()}`;
  secrets.push(appToken, walletToken, relayToken);
  const session = sdk.connect.createConnectAppSession({
    baseUrl: fixture.appUrl,
    allowInsecure: true,
    preview,
    session: {
      sid: preview.sidBase64Url,
      token_app: appToken,
      token_relay: relayToken,
    },
    permissions: { methods: ["sign_raw"], resources: ["wallet-smoke:raw:v1"] },
    resolveAccountSigningKey: async () => appSigningKeyView,
  });
  return { preview, walletUri, session };
};
const openDialog = (page, title) =>
  page.locator("dialog.ui-dialog[open]").filter({
    has: page.getByRole("heading", { name: title, exact: true }),
  });

// ---- Run -------------------------------------------------------------------
let app;
let page;
let savedSession;
const expectedWrites = IDENTITY_SCENARIOS[options.scenario].writes;
// Before any account exists the wallet has no key to sign the governance
// cross-check, so every governance scenario reads as its public identity until
// a wallet is saved; the scenario's own expectation applies from then on.
const preAccountWrites = options.scenario.startsWith("governance-")
  ? "enabled"
  : expectedWrites;
try {
  stage = "translations";
  const messages = await loadTranslations();
  uiText = (key) => messages.translate("en-US", key);

  stage = "first launch";
  ({ app, page } = await launchIsolatedWallet({
    electron,
    profile,
    fixture,
    storageKeyHex,
  }));
  watchRenderer(page);
  await app.evaluate(({ session }, directory) => {
    // The backup button saves through a download; keep it in the profile and
    // never show a save dialog.
    session.defaultSession.on("will-download", (_event, item) => {
      item.setSavePath(`${directory}/${item.getFilename()}`);
    });
  }, downloads);
  await page.waitForFunction(
    () => typeof window.iroha?.inspectEndpoint === "function",
  );
  await page.locator(".account-wizard").waitFor();
  await setLocale(page, "en-US");

  await attempt(
    "first launch selects the TAIRA preset with no saved account",
    async () => {
      assert.equal(
        await page.getByTestId("network-profile-select").inputValue(),
        "taira-testnet",
      );
      const accountCount = await page.evaluate(() => {
        const raw = localStorage.getItem("iroha-demo:session");
        return raw ? (JSON.parse(raw).accounts?.length ?? 0) : 0;
      });
      assert.equal(accountCount, 0);
    },
  );

  // The App inspects the endpoint at startup. Record whether that first
  // inspection settled without user action before checking the identity.
  let startupAccessMode = null;
  await attempt(
    "startup endpoint inspection settles without user action",
    async () => {
      await gotoRoute(page, "/settings");
      const deadline = Date.now() + 45_000;
      for (;;) {
        startupAccessMode = await page.evaluate(() => {
          const banner = document.querySelector(
            "[data-testid='endpoint-safety-banner']",
          );
          if (banner?.classList.contains("is-checking")) return null;
          if (!document.querySelector("[data-testid='endpoint-diagnostics']"))
            return null;
          return banner
            ? (/is-([a-z-]+)/u.exec(banner.className)?.[1] ?? "unknown")
            : "read-write";
        });
        if (startupAccessMode || Date.now() > deadline) break;
        await page.waitForTimeout(500);
      }
      const expected =
        preAccountWrites === "enabled" ? "read-write" : "read-only";
      assert.equal(startupAccessMode, expected);
      return { startupAccessMode };
    },
  );
  await attempt(
    "endpoint identity verifies against the loopback fixture",
    async () => {
      const inspection = await inspectIdentity(page);
      await gotoRoute(page, "/settings");
      if (startupAccessMode !== "read-write") {
        // Re-run the visible Settings check rather than trusting a stale
        // startup result.
        await page.getByRole("button", { name: "Check & Save" }).click();
        await page.waitForFunction(
          () =>
            Array.from(document.querySelectorAll("button")).some(
              (button) =>
                button.textContent.trim() === "Check & Save" &&
                !button.disabled,
            ),
          undefined,
          { timeout: 60_000 },
        );
      }
      const readText = async (id) =>
        (await page.getByTestId(id).textContent()).trim();
      const deadline = Date.now() + 30_000;
      let observedText = await readText("endpoint-observed-network-id");
      while (
        preAccountWrites === "enabled" &&
        observedText !== fixture.networkId &&
        Date.now() < deadline
      ) {
        await page.waitForTimeout(500);
        observedText = await readText("endpoint-observed-network-id");
      }
      const pinnedText = await readText("endpoint-pinned-network-id");
      await screenshot(page, "settings-identity");
      await gotoRoute(page, "/account");
      assert.ok(
        ["account-capabilities", "genesis-block"].every((source) =>
          inspection.evidence?.includes(source),
        ),
        `identity evidence ${JSON.stringify(inspection.evidence)}`,
      );
      if (preAccountWrites === "enabled") {
        assert.equal(inspection.identityStatus, "matched");
        assert.equal(inspection.accessMode, "read-write");
        assert.equal(inspection.observed, fixture.networkId);
        assert.equal(inspection.pinned, fixture.networkId);
        assert.equal(observedText, fixture.networkId);
        assert.equal(pinnedText, fixture.networkId);
      } else {
        assert.notEqual(inspection.accessMode, "read-write");
      }
      return { ...inspection, observedText, pinnedText };
    },
  );

  stage = "wallet creation";
  const wizard = page.locator(".account-wizard");
  await attempt(
    "Ed25519 is offered and recovery generation is enabled before any account exists",
    async () => {
      const algorithm = wizard
        .locator("label")
        .filter({ hasText: "Signing algorithm" })
        .locator("select");
      await page.waitForFunction(() =>
        Array.from(document.querySelectorAll(".account-wizard option")).some(
          (option) => option.value === "ed25519",
        ),
      );
      assert.equal(await algorithm.inputValue(), "ed25519");
      assert.ok(
        await wizard
          .getByRole("button", {
            name: uiText("Generate recovery phrase"),
            exact: true,
          })
          .isEnabled(),
      );
    },
  );
  await wizard
    .getByLabel("Wallet name", { exact: true })
    .fill("Local smoke wallet");
  await wizard.getByLabel("Recovery Phrase Length").selectOption("12");
  await wizard
    .getByRole("button", {
      name: uiText("Generate recovery phrase"),
      exact: true,
    })
    .click();
  await wizard.locator(".mnemonic-grid > span").nth(11).waitFor();
  const words = (
    await wizard.locator(".mnemonic-grid > span").allTextContents()
  ).map((word) => word.replace(/^\s*\d+\.\s*/u, "").trim());
  const phrase = words.join(" ");
  secrets.push(phrase);
  await attempt("native derivation shows a 12-word recovery phrase", () => {
    assert.equal(words.length, 12);
    assert.ok(words.every((word) => /^[a-z]+$/u.test(word)));
  });

  if (preAccountWrites !== "enabled") {
    // The backup carries confidential shadow state bound to the endpoint
    // scope, so the wallet refuses to write one under an unverified identity.
    await attempt(
      "backup file is refused while the endpoint identity is unverified",
      async () => {
        await wizard
          .getByRole("button", { name: "Store for iCloud Drive" })
          .click();
        const alert = wizard.getByTestId("backup-download-error");
        await alert.waitFor({ timeout: 30_000 });
        const refused = (await alert.textContent()).trim();
        assert.ok(
          !existsSync(join(downloads, "iroha-icloud-backup.json")),
          "a backup was written under an unverified endpoint identity",
        );
        assert.match(refused, /verified endpoint identity/u);
        return { refused };
      },
    );
  } else {
    await attempt(
      "backup v1 file carries the phrase and an encrypted confidential-wallet section only",
      async () => {
        await wizard
          .getByRole("button", { name: "Store for iCloud Drive" })
          .click();
        const file = join(downloads, "iroha-icloud-backup.json");
        const deadline = Date.now() + 30_000;
        while (!existsSync(file) && Date.now() < deadline) {
          await page.waitForTimeout(250);
        }
        const text = readFileSync(file, "utf8");
        const backup = JSON.parse(text);
        assert.equal(backup.schema, "iroha-demo-wallet-backup/v1");
        assert.equal(backup.mnemonic, phrase);
        assert.equal(backup.wordCount, 12);
        assert.equal(backup.signingAlgorithm, "ed25519");
        assert.equal(
          backup.confidentialWallet.schema,
          "iroha-demo-confidential-wallet-backup/v2",
        );
        assert.equal(backup.confidentialWallet.stateBox.cipher, "AES-256-GCM");
        const box = JSON.stringify(backup.confidentialWallet);
        assert.ok(
          !box.includes(phrase),
          "phrase leaked into the encrypted box",
        );
        assert.ok(!/privateKey|seedHex|spendKey/iu.test(text));
        return { file: "iroha-icloud-backup.json", bytes: text.length };
      },
    );
  }
  await wizard
    .getByLabel(uiText("I stored my recovery phrase safely."), { exact: true })
    .check();
  await wizard
    .getByRole("button", { name: uiText("Save identity"), exact: true })
    .click();
  await page.waitForURL("**#/wallet");
  pass("wallet saved to the test vault and opened");

  savedSession = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("iroha-demo:session")),
  );
  walletAccount = savedSession.accounts.find(
    (account) => account.accountId === savedSession.activeAccountId,
  );
  await attempt("renderer storage and vault file hold no secret", async () => {
    assert.ok(walletAccount?.hasStoredSecret);
    const stored = await page.evaluate(() =>
      JSON.stringify({ ...localStorage }),
    );
    assert.ok(!stored.includes(phrase));
    assert.ok(!/privateKey|recoveryPhrase|mnemonic/iu.test(stored));
    const userData = await app.evaluate(({ app }) => app.getPath("userData"));
    assert.ok(
      realpathSync(userData).startsWith(realpathSync(profile)),
      "userData left the disposable profile",
    );
    const vault = readFileSync(join(userData, "secure-vault.json"), "utf8");
    assert.ok(!vault.includes(phrase));
    assert.ok(!vault.includes(words.slice(0, 3).join(" ")));
    return { userDataInsideProfile: true };
  });

  await attempt(
    "recovery entry derives the same wallet from the phrase",
    async () => {
      await gotoRoute(page, "/account");
      await page
        .getByRole("radio", { name: uiText("Add another wallet"), exact: true })
        .or(
          page.getByRole("button", {
            name: uiText("Add another wallet"),
            exact: true,
          }),
        )
        .first()
        .click();
      const card = page.locator(".account-primary");
      await card
        .getByRole("radio", {
          name: uiText("Restore from recovery phrase"),
          exact: true,
        })
        .or(
          card.getByRole("button", {
            name: uiText("Restore from recovery phrase"),
            exact: true,
          }),
        )
        .first()
        .click();
      await card.locator(".restore-panel textarea").fill(phrase);
      await card
        .getByRole("button", {
          name: uiText("Load recovery phrase"),
          exact: true,
        })
        .click();
      const restoredId = (
        await card
          .locator(".wizard-review-item")
          .filter({ hasText: "I105 Account ID" })
          .locator(".meta-value")
          .textContent()
      ).trim();
      const expected = await page.evaluate(
        (input) => window.iroha.deriveAccountAddress(input),
        {
          domain: walletAccount.domain,
          publicKeyHex: walletAccount.publicKeyHex,
          networkPrefix: RELEASE_NETWORK_PREFIX,
          signingAlgorithm: walletAccount.signingAlgorithm,
        },
      );
      assert.ok(
        restoredId === walletAccount.accountId ||
          restoredId === expected?.i105AccountId ||
          restoredId === expected?.accountId,
        "restored account differs from the created wallet",
      );
      await card.getByRole("button", { name: "Reset" }).first().click();
      await gotoRoute(page, "/wallet");
      return { restoredMatches: true };
    },
  );

  await attempt(
    `first-launch write gate is ${expectedWrites} (${options.scenario})`,
    async () => {
      const gates = await readGates(page);
      report.firstLaunchGates = gates;
      assert.equal(gates.send, expectedWrites);
      assert.equal(gates.staking, expectedWrites);
      assert.equal(gates.bridgeStaking?.gate, expectedWrites);
      return gates;
    },
  );

  for (const locale of locales) {
    await attempt(`staking screen renders ${locale} labels`, async () => {
      const result = await checkStakingTranslations(page, messages, locale);
      report[`staking-${locale}`] = result;
      assert.deepEqual(result.missing, [], "translated labels not rendered");
      assert.deepEqual(
        result.leaked,
        [],
        "English fallback for translated keys",
      );
      assert.deepEqual(result.placeholders, [], "unreplaced placeholders");
      assert.ok(result.rendered.length >= 8, "too few translated labels");
      return {
        rendered: result.rendered.length,
        untranslated: result.untranslated,
      };
    });
  }
  await setLocale(page, "en-US");

  if (expectedWrites === "enabled") {
    stage = "IrohaConnect pairing";
    await stubNativeConfirmation(app, 1);
    const counterpart = await createConnectCounterpart();
    const approval = counterpart.session.waitForApproval();
    approval.catch(() => undefined);
    await app.evaluate(({ app }, link) => {
      if (process.platform === "darwin") {
        app.emit("open-url", { preventDefault() {} }, link);
      } else {
        app.emit("second-instance", {}, [link]);
      }
    }, counterpart.walletUri);
    const paired = await attempt(
      "IrohaConnect deep link is reviewed and approved against the local relay",
      async () => {
        const dialog = openDialog(page, "Approve connection?");
        await dialog.waitFor();
        const details = await dialog.locator(".kv").allTextContents();
        assert.ok(
          details.some((row) => row.includes(counterpart.preview.sidBase64Url)),
        );
        assert.ok(details.some((row) => row.includes(fixture.networkId)));
        await screenshot(page, "connect-review");
        await dialog
          .getByRole("button", { name: "Approve connection" })
          .click();
        const approved = await Promise.race([
          approval,
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("approval timed out")), 45_000),
          ),
        ]);
        assert.equal(approved.accountId, walletAccount.accountId);
        const confirmations = await confirmationsSeen(app);
        assert.ok(
          confirmations.includes("Connect this app to your wallet?"),
          "native confirmation was not requested",
        );
        return { sid: counterpart.preview.sidBase64Url, confirmations };
      },
    );
    if (paired) {
      const offchainKey = walletOffchainSigningKeyFor(phrase);
      const requestDialog = page.locator("dialog.ui-dialog[open]").filter({
        has: page.getByTestId("header-connect-request-reject"),
      });
      const rawOutcome = (request) =>
        request.then(
          () => "signed",
          (error) => `${error?.name}:${error?.code ?? ""}`,
        );
      await attempt(
        "the app refuses a raw request for an account with no registered signing key",
        async () => {
          assert.equal(
            offchainKey.accountPublicKeyHex.toLowerCase(),
            walletAccount.publicKeyHex.toLowerCase(),
            "smoke derivation does not match the wallet's vault key",
          );
          appSigningKeyView = null;
          const framesBefore = relay.frames(counterpart.preview.sidBase64Url);
          const outcome = await rawOutcome(
            counterpart.session.signRaw(
              "wallet-smoke:raw:v1",
              new TextEncoder().encode("no signing key at the app"),
            ),
          );
          assert.equal(outcome, "ConnectSignRequestError:SIGNING_KEY_REQUIRED");
          assert.deepEqual(
            relay.frames(counterpart.preview.sidBase64Url),
            framesBefore,
            "the app sent a raw request without a signing key",
          );
          return { outcome };
        },
      );
      await attempt(
        "the wallet refuses a raw request while Torii holds no signing key for the account",
        async () => {
          // The app is told a key exists; Torii (the fixture) has none.
          appSigningKeyView = {
            publicKey: offchainKey.publicKey,
            generation: 1,
          };
          const readsBefore = fixture.state.signingKeyReads.length;
          const confirmationsBefore = (await confirmationsSeen(app)).length;
          const outcome = await rawOutcome(
            counterpart.session.signRaw(
              "wallet-smoke:raw:v1",
              new TextEncoder().encode("no signing key in committed state"),
            ),
          );
          assert.equal(outcome, "ConnectSignRequestError:SIGNING_KEY_REQUIRED");
          const reads = fixture.state.signingKeyReads.slice(readsBefore);
          assert.ok(
            reads.some(
              (read) =>
                read.accountId === walletAccount.accountId && !read.registered,
            ),
            "the wallet did not read the account signing key",
          );
          assert.equal(await requestDialog.count(), 0);
          assert.equal(
            (await confirmationsSeen(app)).length,
            confirmationsBefore,
            "a native signing confirmation was requested",
          );
          return { outcome, reads };
        },
      );
      // Register the wallet's derived key, as an operator would on chain.
      fixture.setAccountSigningKey(walletAccount.accountId, {
        public_key: `ed0120${offchainKey.publicKey.toString("hex").toUpperCase()}`,
        generation: 1,
      });
      await attempt(
        "a raw signing request is reviewed and rejected in the wallet",
        async () => {
          const request = counterpart.session.signRaw(
            "wallet-smoke:raw:v1",
            new TextEncoder().encode("harmless wallet smoke message"),
          );
          request.catch(() => undefined);
          const dialog = page.locator("dialog.ui-dialog[open]").filter({
            has: page.getByTestId("header-connect-request-reject"),
          });
          await dialog.waitFor();
          const text = await dialog.textContent();
          assert.ok(text.includes("harmless wallet smoke message"));
          await screenshot(page, "connect-request");
          await page.getByTestId("header-connect-request-reject").click();
          const outcome = await request.then(
            () => "signed",
            (error) => `${error?.name}:${error?.code ?? ""}`,
          );
          assert.match(outcome, /^ConnectSignRequestError/u);
          return { outcome };
        },
      );
      await attempt(
        "a harmless raw signing request is approved and verifies at the app",
        async () => {
          const message = new TextEncoder().encode("wallet smoke approve");
          const request = counterpart.session.signRaw(
            "wallet-smoke:raw:v1",
            message,
          );
          request.catch(() => undefined);
          const dialog = page.locator("dialog.ui-dialog[open]").filter({
            has: page.getByTestId("header-connect-request-reject"),
          });
          await dialog.waitFor();
          await dialog
            .getByRole("button", { name: "Approve and sign" })
            .click();
          const signature = await Promise.race([
            request,
            new Promise((_, reject) =>
              setTimeout(
                () => reject(new Error("signature timed out")),
                30_000,
              ),
            ),
          ]);
          // The SDK resolved only after verifying the envelope against the
          // registered key; it must not also pass as a controller signature.
          assert.equal(signature.length, 64);
          const controllerKey = createPublicKey({
            key: Buffer.concat([
              Buffer.from("302a300506032b6570032100", "hex"),
              Buffer.from(walletAccount.publicKeyHex, "hex"),
            ]),
            format: "der",
            type: "spki",
          });
          assert.equal(
            verifySignature(null, message, controllerKey, signature),
            false,
            "the raw reply is a transaction-key signature over the bare bytes",
          );
          const keyReads = fixture.state.signingKeyReads.filter(
            (read) => read.accountId === walletAccount.accountId,
          );
          return {
            signingKeyReads: keyReads.length,
            registeredReads: keyReads.filter((read) => read.registered).length,
            relayFrames: relay.frames(counterpart.preview.sidBase64Url),
          };
        },
      );
    }
    counterpart.session.close("wallet smoke complete");
  } else {
    await attempt(
      "IrohaConnect pairing stays unavailable while writes are paused",
      async () => {
        const inspection = (await readGates(page)).diagnostic;
        assert.notEqual(inspection.accessMode, "read-write");
      },
    );
  }

  stage = "restart";
  const before = await page.evaluate(() => ({
    session: localStorage.getItem("iroha-demo:session"),
    locale: localStorage.getItem("iroha-demo:locale"),
  }));
  await closeIsolatedWallet(app);
  app = null;
  ({ app, page } = await launchIsolatedWallet({
    electron,
    profile,
    fixture,
    storageKeyHex,
  }));
  watchRenderer(page);
  await attempt(
    "restart restores the saved wallet, connection and locale",
    async () => {
      await page.waitForURL("**#/wallet");
      const after = await page.evaluate(() => ({
        session: localStorage.getItem("iroha-demo:session"),
        locale: localStorage.getItem("iroha-demo:locale"),
      }));
      const restored = JSON.parse(after.session);
      assert.equal(restored.activeAccountId, savedSession.activeAccountId);
      assert.deepEqual(restored.connection, savedSession.connection);
      assert.deepEqual(restored.accounts, JSON.parse(before.session).accounts);
      assert.equal(after.locale, before.locale);
    },
  );
  await attempt(
    "restarted wallet decrypts its test vault for a NetworkId-bound authenticated read",
    async () => {
      const offset = authenticatedReads.length;
      const result = await page.evaluate(
        async (input) => {
          try {
            await window.iroha.getGovernanceUnlockStats(input);
            return "ok";
          } catch (error) {
            return String(error?.message ?? error);
          }
        },
        { ...releaseConnection, accountId: walletAccount.accountId },
      );
      const reads = authenticatedReads.slice(offset);
      if (expectedWrites === "enabled") {
        assert.ok(
          reads.some((read) => read.verified),
          `no verified authenticated read (${result})`,
        );
      }
      return { result: result.slice(0, 200), reads };
    },
  );

  stage = "sakura reduced motion";
  await attempt(
    "the shared sakura layer holds one still frame under reduced motion",
    async () => {
      // Sample the real canvas the shared @iroha/connect-widget field draws.
      const sample = () =>
        page.evaluate(() => {
          const canvas = document.querySelector("canvas.sakura-layer");
          if (!canvas) return null;
          const { width, height } = canvas;
          const data = canvas
            .getContext("2d")
            .getImageData(0, 0, width, height).data;
          let painted = 0;
          let hash = 0x811c9dc5;
          for (let index = 3; index < data.length; index += 4) {
            if (data[index] > 0) painted += 1;
            hash =
              Math.imul(
                hash ^ data[index] ^ (data[index - 1] << 8),
                16777619,
              ) >>> 0;
          }
          return { width, height, painted, hash };
        });
      const settle = async () => {
        await page.reload();
        await page.locator(".app-container").waitFor();
        await page
          .locator("canvas.sakura-layer")
          .waitFor({ state: "attached" });
        await page.waitForTimeout(1_000);
      };
      await page.emulateMedia({ reducedMotion: "reduce" });
      await settle();
      const still = [await sample()];
      await page.waitForTimeout(1_500);
      still.push(await sample());
      await screenshot(page, "sakura-reduced-motion");
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await settle();
      const moving = [await sample()];
      await page.waitForTimeout(1_500);
      moving.push(await sample());
      assert.ok(still[0]?.painted > 0, "reduced-motion sakura frame is blank");
      assert.deepEqual(still[1], still[0], "sakura moved under reduced motion");
      assert.notEqual(
        moving[1]?.hash,
        moving[0]?.hash,
        "sakura did not animate without reduced motion",
      );
      return { still, moving };
    },
  );

  if (!options["no-matrix"]) {
    for (const [scenario, expectation] of Object.entries(IDENTITY_SCENARIOS)) {
      stage = `matrix ${scenario}`;
      fixture.setScenario(scenario);
      await page.reload();
      await page.locator(".app-container").waitFor();
      let row;
      try {
        const gates = await readGates(page);
        const ok =
          gates.send === expectation.writes &&
          gates.staking === expectation.writes &&
          gates.bridgeStaking?.gate === expectation.writes;
        row = { scenario, expected: expectation.writes, ...gates, ok };
      } catch (error) {
        row = {
          scenario,
          expected: expectation.writes,
          ok: false,
          error: redact(error.message),
        };
      }
      row.governanceReads = fixture.state.governanceReads.filter(
        (read) => read.scenario === scenario,
      ).length;
      report.matrix.push(row);
      console.log(
        `${row.ok ? "PASS" : "FAIL"} scenario ${scenario}: expected ${row.expected}, send=${row.send}, staking=${row.staking}, bridge=${row.bridgeStaking?.gate}, status=${row.diagnostic?.identityStatus ?? row.error}`,
      );
      await screenshot(page, `matrix-${scenario}`);
    }
    fixture.setScenario("agreement");
  }

  report.blockedNetwork = readBlockedNetwork(profile);
  report.unansweredFixtureRoutes = fixture.unanswered();
  await attempt("no destination outside loopback was attempted", () => {
    assert.deepEqual(
      report.blockedNetwork.filter((entry) => entry.reason !== "dns lookup"),
      [],
    );
  });
} catch (error) {
  fail(`stopped during ${stage}`, error);
  if (page && !page.isClosed()) {
    await screenshot(page, "failure");
    report.failureState = await page
      .evaluate(() => ({
        route: location.hash.split("?")[0],
        alerts: [...document.querySelectorAll('[role="alert"], .helper.error')]
          .map((element) => element.textContent.trim())
          .slice(0, 10),
      }))
      .catch(() => null);
    if (report.failureState) {
      report.failureState.alerts = report.failureState.alerts.map(redact);
    }
  }
} finally {
  await closeIsolatedWallet(app).catch(() => undefined);
  relay.closeAll();
  report.fixtureFailures = fixture.state.failures;
  report.governanceReads = fixture.state.governanceReads;
  report.relayEvents = relay.events.length;
  report.requestCount = fixture.state.requests.length;
  await fixture.close();
  report.profileRemoved = (() => {
    rmSync(profile, { recursive: true, force: true });
    return !existsSync(profile);
  })();
  const matrixFailures = report.matrix.filter((row) => !row.ok);
  report.ok = report.failures.length === 0 && matrixFailures.length === 0;
  const text = redact(JSON.stringify(report, null, 2));
  writeFileSync(
    join(outputRoot, `wallet-local-smoke-${options.scenario}.json`),
    text,
  );
  console.log(
    `wallet-local-smoke ${report.ok ? "passed" : "failed"}: ${report.checks.filter((check) => check.ok).length}/${report.checks.length} checks, matrix ${report.matrix.filter((row) => row.ok).length}/${report.matrix.length}; report ${join(outputRoot, `wallet-local-smoke-${options.scenario}.json`)}`,
  );
  process.exitCode = report.ok ? 0 : 1;
}
