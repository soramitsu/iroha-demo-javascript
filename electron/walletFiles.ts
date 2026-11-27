import {
  dialog,
  ipcMain,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from "electron";
import { open } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { parseEncryptedBackupEnvelope } from "./encryptedBackup";
import { basename } from "node:path";
import type { OpenEncryptedBackupResult } from "../src/types/backup";

const MAX_BACKUP_BYTES = 64 * 1024;

/** Bounded, strict read of one encrypted backup file chosen by this process. */
const readEncryptedBackupFile = async (
  filePath: string,
  isCancelled: () => boolean,
): Promise<OpenEncryptedBackupResult> => {
  const handle = await open(filePath, "r");
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > MAX_BACKUP_BYTES)
      throw new Error("Backup files must be regular files up to 64 KiB.");
    const bytes = Buffer.alloc(MAX_BACKUP_BYTES + 1);
    try {
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      if (bytesRead > MAX_BACKUP_BYTES)
        throw new Error("Backup files must be at most 64 KiB.");
      if (isCancelled()) return { status: "cancelled" };
      const encryptedJson = new TextDecoder("utf-8", { fatal: true }).decode(
        bytes.subarray(0, bytesRead),
      );
      parseEncryptedBackupEnvelope(encryptedJson);
      return {
        status: "selected",
        encryptedJson,
        fileName: basename(filePath),
      };
    } finally {
      bytes.fill(0);
    }
  } finally {
    await handle.close();
  }
};

/** Native file access receives encrypted backup bytes only. */
export const registerWalletFileHandlers = (
  getWindow: () => BrowserWindow | null,
) => {
  let generation = 0;
  // The exact path the save dialog just committed. The renderer never supplies
  // a path; it may ask once to re-read this file to verify the written backup.
  let savedBackupPath: string | null = null;
  const owner = (event: IpcMainInvokeEvent) => {
    const window = getWindow();
    if (
      !window ||
      window.isDestroyed() ||
      event.sender !== window.webContents ||
      event.senderFrame !== window.webContents.mainFrame
    ) {
      throw new Error("Wallet files require the wallet window.");
    }
    return window;
  };
  ipcMain.handle("wallet-files:cancel", (event) => {
    owner(event);
    generation += 1;
    savedBackupPath = null;
  });
  ipcMain.handle("wallet-files:open-backup", async (event) => {
    const window = owner(event);
    const request = generation;
    const result = await dialog.showOpenDialog(window, {
      title: "Open encrypted backup",
      properties: ["openFile"],
      filters: [{ name: "Encrypted wallet backup", extensions: ["json"] }],
    });
    if (result.canceled || request !== generation || window.isDestroyed())
      return { status: "cancelled" };
    return readEncryptedBackupFile(
      result.filePaths[0],
      () => request !== generation || window.isDestroyed(),
    );
  });
  ipcMain.handle("wallet-files:read-saved-backup", async (event) => {
    const window = owner(event);
    const filePath = savedBackupPath;
    // One verification read per committed save; no file picker is involved.
    savedBackupPath = null;
    if (!filePath)
      throw new Error("Save the encrypted backup again before verifying it.");
    const request = generation;
    return readEncryptedBackupFile(
      filePath,
      () => request !== generation || window.isDestroyed(),
    );
  });
  ipcMain.handle(
    "wallet-files:save-backup",
    async (event, encryptedJson: unknown) => {
      const window = owner(event);
      savedBackupPath = null;
      if (
        typeof encryptedJson !== "string" ||
        Buffer.byteLength(encryptedJson, "utf8") > MAX_BACKUP_BYTES
      )
        throw new Error("Invalid encrypted backup file.");
      parseEncryptedBackupEnvelope(encryptedJson);
      const request = generation;
      const result = await dialog.showSaveDialog(window, {
        title: "Save encrypted backup",
        defaultPath: "sora-wallet-backup.json",
        filters: [{ name: "Encrypted wallet backup", extensions: ["json"] }],
      });
      if (
        result.canceled ||
        !result.filePath ||
        request !== generation ||
        window.isDestroyed()
      )
        return { status: "cancelled" };
      // No await between the cancellation check and the file commit.
      writeFileSync(result.filePath, encryptedJson, {
        encoding: "utf8",
        mode: 0o600,
      });
      savedBackupPath = result.filePath;
      return { status: "saved" };
    },
  );
  ipcMain.handle("wallet-files:save-qr", async (event, svg: unknown) => {
    const window = owner(event);
    if (
      typeof svg !== "string" ||
      !svg.trimStart().startsWith("<svg") ||
      Buffer.byteLength(svg, "utf8") > 1024 * 1024
    )
      throw new Error("Invalid QR image.");
    const request = generation;
    const result = await dialog.showSaveDialog(window, {
      title: "Save QR",
      defaultPath: "sora-wallet-address.svg",
      filters: [{ name: "QR image", extensions: ["svg"] }],
    });
    if (
      result.canceled ||
      !result.filePath ||
      request !== generation ||
      window.isDestroyed()
    )
      return { status: "cancelled" };
    writeFileSync(result.filePath, svg, "utf8");
    return { status: "saved" };
  });
};
