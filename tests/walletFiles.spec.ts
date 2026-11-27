// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const native = vi.hoisted(() => ({
  handlers: new Map<string, (...args: any[]) => any>(),
  save: vi.fn(),
  open: vi.fn(),
}));
vi.mock("electron", () => ({
  ipcMain: {
    handle: (name: string, handler: (...args: any[]) => any) =>
      native.handlers.set(name, handler),
  },
  dialog: { showOpenDialog: native.open, showSaveDialog: native.save },
}));
import { registerWalletFileHandlers } from "../electron/walletFiles";
const envelope = JSON.stringify({
  schema: "iroha-wallet-encrypted-backup/v1",
  kdf: {
    name: "scrypt",
    N: 131072,
    r: 8,
    p: 1,
    keyLength: 32,
    salt: Buffer.alloc(16).toString("base64"),
  },
  cipher: {
    name: "aes-256-gcm",
    iv: Buffer.alloc(12).toString("base64"),
    tag: Buffer.alloc(16).toString("base64"),
    ciphertext: Buffer.from("encrypted").toString("base64"),
  },
});
let event: any;
beforeEach(() => {
  native.handlers.clear();
  native.save.mockReset();
  native.open.mockReset();
  const frame = {};
  const contents = { mainFrame: frame };
  const window = { webContents: contents, isDestroyed: () => false };
  event = { sender: contents, senderFrame: frame };
  registerWalletFileHandlers(() => window as any);
});
const invoke = (name: string, ...args: any[]) =>
  native.handlers.get(name)!(event, ...args);
describe("native wallet file dialogs", () => {
  it("does not write when the dialog is cancelled or when cancellation arrives before it closes", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      native.save.mockResolvedValueOnce({ canceled: true, filePath: path });
      expect(await invoke("wallet-files:save-backup", envelope)).toEqual({
        status: "cancelled",
      });
      expect(existsSync(path)).toBe(false);
      let complete!: (value: any) => void;
      native.save.mockReturnValueOnce(
        new Promise((done) => {
          complete = done;
        }),
      );
      const saving = invoke("wallet-files:save-backup", envelope);
      await invoke("wallet-files:cancel");
      complete({ canceled: false, filePath: path });
      expect(await saving).toEqual({ status: "cancelled" });
      expect(existsSync(path)).toBe(false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("writes only a strict encrypted envelope and returns the actual saved outcome", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      await expect(
        invoke(
          "wallet-files:save-backup",
          JSON.stringify({ mnemonic: "abandon" }),
        ),
      ).rejects.toThrow();
      expect(native.save).not.toHaveBeenCalled();
      native.save.mockResolvedValueOnce({ canceled: false, filePath: path });
      expect(await invoke("wallet-files:save-backup", envelope)).toEqual({
        status: "saved",
      });
      expect(await readFile(path, "utf8")).toBe(envelope);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("bounds native reads and rejects another frame", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      await writeFile(path, "x".repeat(65537));
      native.open.mockResolvedValueOnce({ canceled: false, filePaths: [path] });
      await expect(invoke("wallet-files:open-backup")).rejects.toThrow(
        "64 KiB",
      );
      expect(() =>
        native.handlers.get("wallet-files:cancel")!({
          ...event,
          senderFrame: {},
        }),
      ).toThrow("wallet window");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("rejects plaintext files before returning any file content to the renderer", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      await writeFile(path, JSON.stringify({ recoveryPhrase: "secret words" }));
      native.open.mockResolvedValue({ canceled: false, filePaths: [path] });
      await expect(invoke("wallet-files:open-backup")).rejects.toThrow();
      await writeFile(path, envelope);
      expect(await invoke("wallet-files:open-backup")).toEqual({
        status: "selected",
        encryptedJson: envelope,
        fileName: "backup.json",
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("re-reads exactly the file it just saved, once, without a file picker", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      await expect(invoke("wallet-files:read-saved-backup")).rejects.toThrow(
        "Save the encrypted backup again",
      );
      native.save.mockResolvedValueOnce({ canceled: false, filePath: path });
      expect(await invoke("wallet-files:save-backup", envelope)).toEqual({
        status: "saved",
      });
      expect(await invoke("wallet-files:read-saved-backup")).toEqual({
        status: "selected",
        encryptedJson: envelope,
        fileName: "backup.json",
      });
      expect(native.open).not.toHaveBeenCalled();
      await expect(invoke("wallet-files:read-saved-backup")).rejects.toThrow(
        "Save the encrypted backup again",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("forgets the saved path after cancellation or a cancelled save", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      native.save.mockResolvedValueOnce({ canceled: false, filePath: path });
      await invoke("wallet-files:save-backup", envelope);
      await invoke("wallet-files:cancel");
      await expect(invoke("wallet-files:read-saved-backup")).rejects.toThrow(
        "Save the encrypted backup again",
      );
      native.save.mockResolvedValueOnce({ canceled: false, filePath: path });
      await invoke("wallet-files:save-backup", envelope);
      native.save.mockResolvedValueOnce({ canceled: true, filePath: path });
      expect(await invoke("wallet-files:save-backup", envelope)).toEqual({
        status: "cancelled",
      });
      await expect(invoke("wallet-files:read-saved-backup")).rejects.toThrow(
        "Save the encrypted backup again",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("applies the bounded strict envelope read to the saved path", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-files-"));
    const path = join(dir, "backup.json");
    try {
      native.save.mockResolvedValue({ canceled: false, filePath: path });
      await invoke("wallet-files:save-backup", envelope);
      await writeFile(path, "x".repeat(65537));
      await expect(invoke("wallet-files:read-saved-backup")).rejects.toThrow(
        "64 KiB",
      );
      await invoke("wallet-files:save-backup", envelope);
      await writeFile(path, JSON.stringify({ recoveryPhrase: "secret words" }));
      await expect(invoke("wallet-files:read-saved-backup")).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
