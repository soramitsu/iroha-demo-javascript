import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scrypt,
} from "node:crypto";
import {
  isValidMnemonicPhrase,
  normalizeMnemonicPhrase,
} from "../src/utils/mnemonic";

export const ENCRYPTED_BACKUP_SCHEMA =
  "iroha-wallet-encrypted-backup/v1" as const;
export const BACKUP_CONTENT_SCHEMA = "iroha-wallet-backup/v1" as const;
export const MAX_ENCRYPTED_BACKUP_BYTES = 64 * 1024;
export const BACKUP_DECRYPTION_ERROR =
  "Unable to unlock this backup. Check the password and that the file is intact.";
export const BACKUP_KDF_BUSY_ERROR =
  "A backup operation is still finishing. Please wait and try again.";
export const BACKUP_SCRYPT_PARAMETERS = Object.freeze({
  N: 131072,
  r: 8,
  p: 1,
  maxmem: 256 * 1024 * 1024,
});

/** Internal decrypted contents; never expose this type or value through the renderer bridge. */
export interface WalletBackupContents {
  schema: typeof BACKUP_CONTENT_SCHEMA;
  mnemonic: string;
  wordCount: 12 | 24;
  signingAlgorithm: string;
  createdAt: string;
  displayName?: string;
  domain?: string;
}

export interface EncryptedBackupEnvelope {
  schema: typeof ENCRYPTED_BACKUP_SCHEMA;
  kdf: { name: "scrypt"; N: 131072; r: 8; p: 1; keyLength: 32; salt: string };
  cipher: { name: "aes-256-gcm"; iv: string; tag: string; ciphertext: string };
}

type DeriveKey = (password: Buffer, salt: Buffer) => Promise<Buffer>;
const deriveKey: DeriveKey = (password, salt) =>
  new Promise((resolve, reject) => {
    scrypt(password, salt, 32, BACKUP_SCRYPT_PARAMETERS, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });

const hasWellFormedUnicode = (value: string) => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(++index);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return false;
    } else if (code >= 0xdc00 && code <= 0xdfff) return false;
  }
  return true;
};

export function assertBackupPassword(
  password: unknown,
): asserts password is string {
  if (
    typeof password !== "string" ||
    !hasWellFormedUnicode(password) ||
    Array.from(password).length < 12 ||
    Buffer.byteLength(password, "utf8") > 1024
  ) {
    throw new Error(
      "Use a password with at least 12 characters and at most 1024 UTF-8 bytes.",
    );
  }
}

const exactObject = (
  value: unknown,
  required: string[],
  optional: string[] = [],
): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid backup object.");
  const record = value as Record<string, unknown>;
  const allowed = new Set([...required, ...optional]);
  if (
    required.some(
      (key) => !Object.prototype.hasOwnProperty.call(record, key),
    ) ||
    Object.keys(record).some((key) => !allowed.has(key))
  ) {
    throw new Error("Invalid backup fields.");
  }
  return record;
};
const canonicalBase64 = (value: unknown, exactLength?: number): Buffer => {
  if (
    typeof value !== "string" ||
    !value.length ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u.test(
      value,
    )
  )
    throw new Error("Invalid backup encoding.");
  const bytes = Buffer.from(value, "base64");
  if (
    bytes.toString("base64") !== value ||
    (exactLength !== undefined && bytes.length !== exactLength)
  )
    throw new Error("Invalid backup encoding.");
  return bytes;
};

const boundedJson = (text: unknown): unknown => {
  if (
    typeof text !== "string" ||
    text.length > MAX_ENCRYPTED_BACKUP_BYTES ||
    !hasWellFormedUnicode(text) ||
    Buffer.byteLength(text, "utf8") > MAX_ENCRYPTED_BACKUP_BYTES
  )
    throw new Error("Backup file is too large or invalid.");
  const parsed: unknown = JSON.parse(text);
  // JSON.parse discards duplicate object keys. Reject them before accepting a
  // versioned envelope so there is only one interpretation of each field.
  const frames: Array<{ object: boolean; key: boolean; seen: Set<string> }> =
    [];
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '"') {
      const start = index;
      for (index += 1; index < text.length; index += 1) {
        if (text[index] === "\\") index += 1;
        else if (text[index] === '"') break;
      }
      const frame = frames.at(-1);
      if (frame?.object && frame.key) {
        const key = JSON.parse(text.slice(start, index + 1)) as string;
        if (frame.seen.has(key)) throw new Error("Duplicate backup field.");
        frame.seen.add(key);
      }
    } else if (character === "{" || character === "[") {
      frames.push({
        object: character === "{",
        key: character === "{",
        seen: new Set(),
      });
    } else if (character === "}" || character === "]") frames.pop();
    else if (character === ":" && frames.at(-1)?.object)
      frames.at(-1)!.key = false;
    else if (character === "," && frames.at(-1)?.object)
      frames.at(-1)!.key = true;
  }
  return parsed;
};

export const parseEncryptedBackupEnvelope = (
  encryptedJson: string,
): EncryptedBackupEnvelope => {
  const envelope = exactObject(boundedJson(encryptedJson), [
    "schema",
    "kdf",
    "cipher",
  ]);
  if (envelope.schema !== ENCRYPTED_BACKUP_SCHEMA)
    throw new Error("Unsupported encrypted backup format.");
  const kdf = exactObject(envelope.kdf, [
    "name",
    "N",
    "r",
    "p",
    "keyLength",
    "salt",
  ]);
  if (
    kdf.name !== "scrypt" ||
    kdf.N !== 131072 ||
    kdf.r !== 8 ||
    kdf.p !== 1 ||
    kdf.keyLength !== 32
  )
    throw new Error("Unsupported backup key derivation.");
  const cipher = exactObject(envelope.cipher, [
    "name",
    "iv",
    "tag",
    "ciphertext",
  ]);
  if (cipher.name !== "aes-256-gcm")
    throw new Error("Unsupported backup encryption.");
  canonicalBase64(kdf.salt, 16);
  canonicalBase64(cipher.iv, 12);
  canonicalBase64(cipher.tag, 16);
  canonicalBase64(cipher.ciphertext);
  return envelope as unknown as EncryptedBackupEnvelope;
};

const publicHeader = (envelope: EncryptedBackupEnvelope): Buffer =>
  Buffer.from(
    JSON.stringify({
      schema: envelope.schema,
      kdf: {
        name: envelope.kdf.name,
        N: envelope.kdf.N,
        r: envelope.kdf.r,
        p: envelope.kdf.p,
        keyLength: envelope.kdf.keyLength,
        salt: envelope.kdf.salt,
      },
      cipher: { name: envelope.cipher.name, iv: envelope.cipher.iv },
    }),
    "utf8",
  );

const canonicalPublicText = (value: unknown): string => {
  if (
    typeof value !== "string" ||
    !value ||
    value.trim() !== value ||
    !hasWellFormedUnicode(value) ||
    Buffer.byteLength(value, "utf8") > 1024
  )
    throw new Error("Invalid backup label.");
  return value;
};
export const validateWalletBackupContents = (
  value: unknown,
): WalletBackupContents => {
  const record = exactObject(
    value,
    ["schema", "mnemonic", "wordCount", "signingAlgorithm", "createdAt"],
    ["displayName", "domain"],
  );
  if (record.schema !== BACKUP_CONTENT_SCHEMA)
    throw new Error("Unsupported backup contents.");
  if (
    typeof record.mnemonic !== "string" ||
    record.mnemonic.length > 1024 ||
    record.mnemonic !== normalizeMnemonicPhrase(record.mnemonic) ||
    !isValidMnemonicPhrase(record.mnemonic)
  )
    throw new Error("Invalid recovery phrase.");
  const wordCount = record.mnemonic.split(" ").length;
  if ((wordCount !== 12 && wordCount !== 24) || record.wordCount !== wordCount)
    throw new Error("Invalid recovery phrase word count.");
  if (
    typeof record.signingAlgorithm !== "string" ||
    !/^[a-z0-9][a-z0-9_-]{0,127}$/u.test(record.signingAlgorithm)
  )
    throw new Error("Invalid backup signing algorithm.");
  if (typeof record.createdAt !== "string" || record.createdAt.length > 32)
    throw new Error("Invalid backup creation time.");
  const created = new Date(record.createdAt);
  if (
    !Number.isFinite(created.valueOf()) ||
    created.toISOString() !== record.createdAt
  )
    throw new Error("Invalid backup creation time.");
  if (record.displayName !== undefined) canonicalPublicText(record.displayName);
  if (record.domain !== undefined) canonicalPublicText(record.domain);
  return record as unknown as WalletBackupContents;
};

/** Fixed crypto policy. No caller or file can select weaker KDF parameters. */
export class EncryptedBackupCodec {
  private active = false;
  constructor(private readonly kdf: DeriveKey = deriveKey) {}

  private async withKey<T>(
    password: string,
    salt: Buffer,
    signal: AbortSignal | undefined,
    work: (key: Buffer) => T,
  ): Promise<T> {
    if (this.active) throw new Error(BACKUP_KDF_BUSY_ERROR);
    assertBackupPassword(password);
    signal?.throwIfAborted();
    this.active = true;
    const passwordBytes = Buffer.from(password, "utf8");
    let key: Buffer | undefined;
    try {
      key = await this.kdf(passwordBytes, salt);
      if (key.length !== 32) throw new Error("Backup key derivation failed.");
      signal?.throwIfAborted();
      return work(key);
    } finally {
      passwordBytes.fill(0);
      key?.fill(0);
      this.active = false;
    }
  }

  async encrypt(
    contents: WalletBackupContents,
    password: string,
    signal?: AbortSignal,
  ): Promise<string> {
    validateWalletBackupContents(contents);
    const plaintext = Buffer.from(JSON.stringify(contents), "utf8");
    const salt = randomBytes(16);
    const envelope: EncryptedBackupEnvelope = {
      schema: ENCRYPTED_BACKUP_SCHEMA,
      kdf: {
        name: "scrypt",
        N: 131072,
        r: 8,
        p: 1,
        keyLength: 32,
        salt: salt.toString("base64"),
      },
      cipher: {
        name: "aes-256-gcm",
        iv: randomBytes(12).toString("base64"),
        tag: "",
        ciphertext: "",
      },
    };
    try {
      return await this.withKey(password, salt, signal, (key) => {
        const cipher = createCipheriv(
          "aes-256-gcm",
          key,
          Buffer.from(envelope.cipher.iv, "base64"),
          { authTagLength: 16 },
        );
        cipher.setAAD(publicHeader(envelope));
        envelope.cipher.ciphertext = Buffer.concat([
          cipher.update(plaintext),
          cipher.final(),
        ]).toString("base64");
        envelope.cipher.tag = cipher.getAuthTag().toString("base64");
        const encryptedJson = JSON.stringify(envelope);
        if (
          Buffer.byteLength(encryptedJson, "utf8") > MAX_ENCRYPTED_BACKUP_BYTES
        )
          throw new Error("Backup content is too large.");
        return encryptedJson;
      });
    } finally {
      plaintext.fill(0);
    }
  }

  async decrypt(
    encryptedJson: string,
    password: string,
    signal?: AbortSignal,
  ): Promise<WalletBackupContents> {
    // A busy KDF is separate; wrong passwords and damaged files share one recovery message.
    if (this.active) throw new Error(BACKUP_KDF_BUSY_ERROR);
    try {
      assertBackupPassword(password);
      const envelope = parseEncryptedBackupEnvelope(encryptedJson);
      return await this.withKey(
        password,
        Buffer.from(envelope.kdf.salt, "base64"),
        signal,
        (key) => {
          const decipher = createDecipheriv(
            "aes-256-gcm",
            key,
            Buffer.from(envelope.cipher.iv, "base64"),
            { authTagLength: 16 },
          );
          decipher.setAAD(publicHeader(envelope));
          decipher.setAuthTag(Buffer.from(envelope.cipher.tag, "base64"));
          let partial: Buffer | undefined;
          let final: Buffer | undefined;
          let plaintext: Buffer | undefined;
          let text = "";
          try {
            partial = decipher.update(
              Buffer.from(envelope.cipher.ciphertext, "base64"),
            );
            final = decipher.final(); // Authenticate before parsing or using any plaintext.
            plaintext = Buffer.concat([partial, final]);
            text = plaintext.toString("utf8");
            if (!Buffer.from(text, "utf8").equals(plaintext))
              throw new Error("Invalid backup UTF-8.");
            return validateWalletBackupContents(boundedJson(text));
          } finally {
            partial?.fill(0);
            final?.fill(0);
            plaintext?.fill(0);
            text = "";
          }
        },
      );
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error(BACKUP_DECRYPTION_ERROR);
    }
  }
}
