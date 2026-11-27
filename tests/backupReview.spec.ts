import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BackupReviewBoundary,
  type BackupAccountMaterial,
  type BackupReviewDependencies,
} from "../electron/backupReview";
import {
  BACKUP_CONTENT_SCHEMA,
  type EncryptedBackupCodec,
  type WalletBackupContents,
} from "../electron/encryptedBackup";

const phrase =
  "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const identity = {
  accountId: "canonical-alice",
  publicKeyHex: "ab".repeat(32),
  signingAlgorithm: "ed25519",
};
const input = {
  encryptedJson: "ciphertext",
  password: "a correct horse battery password",
  networkId: "exact-network",
  networkPrefix: 369,
};
const exportInput = {
  recoveryPhrase: phrase,
  password: input.password,
  passwordConfirmation: input.password,
  signingAlgorithm: "ed25519",
  networkPrefix: 369,
  displayName: " Alice ",
  domain: "",
};
const contents = (): WalletBackupContents => ({
  schema: BACKUP_CONTENT_SCHEMA,
  mnemonic: phrase,
  wordCount: 12,
  signingAlgorithm: "ed25519",
  createdAt: "2026-09-05T00:00:00.000Z",
  displayName: "Alice",
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const boundaries: BackupReviewBoundary[] = [];
const fixture = () => {
  let now = 1000;
  let token = 0;
  const material: BackupAccountMaterial = {
    identity: { ...identity },
    privateKey: Buffer.alloc(32, 5),
  };
  const payload = contents();
  const dependencies = {
    derive: vi
      .fn<BackupReviewDependencies["derive"]>()
      .mockReturnValue(material),
    store: vi
      .fn<BackupReviewDependencies["store"]>()
      .mockResolvedValue(undefined),
    saveEncryptedFile: vi
      .fn<BackupReviewDependencies["saveEncryptedFile"]>()
      .mockResolvedValue({ status: "saved" }),
    codec: {
      decrypt: vi
        .fn<EncryptedBackupCodec["decrypt"]>()
        .mockResolvedValue(payload),
      encrypt: vi
        .fn<EncryptedBackupCodec["encrypt"]>()
        .mockResolvedValue("ciphertext-only"),
    },
    now: () => now,
    randomToken: () => `import-${++token}`,
  };
  const boundary = new BackupReviewBoundary(dependencies);
  boundaries.push(boundary);
  return {
    boundary,
    dependencies,
    material,
    payload,
    tick: (milliseconds: number) => {
      now += milliseconds;
    },
  };
};
afterEach(() => {
  boundaries.splice(0).forEach((boundary) => boundary.cancel());
});

describe("encrypted backup review boundary", () => {
  it("returns only a public preview, clears the decrypted phrase, and stores only after confirmation", async () => {
    const { boundary, dependencies, material, payload } = fixture();
    const preview = await boundary.prepareImport(input);
    expect(preview).toEqual({
      importToken: "import-1",
      expiresAtMs: 121000,
      identity,
      displayName: "Alice",
      domain: "default",
    });
    expect(JSON.stringify(preview)).not.toContain("abandon");
    expect(JSON.stringify(preview)).not.toContain("privateKey");
    expect(payload.mnemonic).toBe("");
    expect(dependencies.store).not.toHaveBeenCalled();
    preview.identity.accountId = "tampered-preview";
    const restored = await boundary.confirmImport({
      importToken: preview.importToken,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
    });
    expect(restored.identity).toEqual(identity);
    expect(dependencies.store).toHaveBeenCalledWith(material);
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
    await expect(
      boundary.confirmImport({
        importToken: preview.importToken,
        networkId: input.networkId,
        networkPrefix: input.networkPrefix,
      }),
    ).rejects.toThrow(/Unlock/);
  });

  it("exports ciphertext only and normalizes optional public metadata without retaining keys", async () => {
    const { boundary, dependencies, material } = fixture();
    const exported = await boundary.export(exportInput);
    expect(exported).toEqual({ status: "saved" });
    expect(dependencies.codec.encrypt.mock.calls[0][0].displayName).toBe(
      "Alice",
    );
    expect(dependencies.codec.encrypt.mock.calls[0][0].domain).toBeUndefined();
    expect(dependencies.codec.encrypt.mock.calls[0][0].mnemonic).toBe("");
    expect(dependencies.saveEncryptedFile).toHaveBeenCalledWith(
      "ciphertext-only",
      expect.any(AbortSignal),
    );
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
  });

  it("requires exact password confirmation before deriving or writing anything", async () => {
    const { boundary, dependencies } = fixture();
    await expect(
      boundary.export({
        ...exportInput,
        passwordConfirmation: exportInput.password + " ",
      }),
    ).rejects.toThrow(/Passwords do not match/);
    expect(dependencies.derive).not.toHaveBeenCalled();
    expect(dependencies.saveEncryptedFile).not.toHaveBeenCalled();
  });

  it("discards late export encryption after cancellation without opening a save dialog", async () => {
    const { boundary, dependencies } = fixture();
    const pending = deferred<string>();
    dependencies.codec.encrypt.mockReturnValueOnce(pending.promise);
    const exported = boundary.export(exportInput);
    boundary.cancel();
    pending.resolve("late-ciphertext");
    await expect(exported).resolves.toEqual({ status: "cancelled" });
    expect(dependencies.saveEncryptedFile).not.toHaveBeenCalled();
  });

  it("propagates cancellation to an open native save operation and does not report success", async () => {
    const { boundary, dependencies } = fixture();
    const pending = deferred<{ status: "saved" }>();
    dependencies.saveEncryptedFile.mockReturnValueOnce(pending.promise);
    const exported = boundary.export(exportInput);
    await Promise.resolve();
    expect(dependencies.saveEncryptedFile).toHaveBeenCalled();
    const signal = dependencies.saveEncryptedFile.mock.calls[0][1];
    boundary.cancel();
    expect(signal.aborted).toBe(true);
    pending.resolve({ status: "saved" });
    await expect(exported).resolves.toEqual({ status: "cancelled" });
  });

  it("clears a late decrypted payload and creates no token after cancellation", async () => {
    const { boundary, dependencies } = fixture();
    const pending = deferred<WalletBackupContents>();
    dependencies.codec.decrypt.mockReturnValueOnce(pending.promise);
    const prepared = boundary.prepareImport(input);
    const assertion = expect(prepared).rejects.toThrow();
    boundary.cancel();
    const payload = contents();
    pending.resolve(payload);
    await assertion;
    expect(payload.mnemonic).toBe("");
    expect(dependencies.derive).not.toHaveBeenCalled();
  });

  it("retains only one preview and zeros the previous key when another import begins", async () => {
    const { boundary, dependencies, material } = fixture();
    const first = await boundary.prepareImport(input);
    const replacement = {
      identity: { ...identity },
      privateKey: Buffer.alloc(32, 7),
    };
    dependencies.derive.mockReturnValueOnce(replacement);
    dependencies.codec.decrypt.mockResolvedValueOnce(contents());
    const second = await boundary.prepareImport(input);
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
    expect(second.importToken).not.toBe(first.importToken);
    await expect(
      boundary.confirmImport({
        importToken: first.importToken,
        networkId: input.networkId,
        networkPrefix: input.networkPrefix,
      }),
    ).rejects.toThrow(/Unlock/);
  });

  it.each(["networkId", "networkPrefix"] as const)(
    "invalidates the secret preview if %s changes",
    async (key) => {
      const { boundary, material, dependencies } = fixture();
      const preview = await boundary.prepareImport(input);
      await expect(
        boundary.confirmImport({
          importToken: preview.importToken,
          networkId: input.networkId,
          networkPrefix: input.networkPrefix,
          [key]: key === "networkId" ? "other-network" : 753,
        }),
      ).rejects.toThrow(/network changed/);
      expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
      expect(dependencies.store).not.toHaveBeenCalled();
    },
  );

  it("expires the import token and zeros its key without a vault write", async () => {
    const { boundary, material, dependencies, tick } = fixture();
    const preview = await boundary.prepareImport(input);
    tick(120000);
    await expect(
      boundary.confirmImport({
        importToken: preview.importToken,
        networkId: input.networkId,
        networkPrefix: input.networkPrefix,
      }),
    ).rejects.toThrow(/timed out/);
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
    expect(dependencies.store).not.toHaveBeenCalled();
  });

  it("zeros unconfirmed keys on explicit cancellation", async () => {
    const { boundary, material } = fixture();
    await boundary.prepareImport(input);
    boundary.cancel();
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
  });

  it("deduplicates final confirmation and never destroys an in-flight vault store's input", async () => {
    const { boundary, dependencies, material } = fixture();
    const pending = deferred<void>();
    dependencies.store.mockReturnValueOnce(pending.promise);
    const preview = await boundary.prepareImport(input);
    const args = {
      importToken: preview.importToken,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
    };
    const first = boundary.confirmImport(args);
    const second = boundary.confirmImport(args);
    expect(first).toBe(second);
    boundary.cancel();
    expect(material.privateKey.some((byte) => byte !== 0)).toBe(true);
    pending.resolve(undefined);
    await expect(first).resolves.toEqual({
      identity,
      displayName: "Alice",
      domain: "default",
    });
    expect(dependencies.store).toHaveBeenCalledTimes(1);
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
  });

  it("consumes the token and clears material after a failed vault write", async () => {
    const { boundary, dependencies, material } = fixture();
    dependencies.store.mockRejectedValueOnce(new Error("Vault unavailable"));
    const preview = await boundary.prepareImport(input);
    const args = {
      importToken: preview.importToken,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
    };
    await expect(boundary.confirmImport(args)).rejects.toThrow(
      /Vault unavailable/,
    );
    expect(material.privateKey.every((byte) => byte === 0)).toBe(true);
    await expect(boundary.confirmImport(args)).rejects.toThrow(/Unlock/);
  });
});
