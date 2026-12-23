import {
  chmod,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AccountAddress } from "@iroha/iroha-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SecureVault,
  SECURE_VAULT_UNAVAILABLE_MESSAGE,
} from "../electron/secureVault";

const safeStorageMock = vi.hoisted(() => ({
  isEncryptionAvailable: vi.fn(),
  encryptString: vi.fn(),
  decryptString: vi.fn(),
}));

vi.mock("electron", () => ({ safeStorage: safeStorageMock }));

const PUBLIC_KEY = Buffer.from(
  "CE7FA46C9DCE7EA4B125E2E36BDB63EA33073E7590AC92816AE1E861B7048B03",
  "hex",
);
const ACCOUNT_ID = AccountAddress.fromAccount({
  publicKey: PUBLIC_KEY,
  algorithm: "ed25519",
}).toI105(369);
const ACCOUNT_STORAGE_KEY = `account:${AccountAddress.parseEncoded(
  ACCOUNT_ID,
).address.canonicalHex()}`;
const KAIGI_SECRET_ID = "ab".repeat(16);
const KAIGI_INVITE_SECRET = Buffer.from("0123456789abcdefghijklmn").toString(
  "base64url",
);
const KAIGI_PUBLIC_KEY = Buffer.alloc(32, 1).toString("base64url");
const KAIGI_PRIVATE_KEY = Buffer.alloc(32, 2).toString("base64url");
const vaultFile = (directory: string) => join(directory, "secure-vault.json");
const protectFixture = (value: string) =>
  `dpapi-${Buffer.from(value, "utf8").toString("base64url")}`;
const unprotectFixture = (value: string) =>
  Buffer.from(value.replace(/^dpapi-/, ""), "base64url").toString("utf8");
const createWindowsDpapiMock = () => ({
  protect: vi.fn(async (value: string) => protectFixture(value)),
  unprotect: vi.fn(async (value: string) => unprotectFixture(value)),
});

describe("SecureVault v1", () => {
  let tempDir = "";

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "iroha-secure-vault-"));
    vi.clearAllMocks();
    safeStorageMock.isEncryptionAvailable.mockReturnValue(true);
    safeStorageMock.encryptString.mockImplementation((value: string) =>
      Buffer.from(value, "utf8"),
    );
    safeStorageMock.decryptString.mockImplementation((value: Buffer) =>
      value.toString("utf8"),
    );
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it("stores and retrieves exact account-secret material", async () => {
    const vault = new SecureVault(tempDir);
    const privateKeyHex = "12".repeat(32);

    await vault.storeAccountSecret({
      accountId: ACCOUNT_ID,
      privateKeyHex,
      signingAlgorithm: "secp256k1",
    });

    await expect(vault.getAccountSecretMaterial(ACCOUNT_ID)).resolves.toEqual({
      privateKeyHex,
      signingAlgorithm: "secp256k1",
    });
    await expect(vault.listAccountSecretFlags([ACCOUNT_ID])).resolves.toEqual({
      [ACCOUNT_ID]: true,
    });

    const persisted = JSON.parse(await readFile(vaultFile(tempDir), "utf8"));
    expect(persisted).toMatchObject({
      schema: "iroha-demo-secure-vault/v1",
      accountSecrets: { [ACCOUNT_STORAGE_KEY]: expect.any(String) },
      kaigiHostSessionSecrets: {},
    });
    expect(persisted).not.toHaveProperty("receiveKeys");
  });

  it("stores, retrieves, and deletes encrypted Kaigi host-session secrets", async () => {
    const vault = new SecureVault(tempDir);
    const material = {
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
      hostKaigiKeys: {
        publicKeyBase64Url: KAIGI_PUBLIC_KEY,
        privateKeyBase64Url: KAIGI_PRIVATE_KEY,
      },
    };

    await vault.storeKaigiHostSessionSecret({
      secretId: KAIGI_SECRET_ID,
      material,
    });

    await expect(
      vault.getKaigiHostSessionSecret(KAIGI_SECRET_ID),
    ).resolves.toEqual(material);
    const raw = await readFile(vaultFile(tempDir), "utf8");
    const persisted = JSON.parse(raw);
    expect(persisted.kaigiHostSessionSecrets).toEqual({
      [KAIGI_SECRET_ID]: expect.any(String),
    });
    expect(raw).not.toContain(KAIGI_INVITE_SECRET);
    expect(raw).not.toContain(KAIGI_PRIVATE_KEY);

    await vault.deleteKaigiHostSessionSecret(KAIGI_SECRET_ID);
    await expect(
      vault.getKaigiHostSessionSecret(KAIGI_SECRET_ID),
    ).resolves.toBeNull();
  });

  it("rejects non-I105 account aliases before encryption", async () => {
    const vault = new SecureVault(tempDir);

    await expect(
      vault.storeAccountSecret({
        accountId: "alice@wonderland",
        privateKeyHex: "13".repeat(32),
      }),
    ).rejects.toThrow();
    expect(safeStorageMock.encryptString).not.toHaveBeenCalled();
  });

  it("does not migrate an obsolete vault envelope", async () => {
    await writeFile(
      vaultFile(tempDir),
      JSON.stringify({
        version: 1,
        accountSecrets: { [ACCOUNT_STORAGE_KEY]: "obsolete" },
        receiveKeys: {},
      }),
    );
    const vault = new SecureVault(tempDir);

    await expect(
      vault.getAccountSecretMaterial(ACCOUNT_ID),
    ).resolves.toBeNull();
    await expect(vault.listAccountSecretFlags([ACCOUNT_ID])).resolves.toEqual({
      [ACCOUNT_ID]: false,
    });
  });

  describe("Minamoto account migration", () => {
    const publicKeyHex = PUBLIC_KEY.toString("hex").toUpperCase();
    const previousName = `account:0x02000120${publicKeyHex.toLowerCase()}`;
    const material = {
      privateKeyHex: "12".repeat(32),
      signingAlgorithm: "ed25519",
    };
    const writePreviousVault = async (
      accountSecrets: Record<string, string> = {},
    ) => {
      const secret = Buffer.from(
        JSON.stringify({
          schema: "iroha-demo-account-secret/v1",
          ...material,
        }),
      ).toString("base64");
      const contents = JSON.stringify({
        schema: "iroha-demo-secure-vault/v1",
        accountSecrets: { [previousName]: secret, ...accountSecrets },
        kaigiHostSessionSecrets: {},
      });
      await writeFile(vaultFile(tempDir), contents, "utf8");
      return { contents, secret };
    };
    const savedSecrets = async () =>
      JSON.parse(await readFile(vaultFile(tempDir), "utf8")).accountSecrets;

    it("makes the stored secret available under the current account ID", async () => {
      const { secret } = await writePreviousVault();
      const vault = new SecureVault(tempDir);
      await expect(
        vault.getAccountSecretMaterial(ACCOUNT_ID),
      ).resolves.toBeNull();

      await vault.migrateMinamotoAccountSecrets([publicKeyHex]);

      // Nothing was decrypted, and the previous entry is still there.
      expect(safeStorageMock.decryptString).not.toHaveBeenCalled();
      expect(await savedSecrets()).toEqual({
        [previousName]: secret,
        [ACCOUNT_STORAGE_KEY]: secret,
      });
      await expect(
        new SecureVault(tempDir).getAccountSecretMaterial(ACCOUNT_ID),
      ).resolves.toEqual(material);
      expect(await readdir(tempDir)).toEqual(["secure-vault.json"]);
    });

    it("never replaces a current entry and moves only the named accounts", async () => {
      const other = `account:0x02000120${"ab".repeat(32)}`;
      const { contents } = await writePreviousVault({
        [ACCOUNT_STORAGE_KEY]: "current",
        [other]: "other",
      });
      const vault = new SecureVault(tempDir);
      await vault.migrateMinamotoAccountSecrets([publicKeyHex]);
      await vault.migrateMinamotoAccountSecrets([]);
      expect(await readFile(vaultFile(tempDir), "utf8")).toBe(contents);
    });

    it("reports a failed write and succeeds when it is tried again", async () => {
      const { contents } = await writePreviousVault();
      const vault = new SecureVault(tempDir);
      await chmod(tempDir, 0o500);
      try {
        await expect(
          vault.migrateMinamotoAccountSecrets([publicKeyHex]),
        ).rejects.toThrow();
        expect(await readFile(vaultFile(tempDir), "utf8")).toBe(contents);
        await expect(
          vault.listAccountSecretFlags([ACCOUNT_ID]),
        ).resolves.toEqual({ [ACCOUNT_ID]: false });
      } finally {
        await chmod(tempDir, 0o700);
      }
      await vault.migrateMinamotoAccountSecrets([publicKeyHex]);
      expect(await savedSecrets()).toHaveProperty([ACCOUNT_STORAGE_KEY]);
    });

    it("does not mistake an unreadable vault for one without the secret", async () => {
      await writeFile(vaultFile(tempDir), "{", "utf8");
      await expect(
        new SecureVault(tempDir).migrateMinamotoAccountSecrets([publicKeyHex]),
      ).rejects.toThrow("could not be read");
      expect(await readFile(vaultFile(tempDir), "utf8")).toBe("{");

      safeStorageMock.isEncryptionAvailable.mockReturnValue(false);
      await expect(
        new SecureVault(tempDir, {
          platform: "darwin",
        }).migrateMinamotoAccountSecrets([publicKeyHex]),
      ).rejects.toThrow(SECURE_VAULT_UNAVAILABLE_MESSAGE);
    });

    it("rejects anything but a canonical public key", async () => {
      await writePreviousVault();
      const vault = new SecureVault(tempDir);
      for (const key of [publicKeyHex.toLowerCase(), "", `${publicKeyHex}00`]) {
        await expect(
          vault.migrateMinamotoAccountSecrets([key]),
        ).rejects.toThrow("canonical Ed25519 keys");
      }
    });
  });

  it("keeps every entry when several writes overlap", async () => {
    const vault = new SecureVault(tempDir);
    const ids = Array.from({ length: 12 }, (_unused, index) =>
      index.toString(16).padStart(32, "0"),
    );
    await Promise.all(
      ids.map((secretId) =>
        vault.storeKaigiHostSessionSecret({
          secretId,
          material: {
            inviteSecretBase64Url: KAIGI_INVITE_SECRET,
            hostKaigiKeys: {
              publicKeyBase64Url: KAIGI_PUBLIC_KEY,
              privateKeyBase64Url: KAIGI_PRIVATE_KEY,
            },
          },
        }),
      ),
    );
    const saved = JSON.parse(await readFile(vaultFile(tempDir), "utf8"));
    expect(Object.keys(saved.kaigiHostSessionSecrets).sort()).toEqual(ids);
  });

  it("rejects an obsolete account-secret payload schema", async () => {
    const obsolete = JSON.stringify({
      schema: "iroha-demo-account-secret/v2",
      privateKeyHex: "14".repeat(32),
      signingAlgorithm: "ed25519",
    });
    await writeFile(
      vaultFile(tempDir),
      JSON.stringify({
        schema: "iroha-demo-secure-vault/v1",
        accountSecrets: {
          [ACCOUNT_STORAGE_KEY]: Buffer.from(obsolete).toString("base64"),
        },
        kaigiHostSessionSecrets: {},
      }),
    );
    const vault = new SecureVault(tempDir);

    await expect(vault.getAccountSecretMaterial(ACCOUNT_ID)).rejects.toThrow(
      "Stored account secret schema is unsupported",
    );
  });

  it("rejects non-canonical current account-secret payload shapes", async () => {
    const payload = JSON.stringify({
      schema: "iroha-demo-account-secret/v1",
      privateKeyHex: "14".repeat(32),
      signingAlgorithm: "ed25519",
      retiredMetadata: {},
    });
    await writeFile(
      vaultFile(tempDir),
      JSON.stringify({
        schema: "iroha-demo-secure-vault/v1",
        accountSecrets: {
          [ACCOUNT_STORAGE_KEY]: Buffer.from(payload).toString("base64"),
        },
        kaigiHostSessionSecrets: {},
      }),
    );
    const vault = new SecureVault(tempDir);

    await expect(vault.getAccountSecretMaterial(ACCOUNT_ID)).rejects.toThrow(
      "Stored account secret shape is invalid",
    );
  });

  it("does not accept extra fields on the current vault envelope", async () => {
    await writeFile(
      vaultFile(tempDir),
      JSON.stringify({
        schema: "iroha-demo-secure-vault/v1",
        accountSecrets: { [ACCOUNT_STORAGE_KEY]: "untrusted" },
        kaigiHostSessionSecrets: {},
        receiveKeys: {},
      }),
    );
    const vault = new SecureVault(tempDir);

    await expect(
      vault.getAccountSecretMaterial(ACCOUNT_ID),
    ).resolves.toBeNull();
    await expect(vault.listAccountSecretFlags([ACCOUNT_ID])).resolves.toEqual({
      [ACCOUNT_ID]: false,
    });
  });

  it("uses Windows DPAPI when safeStorage is unavailable", async () => {
    safeStorageMock.isEncryptionAvailable.mockReturnValue(false);
    const windowsDpapi = createWindowsDpapiMock();
    const vault = new SecureVault(tempDir, {
      platform: "win32",
      windowsDpapi,
    });

    await vault.storeAccountSecret({
      accountId: ACCOUNT_ID,
      privateKeyHex: "15".repeat(32),
    });
    const persisted = JSON.parse(await readFile(vaultFile(tempDir), "utf8"));
    expect(persisted.accountSecrets[ACCOUNT_STORAGE_KEY]).toMatch(
      /^win-dpapi:dpapi-/,
    );
    await expect(vault.getAccountSecretMaterial(ACCOUNT_ID)).resolves.toEqual({
      privateKeyHex: "15".repeat(32),
      signingAlgorithm: "ed25519",
    });
    expect(windowsDpapi.protect).toHaveBeenCalledOnce();
    expect(windowsDpapi.unprotect).toHaveBeenCalledOnce();
  });

  it("fails closed when no OS-backed encryption is available", async () => {
    safeStorageMock.isEncryptionAvailable.mockReturnValue(false);
    const vault = new SecureVault(tempDir, {
      platform: "linux",
      isWsl: false,
    });

    expect(vault.isAvailable()).toBe(false);
    await expect(
      vault.storeAccountSecret({
        accountId: ACCOUNT_ID,
        privateKeyHex: "16".repeat(32),
      }),
    ).rejects.toThrow(SECURE_VAULT_UNAVAILABLE_MESSAGE);
  });

  it("validates private keys and algorithms before encrypting", async () => {
    const vault = new SecureVault(tempDir);

    await expect(
      vault.storeAccountSecret({
        accountId: ACCOUNT_ID,
        privateKeyHex: "zz",
      }),
    ).rejects.toThrow("privateKeyHex must be an even-length hex string");
    await expect(
      vault.storeAccountSecret({
        accountId: ACCOUNT_ID,
        privateKeyHex: "17".repeat(32),
        signingAlgorithm: "ed25519\nsecp256k1",
      }),
    ).rejects.toThrow("signingAlgorithm must use printable ASCII");
    expect(safeStorageMock.encryptString).not.toHaveBeenCalled();
  });
});
