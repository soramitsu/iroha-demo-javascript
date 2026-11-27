import { randomBytes } from "node:crypto";
import type {
  AccountAddressView,
  RecoveryAccountInput,
} from "../src/types/iroha";
import type {
  ConfirmEncryptedBackupImportInput,
  EncryptedBackupExportInput,
  EncryptedBackupExportResult,
  EncryptedBackupImportInput,
  EncryptedBackupImportPreview,
  RestoredBackupIdentity,
} from "../src/types/backup";
import { normalizeMnemonicPhrase } from "../src/utils/mnemonic";
import {
  assertBackupPassword,
  BACKUP_CONTENT_SCHEMA,
  EncryptedBackupCodec,
  type WalletBackupContents,
} from "./encryptedBackup";

const IMPORT_LIFETIME_MS = 120000;
export interface BackupAccountMaterial {
  identity: AccountAddressView;
  privateKey: Buffer;
}
export interface BackupReviewDependencies {
  derive(input: RecoveryAccountInput): BackupAccountMaterial;
  store(material: BackupAccountMaterial): Promise<void>;
  saveEncryptedFile(
    encryptedJson: string,
    signal: AbortSignal,
  ): Promise<EncryptedBackupExportResult>;
  codec?: Pick<EncryptedBackupCodec, "encrypt" | "decrypt">;
  now?: () => number;
  randomToken?: () => string;
}

type ImportEntry = {
  token: string;
  context: { networkId: string; networkPrefix: number };
  material: BackupAccountMaterial;
  preview: RestoredBackupIdentity;
  expiresAtMs: number;
  state: "prepared" | "storing";
  inFlight?: Promise<RestoredBackupIdentity>;
};
const copyPublic = (value: RestoredBackupIdentity): RestoredBackupIdentity => ({
  identity: { ...value.identity },
  displayName: value.displayName,
  domain: value.domain,
});
const assertFields = (input: unknown, fields: string[]) => {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).length !== fields.length ||
    fields.some((field) => !Object.prototype.hasOwnProperty.call(input, field))
  ) {
    throw new Error("Backup request contains unsupported fields.");
  }
};
const assertContext = (input: { networkId: string; networkPrefix: number }) => {
  if (
    typeof input.networkId !== "string" ||
    !input.networkId ||
    input.networkId.trim() !== input.networkId ||
    !Number.isInteger(input.networkPrefix) ||
    input.networkPrefix < 0 ||
    input.networkPrefix > 65535
  )
    throw new Error("Choose a valid wallet network before restoring a backup.");
};

/** One cancellable crypto operation and one public-preview import token per window. */
export class BackupReviewBoundary {
  private controller: AbortController | null = null;
  private pending: ImportEntry | null = null;
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly codec: Pick<EncryptedBackupCodec, "encrypt" | "decrypt">;
  private readonly now: () => number;
  private readonly randomToken: () => string;

  constructor(private readonly dependencies: BackupReviewDependencies) {
    this.codec = dependencies.codec ?? new EncryptedBackupCodec();
    this.now = dependencies.now ?? Date.now;
    this.randomToken =
      dependencies.randomToken ?? (() => randomBytes(32).toString("base64url"));
  }

  private begin(): AbortController {
    if (this.pending?.state === "storing")
      throw new Error("Wallet restoration is finishing. Please wait.");
    this.cancel();
    const controller = new AbortController();
    this.controller = controller;
    return controller;
  }

  async export(
    input: EncryptedBackupExportInput,
  ): Promise<EncryptedBackupExportResult> {
    assertFields(input, [
      "recoveryPhrase",
      "signingAlgorithm",
      "networkPrefix",
      "displayName",
      "domain",
      "password",
      "passwordConfirmation",
    ]);
    assertBackupPassword(input.password);
    if (input.password !== input.passwordConfirmation)
      throw new Error("Passwords do not match.");
    const controller = this.begin();
    let contents: WalletBackupContents | undefined;
    let material: BackupAccountMaterial | undefined;
    let phrase = "";
    try {
      phrase = normalizeMnemonicPhrase(input.recoveryPhrase);
      material = this.dependencies.derive({
        recoveryPhrase: phrase,
        signingAlgorithm: input.signingAlgorithm,
        networkPrefix: input.networkPrefix,
      });
      const wordCount = phrase.split(" ").length;
      if (wordCount !== 12 && wordCount !== 24)
        throw new Error("Invalid recovery phrase word count.");
      contents = {
        schema: BACKUP_CONTENT_SCHEMA,
        mnemonic: phrase,
        wordCount,
        signingAlgorithm: material.identity.signingAlgorithm,
        createdAt: new Date(this.now()).toISOString(),
        ...(input.displayName.trim()
          ? { displayName: input.displayName.trim() }
          : {}),
        ...(input.domain.trim() ? { domain: input.domain.trim() } : {}),
      };
      // Export never needs the derived signing key after identity validation.
      material.privateKey.fill(0);
      material = undefined;
      const encryptedJson = await this.codec.encrypt(
        contents,
        input.password,
        controller.signal,
      );
      controller.signal.throwIfAborted();
      // Only ciphertext crosses to the native file dialog / write handler.
      const result = await this.dependencies.saveEncryptedFile(
        encryptedJson,
        controller.signal,
      );
      if (controller.signal.aborted) return { status: "cancelled" };
      return result;
    } catch (error) {
      if (controller.signal.aborted) return { status: "cancelled" };
      throw error;
    } finally {
      material?.privateKey.fill(0);
      if (contents) contents.mnemonic = "";
      phrase = "";
      if (this.controller === controller) this.controller = null;
    }
  }

  async prepareImport(
    input: EncryptedBackupImportInput,
  ): Promise<EncryptedBackupImportPreview> {
    assertFields(input, [
      "encryptedJson",
      "password",
      "networkId",
      "networkPrefix",
    ]);
    assertContext(input);
    const controller = this.begin();
    let contents: WalletBackupContents | undefined;
    let material: BackupAccountMaterial | undefined;
    try {
      contents = await this.codec.decrypt(
        input.encryptedJson,
        input.password,
        controller.signal,
      );
      controller.signal.throwIfAborted();
      material = this.dependencies.derive({
        recoveryPhrase: contents.mnemonic,
        signingAlgorithm: contents.signingAlgorithm,
        networkPrefix: input.networkPrefix,
      });
      contents.mnemonic = "";
      controller.signal.throwIfAborted();
      const preview: RestoredBackupIdentity = {
        identity: { ...material.identity },
        displayName: contents.displayName ?? "",
        domain: contents.domain ?? "default",
      };
      const token = this.randomToken();
      const expiresAtMs = this.now() + IMPORT_LIFETIME_MS;
      this.pending = {
        token,
        context: {
          networkId: input.networkId,
          networkPrefix: input.networkPrefix,
        },
        material,
        preview,
        expiresAtMs,
        state: "prepared",
      };
      material = undefined; // Ownership transfers to the bounded pending token.
      this.expiryTimer = setTimeout(() => {
        if (this.pending?.token === token && this.pending.state === "prepared")
          this.clearPending();
      }, IMPORT_LIFETIME_MS);
      return { importToken: token, expiresAtMs, ...copyPublic(preview) };
    } finally {
      if (contents) contents.mnemonic = "";
      material?.privateKey.fill(0);
      if (this.controller === controller) this.controller = null;
    }
  }

  confirmImport(
    input: ConfirmEncryptedBackupImportInput,
  ): Promise<RestoredBackupIdentity> {
    assertFields(input, ["importToken", "networkId", "networkPrefix"]);
    const entry = this.pending;
    if (!entry || input.importToken !== entry.token)
      return Promise.reject(
        new Error("Unlock the backup again before restoring this wallet."),
      );
    if (
      input.networkId !== entry.context.networkId ||
      input.networkPrefix !== entry.context.networkPrefix
    ) {
      if (entry.state === "prepared") this.clearPending();
      return Promise.reject(
        new Error("The wallet network changed. Unlock the backup again."),
      );
    }
    if (entry.inFlight) return entry.inFlight;
    if (this.now() >= entry.expiresAtMs) {
      this.clearPending();
      return Promise.reject(
        new Error("Backup preview timed out. Unlock the backup again."),
      );
    }
    entry.state = "storing";
    clearTimeout(this.expiryTimer);
    entry.inFlight = this.storeImport(entry);
    return entry.inFlight;
  }

  private async storeImport(
    entry: ImportEntry,
  ): Promise<RestoredBackupIdentity> {
    try {
      await this.dependencies.store(entry.material);
      return copyPublic(entry.preview);
    } finally {
      // The token is consumed on success or failure. A retry must unlock again.
      entry.material.privateKey.fill(0);
      if (this.pending === entry) this.pending = null;
    }
  }

  cancel(): void {
    this.controller?.abort();
    this.controller = null;
    // Once confirmation starts, the vault write is already authorized. Do not
    // destroy its input while the asynchronous native store still consumes it.
    if (this.pending?.state !== "storing") this.clearPending();
  }

  private clearPending() {
    clearTimeout(this.expiryTimer);
    this.expiryTimer = undefined;
    this.pending?.material.privateKey.fill(0);
    this.pending = null;
  }
}
