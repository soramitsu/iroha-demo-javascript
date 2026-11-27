import { describe, expect, it, vi } from "vitest";
import { createCipheriv } from "node:crypto";
import {
  assertBackupPassword,
  BACKUP_CONTENT_SCHEMA,
  BACKUP_DECRYPTION_ERROR,
  BACKUP_KDF_BUSY_ERROR,
  BACKUP_SCRYPT_PARAMETERS,
  EncryptedBackupCodec,
  MAX_ENCRYPTED_BACKUP_BYTES,
  parseEncryptedBackupEnvelope,
  validateWalletBackupContents,
  type WalletBackupContents,
} from "../electron/encryptedBackup";

const phrase =
  "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const password = "a correct horse battery password";
const contents = (): WalletBackupContents => ({
  schema: BACKUP_CONTENT_SCHEMA,
  mnemonic: phrase,
  wordCount: 12,
  signingAlgorithm: "ed25519",
  createdAt: "2026-09-05T00:00:00.000Z",
  displayName: "My wallet",
  domain: "default",
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((yes) => {
    resolve = yes;
  });
  return { promise, resolve };
};
const cheapCodec = () =>
  new EncryptedBackupCodec(async () => Buffer.alloc(32, 7));

describe("encrypted wallet backup", () => {
  it("round-trips with the actual fixed scrypt and AES-GCM policy without plaintext in the envelope", async () => {
    expect(BACKUP_SCRYPT_PARAMETERS).toEqual({
      N: 131072,
      r: 8,
      p: 1,
      maxmem: 256 * 1024 * 1024,
    });
    const codec = new EncryptedBackupCodec();
    const encryptedJson = await codec.encrypt(contents(), password);
    expect(encryptedJson).not.toContain("abandon");
    expect(encryptedJson).not.toContain("My wallet");
    const envelope = parseEncryptedBackupEnvelope(encryptedJson);
    expect(Buffer.from(envelope.kdf.salt, "base64")).toHaveLength(16);
    expect(Buffer.from(envelope.cipher.iv, "base64")).toHaveLength(12);
    expect(Buffer.from(envelope.cipher.tag, "base64")).toHaveLength(16);
    await expect(codec.decrypt(encryptedJson, password)).resolves.toEqual(
      contents(),
    );
    await expect(
      codec.decrypt(encryptedJson, "an incorrect horse battery password"),
    ).rejects.toThrow(BACKUP_DECRYPTION_ERROR);
  }, 15000);

  it("uses fresh salt and IV on every export", async () => {
    const codec = cheapCodec();
    const a = parseEncryptedBackupEnvelope(
      await codec.encrypt(contents(), password),
    );
    const b = parseEncryptedBackupEnvelope(
      await codec.encrypt(contents(), password),
    );
    expect(a.kdf.salt).not.toBe(b.kdf.salt);
    expect(a.cipher.iv).not.toBe(b.cipher.iv);
    expect(a.cipher.ciphertext).not.toBe(b.cipher.ciphertext);
  });

  it.each(["salt", "iv", "tag", "ciphertext"] as const)(
    "rejects tampered %s with the same password/corruption message",
    async (field) => {
      const codec = cheapCodec();
      const envelope = parseEncryptedBackupEnvelope(
        await codec.encrypt(contents(), password),
      );
      const holder = field === "salt" ? envelope.kdf : envelope.cipher;
      const bytes = Buffer.from((holder as any)[field], "base64");
      bytes[0] ^= 1;
      (holder as any)[field] = bytes.toString("base64");
      await expect(
        codec.decrypt(JSON.stringify(envelope), password),
      ).rejects.toThrow(BACKUP_DECRYPTION_ERROR);
    },
  );

  it("rejects weak/unknown algorithms, noncanonical base64, unknown fields and oversized input before KDF", async () => {
    const codec = cheapCodec();
    const envelope = parseEncryptedBackupEnvelope(
      await codec.encrypt(contents(), password),
    );
    const derive = vi.fn(async () => Buffer.alloc(32));
    const importer = new EncryptedBackupCodec(derive);
    for (const corrupt of [
      { ...envelope, kdf: { ...envelope.kdf, N: 1024 } },
      { ...envelope, kdf: { ...envelope.kdf, maxmem: 1 } },
      { ...envelope, cipher: { ...envelope.cipher, name: "aes-128-gcm" } },
      {
        ...envelope,
        cipher: { ...envelope.cipher, iv: envelope.cipher.iv + "\n" },
      },
      {
        ...envelope,
        cipher: {
          ...envelope.cipher,
          tag: Buffer.alloc(12).toString("base64"),
        },
      },
      { ...envelope, schema: "iroha-demo-wallet-backup/v1" },
      { ...envelope, target: "icloud" },
    ])
      await expect(
        importer.decrypt(JSON.stringify(corrupt), password),
      ).rejects.toThrow(BACKUP_DECRYPTION_ERROR);
    await expect(
      importer.decrypt(" ".repeat(MAX_ENCRYPTED_BACKUP_BYTES + 1), password),
    ).rejects.toThrow(BACKUP_DECRYPTION_ERROR);
    await expect(
      importer.decrypt(JSON.stringify(contents()), password),
    ).rejects.toThrow(BACKUP_DECRYPTION_ERROR);
    const duplicate = JSON.stringify(envelope).replace(
      '"schema":',
      '"schema":"ignored","schema":',
    );
    await expect(importer.decrypt(duplicate, password)).rejects.toThrow(
      BACKUP_DECRYPTION_ERROR,
    );
    expect(derive).not.toHaveBeenCalled();
  });

  it("enforces Unicode code-point/byte bounds without trimming or normalizing passwords", async () => {
    expect(() => assertBackupPassword("🔐".repeat(6))).toThrow(/12 characters/);
    expect(() => assertBackupPassword("🔐".repeat(12))).not.toThrow();
    expect(() => assertBackupPassword("a".repeat(1025))).toThrow();
    expect(() => assertBackupPassword("a".repeat(12) + "\ud800")).toThrow();
    const observed: Buffer[] = [];
    const codec = new EncryptedBackupCodec(async (bytes) => {
      observed.push(Buffer.from(bytes));
      return Buffer.alloc(32);
    });
    const exact = "  e\u0301 is my password  ";
    await codec.encrypt(contents(), exact);
    expect(observed[0].equals(Buffer.from(exact, "utf8"))).toBe(true);
    observed[0].fill(0);
  });

  it("serializes expensive KDF work and clears key/password buffers after cancellation", async () => {
    const pending = deferred<Buffer>();
    let passwordBytes!: Buffer;
    const key = Buffer.alloc(32, 4);
    const codec = new EncryptedBackupCodec(async (bytes) => {
      passwordBytes = bytes;
      return pending.promise;
    });
    const controller = new AbortController();
    const operation = codec.encrypt(contents(), password, controller.signal);
    const rejected = expect(operation).rejects.toThrow();
    controller.abort();
    await expect(codec.encrypt(contents(), password)).rejects.toThrow(
      BACKUP_KDF_BUSY_ERROR,
    );
    pending.resolve(key);
    await rejected;
    expect(key.every((byte) => byte === 0)).toBe(true);
    expect(passwordBytes.every((byte) => byte === 0)).toBe(true);
  });

  it("validates canonical inner content only after authenticated decryption", async () => {
    const codec = cheapCodec();
    const envelope = parseEncryptedBackupEnvelope(
      await codec.encrypt(contents(), password),
    );
    const header = Buffer.from(
      JSON.stringify({
        schema: envelope.schema,
        kdf: envelope.kdf,
        cipher: { name: envelope.cipher.name, iv: envelope.cipher.iv },
      }),
    );
    const cipher = createCipheriv(
      "aes-256-gcm",
      Buffer.alloc(32, 7),
      Buffer.from(envelope.cipher.iv, "base64"),
    );
    cipher.setAAD(header);
    envelope.cipher.ciphertext = Buffer.concat([
      cipher.update(JSON.stringify({ ...contents(), target: "icloud" })),
      cipher.final(),
    ]).toString("base64");
    envelope.cipher.tag = cipher.getAuthTag().toString("base64");
    await expect(
      codec.decrypt(JSON.stringify(envelope), password),
    ).rejects.toThrow(BACKUP_DECRYPTION_ERROR);
    expect(() =>
      validateWalletBackupContents({ ...contents(), wordCount: 24 }),
    ).toThrow();
    expect(() =>
      validateWalletBackupContents({
        ...contents(),
        signingAlgorithm: "Ed25519",
      }),
    ).toThrow();
    expect(() =>
      validateWalletBackupContents({ ...contents(), mnemonic: phrase + " " }),
    ).toThrow();
    expect(() =>
      validateWalletBackupContents({ ...contents(), createdAt: "2026-09-05" }),
    ).toThrow();
    expect(() =>
      validateWalletBackupContents({ ...contents(), displayName: " x " }),
    ).toThrow();
    expect(() =>
      validateWalletBackupContents({
        ...contents(),
        signingAlgorithm: "bls_normal",
      }),
    ).not.toThrow();
  });
});
