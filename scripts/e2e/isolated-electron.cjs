// Playwright loads this test module before the wallet's ordinary main entry.
// Use a per-profile test key so restart exercises the vault file without
// consulting the user's Keychain or changing the system's iroha: handler.
const { app, safeStorage } = require("electron");
const {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} = require("node:crypto");
const { realpathSync } = require("node:fs");

const profile = process.env.IROHA_WALLET_TEST_PROFILE;
const keyHex = process.env.IROHA_WALLET_TEST_STORAGE_KEY;
if (
  !profile ||
  realpathSync(profile) !== realpathSync(process.cwd()) ||
  !/^[0-9a-f]{64}$/.test(keyHex ?? "")
) {
  throw new Error(
    "The isolated Electron test needs its own profile and storage key.",
  );
}
const key = Buffer.from(keyHex, "hex");
delete process.env.IROHA_WALLET_TEST_STORAGE_KEY;
app.setPath("appData", profile);
app.commandLine.appendSwitch("use-mock-keychain");
app.setAsDefaultProtocolClient = () => false;
safeStorage.isEncryptionAvailable = () => true;
safeStorage.encryptString = (text) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(text, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
};
safeStorage.decryptString = (bytes) => {
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([
    decipher.update(bytes.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
};
