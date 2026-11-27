import type { AccountAddressView } from "./iroha";

export interface EncryptedBackupExportInput {
  recoveryPhrase: string;
  signingAlgorithm: string;
  networkPrefix: number;
  displayName: string;
  domain: string;
  password: string;
  passwordConfirmation: string;
}

export type EncryptedBackupExportResult =
  | { status: "saved" }
  | { status: "cancelled" };

export type OpenEncryptedBackupResult =
  | { status: "selected"; encryptedJson: string; fileName: string }
  | { status: "cancelled" };

export interface EncryptedBackupImportInput {
  encryptedJson: string;
  password: string;
  networkId: string;
  networkPrefix: number;
}

export interface RestoredBackupIdentity {
  identity: AccountAddressView;
  displayName: string;
  domain: string;
}

export interface EncryptedBackupImportPreview extends RestoredBackupIdentity {
  importToken: string;
  expiresAtMs: number;
}

export interface ConfirmEncryptedBackupImportInput {
  importToken: string;
  networkId: string;
  networkPrefix: number;
}

export interface BackupBridge {
  openEncryptedBackup(): Promise<OpenEncryptedBackupResult>;
  /** Re-reads, once, the exact file the last committed export saved. */
  readSavedEncryptedBackup(): Promise<OpenEncryptedBackupResult>;
  exportEncryptedBackup(
    input: EncryptedBackupExportInput,
  ): Promise<EncryptedBackupExportResult>;
  prepareEncryptedBackupImport(
    input: EncryptedBackupImportInput,
  ): Promise<EncryptedBackupImportPreview>;
  confirmEncryptedBackupImport(
    input: ConfirmEncryptedBackupImportInput,
  ): Promise<RestoredBackupIdentity>;
  cancelBackupOperation(): void;
}
