import { safeStorage } from "electron";
import { AccountAddress } from "@iroha/iroha-js";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { delimiter, dirname, join } from "node:path";

const SECURE_VAULT_FILENAME = "secure-vault.json";
const SECURE_VAULT_SCHEMA = "iroha-demo-secure-vault/v1";
const ACCOUNT_SECRET_SCHEMA = "iroha-demo-account-secret/v1";
const KAIGI_HOST_SESSION_SECRET_SCHEMA =
  "iroha-demo-kaigi-host-session-secret/v1";
const DEFAULT_SIGNING_ALGORITHM = "ed25519";
/** Vault name of a previous-form account ID, up to its Ed25519 public key. */
const PREVIOUS_ED25519_ACCOUNT_NAME = "account:0x02000120";
const WINDOWS_DPAPI_ENVELOPE = "win-dpapi:";
const WSL_KERNEL_MARKER_RE = /microsoft|wsl/i;
const WINDOWS_POWERSHELL_SUBPATH = [
  "System32",
  "WindowsPowerShell",
  "v1.0",
  "powershell.exe",
];
const WSL_WINDOWS_POWERSHELL_PATH =
  "/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe";

const WINDOWS_DPAPI_PROTECT_SCRIPT = `
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Security
$plainText = [Console]::In.ReadToEnd()
$plainBytes = [Text.Encoding]::UTF8.GetBytes($plainText)
$protectedBytes = [Security.Cryptography.ProtectedData]::Protect($plainBytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
[Console]::Out.Write([Convert]::ToBase64String($protectedBytes))
`;

const WINDOWS_DPAPI_UNPROTECT_SCRIPT = `
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Security
$protectedBase64 = [Console]::In.ReadToEnd().Trim()
$protectedBytes = [Convert]::FromBase64String($protectedBase64)
$plainBytes = [Security.Cryptography.ProtectedData]::Unprotect($protectedBytes, $null, [Security.Cryptography.DataProtectionScope]::CurrentUser)
[Console]::Out.Write([Text.Encoding]::UTF8.GetString($plainBytes))
`;

const trimString = (value: unknown): string => String(value ?? "").trim();

const unique = (values: string[]): string[] => {
  const seen = new Set<string>();
  return values.filter((value) => {
    if (!value || seen.has(value)) {
      return false;
    }
    seen.add(value);
    return true;
  });
};

const detectWsl = (platform: NodeJS.Platform): boolean => {
  if (platform !== "linux") {
    return false;
  }
  if (process.env["WSL_INTEROP"] || process.env["WSL_DISTRO_NAME"]) {
    return true;
  }
  try {
    return WSL_KERNEL_MARKER_RE.test(
      readFileSync("/proc/sys/kernel/osrelease", "utf8"),
    );
  } catch {
    return false;
  }
};

const windowsPowerShellCandidates = (): string[] => {
  const systemRoot = process.env["SystemRoot"] || process.env["SYSTEMROOT"];
  const pathCandidates =
    process.env["PATH"]
      ?.split(delimiter)
      .filter(Boolean)
      .map((pathEntry) => join(pathEntry, "powershell.exe"))
      .filter((candidate) => existsSync(candidate)) ?? [];
  return unique([
    ...(systemRoot ? [join(systemRoot, ...WINDOWS_POWERSHELL_SUBPATH)] : []),
    ...pathCandidates,
    WSL_WINDOWS_POWERSHELL_PATH,
    "powershell.exe",
  ]);
};

const hasWindowsPowerShellCommand = (): boolean =>
  windowsPowerShellCandidates().some(
    (candidate) => candidate !== "powershell.exe" && existsSync(candidate),
  );

const normalizeAccountSecretStorageKey = (accountId: string): string => {
  const literal = trimString(accountId);
  if (!literal) {
    throw new Error("accountId is required.");
  }
  const canonicalHex =
    AccountAddress.parseEncoded(literal).address.canonicalHex();
  return `account:${canonicalHex}`;
};

const normalizeKaigiHostSessionSecretId = (value: unknown): string => {
  if (typeof value !== "string" || !/^[0-9a-f]{32}$/.test(value)) {
    throw new Error(
      "secretId must be an exact 128-bit lowercase hexadecimal identifier.",
    );
  }
  return value;
};

const requireCanonicalBase64Url = (
  value: unknown,
  label: string,
  byteLength: number,
): string => {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error(`${label} must be canonical unpadded base64url.`);
  }
  const decoded = Buffer.from(value, "base64url");
  if (
    decoded.length !== byteLength ||
    decoded.toString("base64url") !== value
  ) {
    throw new Error(
      `${label} must encode exactly ${byteLength} bytes as canonical unpadded base64url.`,
    );
  }
  return value;
};

const normalizeKaigiHostSessionSecretMaterial = (
  input: KaigiHostSessionSecretMaterial,
): KaigiHostSessionSecretMaterial => ({
  inviteSecretBase64Url: requireCanonicalBase64Url(
    input.inviteSecretBase64Url,
    "inviteSecretBase64Url",
    24,
  ),
  hostKaigiKeys: {
    publicKeyBase64Url: requireCanonicalBase64Url(
      input.hostKaigiKeys?.publicKeyBase64Url,
      "hostKaigiKeys.publicKeyBase64Url",
      32,
    ),
    privateKeyBase64Url: requireCanonicalBase64Url(
      input.hostKaigiKeys?.privateKeyBase64Url,
      "hostKaigiKeys.privateKeyBase64Url",
      32,
    ),
  },
});

const normalizeHex = (value: string, label: string): string => {
  const normalized = trimString(value).replace(/^0x/i, "");
  if (!/^[0-9a-f]+$/i.test(normalized) || normalized.length % 2 !== 0) {
    throw new Error(`${label} must be an even-length hex string.`);
  }
  return normalized.toLowerCase();
};

const normalizeSigningAlgorithm = (value: unknown): string => {
  if (value === null || value === undefined || value === "") {
    return DEFAULT_SIGNING_ALGORITHM;
  }
  if (typeof value !== "string") {
    throw new Error("signingAlgorithm must be a string.");
  }
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return DEFAULT_SIGNING_ALGORITHM;
  }
  if (!/^[\x20-\x7e]{1,128}$/.test(normalized)) {
    throw new Error("signingAlgorithm must use printable ASCII.");
  }
  return normalized;
};

const encodeAccountSecretMaterial = (input: AccountSecretMaterial): string =>
  JSON.stringify({
    schema: ACCOUNT_SECRET_SCHEMA,
    privateKeyHex: normalizeHex(input.privateKeyHex, "privateKeyHex"),
    signingAlgorithm: normalizeSigningAlgorithm(input.signingAlgorithm),
  });

const decodeAccountSecretMaterial = (raw: string): AccountSecretMaterial => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Stored account secret is not valid JSON.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !hasExactKeys(parsed as Record<string, unknown>, [
      "schema",
      "privateKeyHex",
      "signingAlgorithm",
    ])
  ) {
    throw new Error("Stored account secret shape is invalid.");
  }
  const record = parsed as Record<string, unknown>;
  if (record.schema !== ACCOUNT_SECRET_SCHEMA) {
    throw new Error("Stored account secret schema is unsupported.");
  }
  if (
    typeof record.privateKeyHex !== "string" ||
    typeof record.signingAlgorithm !== "string" ||
    !record.signingAlgorithm.trim()
  ) {
    throw new Error("Stored account secret material is invalid.");
  }
  const privateKeyHex = normalizeHex(record.privateKeyHex, "privateKeyHex");
  const signingAlgorithm = normalizeSigningAlgorithm(record.signingAlgorithm);
  if (
    privateKeyHex !== record.privateKeyHex ||
    signingAlgorithm !== record.signingAlgorithm
  ) {
    throw new Error("Stored account secret material is not canonical.");
  }
  return {
    privateKeyHex,
    signingAlgorithm,
  };
};

const encodeKaigiHostSessionSecretMaterial = (
  input: KaigiHostSessionSecretMaterial,
): string => {
  const normalized = normalizeKaigiHostSessionSecretMaterial(input);
  return JSON.stringify({
    schema: KAIGI_HOST_SESSION_SECRET_SCHEMA,
    inviteSecretBase64Url: normalized.inviteSecretBase64Url,
    hostKaigiKeys: normalized.hostKaigiKeys,
  });
};

const hasExactKeys = (
  value: Record<string, unknown>,
  expected: readonly string[],
): boolean => {
  const actual = Object.keys(value).sort();
  const canonicalExpected = [...expected].sort();
  return (
    actual.length === canonicalExpected.length &&
    actual.every((key, index) => key === canonicalExpected[index])
  );
};

const decodeKaigiHostSessionSecretMaterial = (
  raw: string,
): KaigiHostSessionSecretMaterial => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Stored Kaigi host-session secret is not valid JSON.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !hasExactKeys(parsed as Record<string, unknown>, [
      "schema",
      "inviteSecretBase64Url",
      "hostKaigiKeys",
    ])
  ) {
    throw new Error("Stored Kaigi host-session secret shape is invalid.");
  }
  const record = parsed as Record<string, unknown>;
  const hostKaigiKeys = record.hostKaigiKeys;
  if (
    record.schema !== KAIGI_HOST_SESSION_SECRET_SCHEMA ||
    !hostKaigiKeys ||
    typeof hostKaigiKeys !== "object" ||
    Array.isArray(hostKaigiKeys) ||
    !hasExactKeys(hostKaigiKeys as Record<string, unknown>, [
      "publicKeyBase64Url",
      "privateKeyBase64Url",
    ])
  ) {
    throw new Error("Stored Kaigi host-session secret schema is unsupported.");
  }
  const keys = hostKaigiKeys as Record<string, unknown>;
  return normalizeKaigiHostSessionSecretMaterial({
    inviteSecretBase64Url: record.inviteSecretBase64Url as string,
    hostKaigiKeys: {
      publicKeyBase64Url: keys.publicKeyBase64Url as string,
      privateKeyBase64Url: keys.privateKeyBase64Url as string,
    },
  });
};

export const SECURE_VAULT_UNAVAILABLE_MESSAGE =
  "Secure OS-backed key storage is unavailable on this device.";

type SecureVaultFile = {
  schema: typeof SECURE_VAULT_SCHEMA;
  accountSecrets: Record<string, string>;
  kaigiHostSessionSecrets: Record<string, string>;
};

export type AccountSecretMaterial = {
  privateKeyHex: string;
  signingAlgorithm: string;
};

export type KaigiHostSessionSecretMaterial = {
  inviteSecretBase64Url: string;
  hostKaigiKeys: {
    publicKeyBase64Url: string;
    privateKeyBase64Url: string;
  };
};

type WindowsDpapi = {
  protect(value: string): Promise<string>;
  unprotect(value: string): Promise<string>;
};

type SecureVaultOptions = {
  platform?: NodeJS.Platform;
  isWsl?: boolean;
  windowsDpapi?: WindowsDpapi;
};

const encodePowerShellCommand = (script: string): string =>
  Buffer.from(script, "utf16le").toString("base64");

const isMissingExecutableError = (error: unknown): boolean =>
  Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      (error as NodeJS.ErrnoException).code === "ENOENT",
  );

const runWindowsDpapiScriptWithCommand = (
  powerShellPath: string,
  script: string,
  input: string,
): Promise<string> =>
  new Promise((resolve, reject) => {
    const child = spawn(
      powerShellPath,
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        encodePowerShellCommand(script),
      ],
      {
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      },
    );
    let stdout = "";
    let stderr = "";

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      reject(error);
    });
    child.on("close", (code) => {
      if (code === 0) {
        resolve(stdout.trim());
        return;
      }
      const detail = stderr.trim();
      reject(
        new Error(
          detail
            ? `Windows DPAPI command failed: ${detail}`
            : `Windows DPAPI command failed with exit code ${code ?? "unknown"}.`,
        ),
      );
    });
    child.stdin.end(input, "utf8");
  });

const runWindowsDpapiScript = async (
  script: string,
  input: string,
): Promise<string> => {
  let lastError: unknown = null;
  for (const powerShellPath of windowsPowerShellCandidates()) {
    try {
      return await runWindowsDpapiScriptWithCommand(
        powerShellPath,
        script,
        input,
      );
    } catch (error) {
      lastError = error;
      if (!isMissingExecutableError(error)) {
        throw error;
      }
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Windows DPAPI command failed: powershell.exe was not found.");
};

const defaultWindowsDpapi: WindowsDpapi = {
  protect(value) {
    return runWindowsDpapiScript(WINDOWS_DPAPI_PROTECT_SCRIPT, value);
  },
  unprotect(value) {
    return runWindowsDpapiScript(WINDOWS_DPAPI_UNPROTECT_SCRIPT, value);
  },
};

const emptyVault = (): SecureVaultFile => ({
  schema: SECURE_VAULT_SCHEMA,
  accountSecrets: {},
  kaigiHostSessionSecrets: {},
});

export class SecureVault {
  private readonly filePath: string;

  private readonly platform: NodeJS.Platform;

  private readonly windowsDpapi: WindowsDpapi;

  private readonly isWsl: boolean;

  private readonly hasCustomWindowsDpapi: boolean;

  private cache: SecureVaultFile | null = null;

  private loadPromise: Promise<SecureVaultFile> | null = null;

  /** An existing vault file could not be read, so absence proves nothing. */
  private unreadable = false;

  private lastWrite: Promise<void> = Promise.resolve();

  constructor(userDataPath: string, options: SecureVaultOptions = {}) {
    this.filePath = join(userDataPath, SECURE_VAULT_FILENAME);
    this.platform = options.platform ?? process.platform;
    this.windowsDpapi = options.windowsDpapi ?? defaultWindowsDpapi;
    this.isWsl = options.isWsl ?? detectWsl(this.platform);
    this.hasCustomWindowsDpapi = Boolean(options.windowsDpapi);
  }

  isAvailable(): boolean {
    return this.isSafeStorageAvailable() || this.canUseWindowsDpapi();
  }

  async storeAccountSecret(input: {
    accountId: string;
    privateKeyHex: string;
    signingAlgorithm?: string;
  }): Promise<void> {
    this.ensureAvailable();
    const vault = await this.load();
    vault.accountSecrets[normalizeAccountSecretStorageKey(input.accountId)] =
      await this.encrypt(
        encodeAccountSecretMaterial({
          privateKeyHex: input.privateKeyHex,
          signingAlgorithm: normalizeSigningAlgorithm(input.signingAlgorithm),
        }),
      );
    await this.persist(vault);
  }

  async getAccountSecretMaterial(
    accountId: string,
  ): Promise<AccountSecretMaterial | null> {
    this.ensureAvailable();
    const vault = await this.load();
    const encrypted =
      vault.accountSecrets[normalizeAccountSecretStorageKey(accountId)];
    if (!encrypted) {
      return null;
    }
    return decodeAccountSecretMaterial(await this.decrypt(encrypted));
  }

  async listAccountSecretFlags(
    accountIds: string[],
  ): Promise<Record<string, boolean>> {
    const vault = this.isAvailable() ? await this.load() : emptyVault();
    return Object.fromEntries(
      accountIds.map((accountId) => [
        accountId,
        Boolean(
          vault.accountSecrets[normalizeAccountSecretStorageKey(accountId)],
        ),
      ]),
    );
  }

  /**
   * One-time migration of Minamoto accounts: gives each stored Ed25519 secret
   * the vault name of its current account ID. The previous name spelled the
   * public key itself. The encrypted value is copied unread, the previous entry
   * stays, and an entry that already has the current name is never replaced.
   */
  async migrateMinamotoAccountSecrets(publicKeysHex: string[]): Promise<void> {
    this.ensureAvailable();
    const vault = await this.load();
    if (this.unreadable) {
      throw new Error("The secure vault could not be read.");
    }
    const added: Record<string, string> = {};
    for (const publicKeyHex of publicKeysHex) {
      if (!/^[0-9A-F]{64}$/u.test(publicKeyHex)) {
        throw new Error("publicKeysHex must hold canonical Ed25519 keys.");
      }
      const address = AccountAddress.fromAccount({
        publicKey: Buffer.from(publicKeyHex, "hex"),
        algorithm: "ed25519",
      });
      const currentName = `account:${address.canonicalHex()}`;
      const secret =
        vault.accountSecrets[
          `${PREVIOUS_ED25519_ACCOUNT_NAME}${publicKeyHex.toLowerCase()}`
        ];
      if (secret && !vault.accountSecrets[currentName]) {
        added[currentName] = secret;
      }
    }
    if (Object.keys(added).length) {
      Object.assign(vault.accountSecrets, added);
      try {
        await this.persist(vault);
      } catch (error) {
        // Only a saved entry counts, or a later attempt would skip it.
        for (const name of Object.keys(added)) {
          delete vault.accountSecrets[name];
        }
        throw error;
      }
    }
  }

  async storeKaigiHostSessionSecret(input: {
    secretId: string;
    material: KaigiHostSessionSecretMaterial;
  }): Promise<void> {
    this.ensureAvailable();
    const secretId = normalizeKaigiHostSessionSecretId(input.secretId);
    const encoded = encodeKaigiHostSessionSecretMaterial(input.material);
    const vault = await this.load();
    vault.kaigiHostSessionSecrets[secretId] = await this.encrypt(encoded);
    await this.persist(vault);
  }

  async getKaigiHostSessionSecret(
    secretId: string,
  ): Promise<KaigiHostSessionSecretMaterial | null> {
    this.ensureAvailable();
    const normalizedSecretId = normalizeKaigiHostSessionSecretId(secretId);
    const vault = await this.load();
    const encrypted = vault.kaigiHostSessionSecrets[normalizedSecretId];
    if (!encrypted) {
      return null;
    }
    return decodeKaigiHostSessionSecretMaterial(await this.decrypt(encrypted));
  }

  async deleteKaigiHostSessionSecret(secretId: string): Promise<void> {
    this.ensureAvailable();
    const normalizedSecretId = normalizeKaigiHostSessionSecretId(secretId);
    const vault = await this.load();
    if (
      !Object.prototype.hasOwnProperty.call(
        vault.kaigiHostSessionSecrets,
        normalizedSecretId,
      )
    ) {
      return;
    }
    delete vault.kaigiHostSessionSecrets[normalizedSecretId];
    await this.persist(vault);
  }

  private ensureAvailable(): void {
    if (!this.isAvailable()) {
      throw new Error(SECURE_VAULT_UNAVAILABLE_MESSAGE);
    }
  }

  private isSafeStorageAvailable(): boolean {
    try {
      return safeStorage.isEncryptionAvailable();
    } catch {
      return false;
    }
  }

  private canUseWindowsDpapi(): boolean {
    if (this.platform === "win32") {
      return true;
    }
    return (
      this.isWsl &&
      (this.hasCustomWindowsDpapi || hasWindowsPowerShellCommand())
    );
  }

  private async encrypt(value: string): Promise<string> {
    if (this.isSafeStorageAvailable()) {
      return safeStorage.encryptString(value).toString("base64");
    }
    if (this.canUseWindowsDpapi()) {
      return `${WINDOWS_DPAPI_ENVELOPE}${await this.windowsDpapi.protect(value)}`;
    }
    throw new Error(SECURE_VAULT_UNAVAILABLE_MESSAGE);
  }

  private async decrypt(value: string): Promise<string> {
    if (value.startsWith(WINDOWS_DPAPI_ENVELOPE)) {
      if (!this.canUseWindowsDpapi()) {
        throw new Error(SECURE_VAULT_UNAVAILABLE_MESSAGE);
      }
      return this.windowsDpapi.unprotect(
        value.slice(WINDOWS_DPAPI_ENVELOPE.length),
      );
    }
    if (this.isSafeStorageAvailable()) {
      return safeStorage.decryptString(Buffer.from(value, "base64"));
    }
    throw new Error(SECURE_VAULT_UNAVAILABLE_MESSAGE);
  }

  private async load(): Promise<SecureVaultFile> {
    if (this.cache) {
      return this.cache;
    }
    if (!this.loadPromise) {
      this.loadPromise = (async () => {
        try {
          const raw = await readFile(this.filePath, "utf8");
          const parsed = JSON.parse(raw) as Partial<SecureVaultFile>;
          if (
            !hasExactKeys(parsed as Record<string, unknown>, [
              "schema",
              "accountSecrets",
              "kaigiHostSessionSecrets",
            ]) ||
            parsed.schema !== SECURE_VAULT_SCHEMA ||
            !parsed.accountSecrets ||
            typeof parsed.accountSecrets !== "object" ||
            Array.isArray(parsed.accountSecrets) ||
            Object.entries(parsed.accountSecrets).some(
              ([key, value]) =>
                !/^account:0x[0-9a-f]+$/u.test(key) ||
                typeof value !== "string",
            ) ||
            !parsed.kaigiHostSessionSecrets ||
            typeof parsed.kaigiHostSessionSecrets !== "object" ||
            Array.isArray(parsed.kaigiHostSessionSecrets) ||
            Object.entries(parsed.kaigiHostSessionSecrets).some(
              ([key, value]) =>
                !/^[0-9a-f]{32}$/u.test(key) || typeof value !== "string",
            )
          ) {
            throw new Error("Secure vault schema is unsupported.");
          }
          const vault: SecureVaultFile = {
            schema: SECURE_VAULT_SCHEMA,
            accountSecrets: { ...parsed.accountSecrets },
            kaigiHostSessionSecrets: {
              ...parsed.kaigiHostSessionSecrets,
            },
          };
          this.cache = vault;
          return vault;
        } catch (error) {
          this.unreadable = (error as NodeJS.ErrnoException).code !== "ENOENT";
          const vault = emptyVault();
          this.cache = vault;
          return vault;
        }
      })();
    }
    return this.loadPromise;
  }

  private persist(vault: SecureVaultFile): Promise<void> {
    this.cache = vault;
    // One write at a time, so an older snapshot cannot land last.
    const write = this.lastWrite.then(() => this.write(vault));
    this.lastWrite = write.catch(() => undefined);
    return write;
  }

  private async write(vault: SecureVaultFile): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    // Replace the file in one step: a write cut short must not lose the keys.
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, JSON.stringify(vault, null, 2), {
        encoding: "utf8",
        mode: 0o600,
      });
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw error;
    }
  }
}
