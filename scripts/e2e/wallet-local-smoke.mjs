#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createServer } from "node:https";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import {
  createCurrentReadApiFixture,
  createLocalFixtureTls,
  verifyCurrentReadApiBridge,
} from "./current-read-api-fixture.mjs";
// Playwright debug logs can include secret fill arguments before error handling.
if (["DEBUG", "DEBUG_FILE", "PWDEBUG"].some((key) => process.env[key])) {
  throw new Error(
    "Disable Playwright debug logging before running the wallet smoke check.",
  );
}
const { _electron: electron } = await import("playwright");
// Uses temporary local identities and a read-only loopback fixture. The real
// preload, native cryptography and file handlers use an isolated test vault.
const root = fileURLToPath(new URL("../../", import.meta.url));
const method = process.argv[2] || "written";
if (!["written", "encrypted"].includes(method))
  throw new Error("Use written or encrypted.");
const outputRoot = join(
  root,
  "output/wallet-ux-verification",
  "isolated-" + method,
);
mkdirSync(outputRoot, { recursive: true });
const cwd = mkdtempSync(join(tmpdir(), "wallet-final-flow-"));
const encryptedMode = method === "encrypted";
const backupPath = join(cwd, "roundtrip-backup.json");
const backupPassword = "  🔒 " + randomBytes(24).toString("base64url") + "  ";
let phrase = "";
let recoveryWords = [];
const redact = (value) => {
  let text = String(value);
  for (const secret of [backupPassword, phrase, ...recoveryWords]) {
    if (secret) text = text.split(secret).join("[redacted]");
  }
  return text;
};
const fillSecret = async (locator, value, stage) => {
  try {
    await locator.fill(value);
  } catch {
    // Playwright fill errors may include the exact argument in their call log.
    throw new Error(`${stage} failed.`);
  }
};
const networkId =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
const fixtureTls = createLocalFixtureTls(cwd);
const readApiFixture = await createCurrentReadApiFixture({
  tls: fixtureTls,
  networkId,
});
const requests = [];
const server = createServer(fixtureTls.options, (req, res) => {
  const canonicalAuth = [
    "x-iroha-account",
    "x-iroha-signature",
    "x-iroha-timestamp-ms",
    "x-iroha-nonce",
  ].every(
    (name) =>
      typeof req.headers[name] === "string" && req.headers[name].length > 0,
  );
  const accountQuery = /^\/v1\/accounts\/([^/]+)\/assets\/query$/.exec(
    new URL(req.url, "http://localhost").pathname,
  );
  const readOnlyQuery =
    req.method === "POST" && canonicalAuth && accountQuery !== null;
  requests.push({
    method: req.method,
    path: req.url,
    canonicalAuth,
    readOnlyQuery,
  });
  res.setHeader("Content-Type", "application/json");
  if (req.method === "GET" && req.url === "/v1/accounts/capabilities")
    res.end(
      JSON.stringify({
        schema_version: 1,
        network_id: networkId,
        network_prefix: 369,
        allowed_signing: ["ed25519"],
      }),
    );
  else if (req.method === "GET" && req.url === "/v1/explorer/blocks/1")
    res.end(
      JSON.stringify({ height: 1, hash: networkId, prev_block_hash: null }),
    );
  else if (req.method === "GET" && req.url === "/openapi.json")
    res.end(JSON.stringify({ openapi: "3.1.0", paths: {} }));
  else if (readOnlyQuery)
    res.end(JSON.stringify({ items: [], next_cursor: null }));
  else {
    res.statusCode = 404;
    res.end("{}");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const endpoint = `https://127.0.0.1:${server.address().port}`;
const env = {
  ...process.env,
  NODE_EXTRA_CA_CERTS: readApiFixture.caPath,
  IROHA_WALLET_TEST_PROFILE: cwd,
  IROHA_WALLET_TEST_STORAGE_KEY: randomBytes(32).toString("hex"),
};
const args = ["-r", join(root, "scripts/e2e/isolated-electron.cjs"), root];
// A first native call in each real Electron process may spend up to 60s on
// the SDK's dirty-source verification before the renderer can respond.
const appTimeout = 75_000;
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_RENDERER_URL;
let app;
let page;
const closeApp = async (instance) => {
  const child = instance.process();
  const exited =
    child.exitCode !== null || child.signalCode !== null
      ? Promise.resolve()
      : new Promise((resolve) => child.once("exit", resolve));
  let timeout;
  let forced = false;
  try {
    await Promise.race([
      Promise.all([instance.close().catch(() => undefined), exited]),
      new Promise((resolve) => {
        timeout = setTimeout(() => {
          forced = true;
          // Playwright owns a detached process group on Unix. Include its
          // network helpers, which otherwise retain stdio after main exits.
          try {
            if (process.platform === "win32") {
              execFileSync(
                "taskkill",
                ["/pid", String(child.pid), "/T", "/F"],
                { stdio: "ignore" },
              );
            } else {
              process.kill(-child.pid, "SIGKILL");
            }
          } catch (error) {
            if (error.code !== "ESRCH") throw error;
          }
          resolve();
        }, 10000);
      }),
    ]);
    // A kill request is asynchronous. Do not race a new launch against the
    // prior instance still holding this temporary profile's singleton lock.
    await exited;
    if (forced) {
      child.stdout?.destroy();
      child.stderr?.destroy();
    }
  } finally {
    clearTimeout(timeout);
  }
};
const report = {
  profileIsolation: "temporary profile and per-run test storage key",
  fixtureEndpoint: endpoint,
  backupMethod: encryptedMode ? "encrypted" : "written",
  dialogSelection: encryptedMode
    ? "controlled temporary save location; no open dialog"
    : "unused",
  checks: [],
  errors: [],
};
const recordCheck = (...checks) => {
  report.checks.push(...checks);
  for (const check of checks) console.log(`PASS: ${check}`);
};
try {
  app = await electron.launch({ args, cwd, env, timeout: appTimeout });
  page = await app.firstWindow();
  page.setDefaultTimeout(appTimeout);
  page.on("pageerror", (e) => report.errors.push(redact(e.message)));
  // Language and appearance live in Settings, opened from the header network chip.
  await page.getByTestId("network-status-chip").click();
  await page.getByTestId("locale-select").selectOption("en-US");
  await page.getByTestId("appearance-select").selectOption("light");
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "light",
  );
  assert.equal(
    await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource),
    "light",
  );
  recordCheck("native light override");
  if (process.argv.includes("--public-preset")) {
    assert.equal(
      await page.getByTestId("network-profile-select").inputValue(),
      "taira-testnet",
    );
    await page
      .getByTestId("settings-network-status")
      .filter({ hasText: /Connected/ })
      .waitFor();
    const accountCount = await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem("iroha-demo:session:v1"));
      return saved?.accounts.length ?? 0;
    });
    assert.equal(accountCount, 0);
    const connection = {
      toriiUrl: await page.getByTestId("settings-torii-url-input").inputValue(),
      chainId: await page.getByLabel("Chain ID", { exact: true }).inputValue(),
      networkId: await page
        .getByLabel("NetworkId", { exact: true })
        .inputValue(),
      networkPrefix: Number(
        await page.getByLabel("Network Prefix", { exact: true }).inputValue(),
      ),
    };
    assert.equal(connection.toriiUrl, "https://taira.sora.org");
    assert.equal(connection.networkId, networkId);
    const inspection = await page.evaluate(
      (input) => window.iroha.inspectEndpoint(input),
      connection,
    );
    assert.equal(inspection.accessMode, "read-write");
    assert.equal(inspection.observed?.networkId, networkId);
    assert.equal(inspection.observed?.networkPrefix, 369);
    assert.equal(
      inspection.observed?.genesisHash,
      networkId.slice(5, 69).toLowerCase(),
    );
    assert.deepEqual(
      inspection.evidence.map((entry) => entry.source),
      ["account-capabilities-v1"],
    );
    await page.getByRole("link", { name: "Open wallet", exact: true }).click();
    await page
      .locator(".setup-stage summary")
      .filter({ hasText: /^Advanced$/u })
      .click();
    await page
      .getByRole("option", { name: "Ed25519", exact: true })
      .waitFor({ state: "attached" });
    assert.equal(
      await page.getByLabel("Signing algorithm").inputValue(),
      "ed25519",
    );
    assert.ok(
      await page
        .getByRole("button", { name: "Create wallet", exact: true })
        .last()
        .isEnabled(),
    );
    recordCheck(
      "public TAIRA preset connected and Ed25519 offered before any account exists",
    );
    await page.getByTestId("network-status-chip").click();
  }
  // Use the visible Settings flow to select a local, read-only fixture endpoint.
  await page.locator(".settings-advanced > summary").click();
  await page.getByTestId("settings-torii-url-input").fill(endpoint);
  await page.getByRole("button", { name: "Check & Save", exact: true }).click();
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("button")).some(
      (b) => b.textContent.trim() === "Check & Save" && !b.disabled,
    ),
  );
  // The brand link returns first-launch users to the creation wizard.
  await page.getByRole("link", { name: "Open wallet", exact: true }).click();
  const algorithms = await page.evaluate(
    (config) => window.iroha.getWalletSigningAlgorithms(config),
    { toriiUrl: endpoint, networkId, networkPrefix: 369 },
  );
  assert.deepEqual(
    algorithms.filter((option) => option.isDefault).map((option) => option.id),
    ["ed25519"],
  );
  recordCheck(
    "wallet-preferred admitted algorithm and current native SDK support",
  );
  await page
    .getByRole("button", { name: "Create wallet", exact: true })
    .last()
    .waitFor({ state: "visible" });
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("button")).some(
      (b) => b.textContent.trim() === "Create wallet" && !b.disabled,
    ),
  );
  await page
    .getByLabel("Wallet name", { exact: true })
    .fill("Local verification wallet");
  await page
    .getByRole("button", { name: "Create wallet", exact: true })
    .last()
    .click();
  await page.locator(".mnemonic-grid > span").first().waitFor();
  const words = await page.locator(".mnemonic-grid > span").allTextContents();
  phrase = words
    .map((word) => word.replace(/^\s*\d+\.\s*/, "").trim())
    .join(" ");
  recoveryWords = phrase.split(" ");
  assert.equal(words.length, 24);
  recordCheck("native derivation and 24-word default");
  if (encryptedMode) {
    await app.evaluate(({ dialog }, filePath) => {
      dialog.walletSmokeOpenDialogs = 0;
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      dialog.showOpenDialog = async () => {
        dialog.walletSmokeOpenDialogs += 1;
        return { canceled: false, filePaths: [filePath] };
      };
    }, backupPath);
    await page
      .getByRole("button", { name: "Save encrypted backup", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await fillSecret(
      dialog.getByLabel("Backup password", { exact: true }),
      backupPassword,
      "Entering export password",
    );
    await dialog
      .getByLabel("Confirm password", { exact: true })
      .fill("Incorrect verification password");
    await dialog
      .getByRole("button", { name: "Save encrypted backup", exact: true })
      .click();
    await dialog.getByRole("alert").waitFor();
    recordCheck("mismatched password re-entry rejected before saving");
    await fillSecret(
      dialog.getByLabel("Backup password", { exact: true }),
      backupPassword,
      "Entering export password",
    );
    await fillSecret(
      dialog.getByLabel("Confirm password", { exact: true }),
      backupPassword,
      "Re-entering export password",
    );
    await dialog
      .getByRole("button", { name: "Save encrypted backup", exact: true })
      .click();
    // The dialog re-reads the exact file it saved and closes once that file
    // unlocks to the generated identity; there is no second file picker.
    await dialog.waitFor({ state: "hidden" });
    const encrypted = readFileSync(backupPath, "utf8");
    assert.ok(!encrypted.includes(phrase));
    assert.ok(!encrypted.includes(backupPassword));
    recordCheck("preload scrypt/AES-GCM export writes ciphertext only");
    assert.equal(
      await app.evaluate(({ dialog }) => dialog.walletSmokeOpenDialogs),
      0,
    );
    recordCheck(
      "saved encrypted file re-read and verified without a second file picker",
    );
  } else {
    await page
      .getByRole("button", { name: "Verify written backup", exact: true })
      .click();
    await page.waitForFunction(
      () => document.querySelectorAll(".word-check label").length === 3,
    );
    const labels = page.locator(".word-check label");
    for (let i = 0; i < 3; i++) {
      const number = Number((await labels.nth(i).innerText()).match(/\d+/)[0]);
      assert.ok(Number.isInteger(number) && number >= 1 && number <= 24);
      await fillSecret(
        labels.nth(i).locator("input"),
        recoveryWords[number - 1],
        "Entering written backup word",
      );
    }
    await page
      .getByRole("button", { name: "Verify backup", exact: true })
      .click();
  }
  // Verification saves to the secure vault automatically; no Finish screen.
  await page.waitForURL("**#/wallet");
  recordCheck("verified backup and secure-vault save");
  const persisted = await page.evaluate(() =>
    JSON.stringify({ ...localStorage }),
  );
  assert.ok(!persisted.includes(phrase));
  assert.ok(!persisted.includes(backupPassword));
  assert.ok(
    requests.every(
      (request) => request.method === "GET" || request.readOnlyQuery,
    ),
  );
  assert.ok(!/privateKeyHex|recoveryPhrase|mnemonic/.test(persisted));
  recordCheck("renderer persistence contains no phrase or private key");
  const savedSession = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("iroha-demo:session:v1")),
  );
  const savedAccount = savedSession.accounts.find(
    (account) => account.accountId === savedSession.activeAccountId,
  );
  assert.ok(savedAccount);
  await verifyCurrentReadApiBridge({
    page,
    fixture: readApiFixture,
    networkId,
    accountId: savedAccount.accountId,
  });
  recordCheck(
    "three public SCCP reads over verified local HTTPS without credentials",
  );
  recordCheck(
    "five vault-authenticated offline reads preserve original bytes across preload",
  );

  await page.getByTestId("network-status-chip").click();
  await page.getByTestId("appearance-select").selectOption("dark");
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "dark",
  );
  assert.equal(
    await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource),
    "dark",
  );
  recordCheck("native dark override");
  await page.getByRole("link", { name: "Open wallet", exact: true }).click();
  await page.waitForURL("**#/wallet");
  await page.screenshot({
    path: join(outputRoot, "wallet-dark.png"),
  });
  // Exercise the simplified surfaces using the saved local wallet. The
  // fixture deliberately cannot authorize a ledger mutation.
  const navigation = page.locator(".desktop-sidebar");
  await navigation.getByRole("link", { name: "Kaigi", exact: true }).click();
  await page.getByRole("heading", { name: "Meet with anyone" }).waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "New meeting", exact: true })
      .isDisabled(),
    true,
  );
  assert.equal(await page.locator(".kaigi-options").getAttribute("open"), null);
  assert.equal(
    await page.locator(".kaigi-advanced").getAttribute("open"),
    null,
  );
  await page.getByLabel("Join with an invite link").fill("invalid-invite");
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await page.locator(".kaigi-lobby").waitFor();
  assert.equal(await page.locator(".kaigi-call").count(), 0);
  await page.getByLabel("Join with an invite link").fill("");
  await page.screenshot({
    path: join(outputRoot, "kaigi-lobby.png"),
  });
  recordCheck(
    "Kaigi lobby, closed advanced controls, invalid invite and local-wallet write guard",
  );

  await navigation.getByRole("link", { name: "Staking", exact: true }).click();
  await page.getByLabel("Amount (XOR)", { exact: true }).waitFor();
  assert.equal(
    await page.locator("#staking-validator-chooser").isVisible(),
    false,
  );
  await page.getByTestId("staking-change-validator").click();
  assert.equal(
    await page.locator("#staking-validator-chooser").isVisible(),
    true,
  );
  await page.getByTestId("staking-change-validator").click();
  recordCheck("amount-first staking with optional validator chooser");

  await page.getByTestId("network-status-chip").click();
  await page.getByTestId("settings-network-details-link").click();
  await page.waitForURL("**#/network");
  assert.equal(
    await page.getByTestId("workspace-parent-link").innerText(),
    "Settings",
  );
  await page.getByTestId("workspace-parent-link").click();
  await page.waitForURL("**#/settings");
  await page.getByRole("link", { name: "Open wallet", exact: true }).click();
  recordCheck("network hub and parent navigation");
  report.native = await app.evaluate(({ app, BrowserWindow, safeStorage }) => ({
    userData: app.getPath("userData"),
    visible: BrowserWindow.getAllWindows()[0].isVisible(),
    secureStorage: safeStorage.isEncryptionAvailable(),
  }));
  const vault = readFileSync(
    join(report.native.userData, "secure-vault.json"),
    "utf8",
  );
  assert.ok(!vault.includes(phrase));
  assert.ok(!vault.includes(backupPassword));
  recordCheck("vault file contains no phrase or backup password");
  if (encryptedMode) {
    const encryptedJson = readFileSync(backupPath, "utf8");
    const preview = await page.evaluate(
      async (input) => window.iroha.prepareEncryptedBackupImport(input),
      {
        encryptedJson,
        password: backupPassword,
        networkId,
        networkPrefix: 369,
      },
    );
    assert.ok(!JSON.stringify(preview).includes(phrase));
    assert.ok(
      !/privateKeyHex|recoveryPhrase|mnemonic/.test(JSON.stringify(preview)),
    );
    const restored = await page.evaluate(
      async (input) => window.iroha.confirmEncryptedBackupImport(input),
      { importToken: preview.importToken, networkId, networkPrefix: 369 },
    );
    assert.deepEqual(restored.identity, preview.identity);
    const replay = await page.evaluate(
      async (input) => {
        try {
          await window.iroha.confirmEncryptedBackupImport(input);
          return false;
        } catch {
          return true;
        }
      },
      { importToken: preview.importToken, networkId, networkPrefix: 369 },
    );
    assert.equal(replay, true);
    recordCheck(
      "opaque import confirms exact public preview and rejects token replay",
    );
  }
  phrase = "";
  await closeApp(app);
  recordCheck("test application exits before restart");
  app = null;
  app = await electron.launch({ args, cwd, env, timeout: appTimeout });
  const restarted = await app.firstWindow();
  restarted.setDefaultTimeout(appTimeout);
  restarted.on("pageerror", (e) => report.errors.push(redact(e.message)));
  await restarted.waitForFunction(
    () => document.documentElement.dataset.theme === "dark",
  );
  assert.equal(
    await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource),
    "dark",
  );
  await restarted.waitForURL("**#/wallet");
  const restartedSession = await restarted.evaluate(() =>
    JSON.parse(localStorage.getItem("iroha-demo:session:v1")),
  );
  assert.equal(restartedSession.activeAccountId, savedAccount.accountId);
  assert.deepEqual(restartedSession.connection, savedSession.connection);
  const restartedAccount = restartedSession.accounts.find(
    (account) => account.accountId === restartedSession.activeAccountId,
  );
  assert.equal(restartedAccount.publicKeyHex, savedAccount.publicKeyHex);
  assert.equal(
    restartedAccount.signingAlgorithm,
    savedAccount.signingAlgorithm,
  );
  const readOffset = requests.length;
  const restartedAssets = await restarted.evaluate(
    async (input) => window.iroha.fetchAccountAssets(input),
    {
      toriiUrl: endpoint,
      accountId: savedAccount.accountId,
      networkId,
      networkPrefix: 369,
      limit: 50,
    },
  );
  assert.deepEqual(restartedAssets.items, []);
  assert.equal(restartedAssets.nextCursor, null);
  assert.ok(
    requests
      .slice(readOffset)
      .some(
        (request) =>
          request.method === "POST" &&
          request.readOnlyQuery &&
          request.canonicalAuth &&
          decodeURIComponent(new URL(request.path, endpoint).pathname) ===
            `/v1/accounts/${savedAccount.accountId}/assets/query`,
      ),
    "restarted wallet decrypts the vault and authenticates an assets read",
  );
  recordCheck(
    "restart preserves exact public identity and decrypts vault for authenticated read",
  );
  recordCheck("restart restores dark override and local wallet");
  report.requests = requests;
  report.currentReadApiRequests = readApiFixture.requests;
  assert.ok(
    requests.every(
      (request) => request.method === "GET" || request.readOnlyQuery,
    ),
  );
  assert.equal(report.errors.length, 0);
  report.ok = true;
} catch (error) {
  report.ok = false;
  report.failure = redact(error);
  if (page && !page.isClosed()) {
    report.visibleErrors = (
      await page.locator('[role="alert"], .helper.error').allTextContents()
    ).map(redact);
    report.failureState = await page.evaluate(() => {
      const saved = JSON.parse(
        localStorage.getItem("iroha-demo:session:v1") || "null",
      );
      return {
        route: location.hash.split("?")[0],
        status: [...document.querySelectorAll('[role="status"]')].map(
          (element) => element.textContent,
        ),
        accountCount: saved?.accounts?.length || 0,
        activeAccount: Boolean(saved?.activeAccountId),
        verificationFields:
          document.querySelectorAll(".word-check input").length,
      };
    });
    report.failureState.status = report.failureState.status.map(redact);
  }
  console.error(
    JSON.stringify({
      failure: report.failure,
      checks: report.checks,
      visibleErrors: report.visibleErrors,
      state: report.failureState,
    }),
  );
  throw new Error(report.failure);
} finally {
  if (app) await closeApp(app);
  server.close();
  await readApiFixture.close();
  rmSync(cwd, { recursive: true, force: true });
  writeFileSync(
    join(outputRoot, "wallet-flow.json"),
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
}
