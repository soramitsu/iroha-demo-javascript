import { requireClipboardText } from "../electron/clipboard";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { assertTrustedMainFrameIpcSender } from "../electron/ipcTrustedMainFrame";

const trustedRendererUrl = "iroha-app://renderer/index.html";

const liveWindow = () => ({ isDestroyed: () => false });

describe("trusted main-frame IPC boundary", () => {
  it("accepts the live main window's top-level renderer frame and hash route", () => {
    const owner = liveWindow();
    const senderFrame = { url: `${trustedRendererUrl}#/wallet` };

    expect(() =>
      assertTrustedMainFrameIpcSender({
        owner,
        mainWindow: owner,
        senderFrame,
        mainFrame: senderFrame,
        trustedRendererUrl,
      }),
    ).not.toThrow();
  });

  it.each([
    {
      label: "missing owner",
      mutate: (input: BoundaryInput) => ({ ...input, owner: null }),
    },
    {
      label: "missing main window",
      mutate: (input: BoundaryInput) => ({ ...input, mainWindow: null }),
    },
    {
      label: "different owner",
      mutate: (input: BoundaryInput) => ({ ...input, owner: liveWindow() }),
    },
    {
      label: "destroyed owner",
      mutate: (input: BoundaryInput) => {
        const destroyedOwner = { isDestroyed: () => true };
        return {
          ...input,
          owner: destroyedOwner,
          mainWindow: destroyedOwner,
        };
      },
    },
    {
      label: "missing sender frame",
      mutate: (input: BoundaryInput) => ({ ...input, senderFrame: null }),
    },
    {
      label: "subframe",
      mutate: (input: BoundaryInput) => ({
        ...input,
        senderFrame: { url: trustedRendererUrl },
      }),
    },
    {
      label: "same-origin asset path",
      mutate: (input: BoundaryInput) => {
        const unexpectedFrame = {
          url: "iroha-app://renderer/assets/app.js",
        };
        return {
          ...input,
          senderFrame: unexpectedFrame,
          mainFrame: unexpectedFrame,
        };
      },
    },
    {
      label: "same-origin query",
      mutate: (input: BoundaryInput) => {
        const unexpectedFrame = {
          url: `${trustedRendererUrl}?mode=unexpected#/wallet`,
        };
        return {
          ...input,
          senderFrame: unexpectedFrame,
          mainFrame: unexpectedFrame,
        };
      },
    },
    {
      label: "empty trusted URL",
      mutate: (input: BoundaryInput) => {
        const emptyFrame = { url: "" };
        return {
          ...input,
          senderFrame: emptyFrame,
          mainFrame: emptyFrame,
          trustedRendererUrl: "",
        };
      },
    },
  ])("rejects $label", ({ mutate }) => {
    const owner = liveWindow();
    const senderFrame = { url: trustedRendererUrl };
    const input: BoundaryInput = {
      owner,
      mainWindow: owner,
      senderFrame,
      mainFrame: senderFrame,
      trustedRendererUrl,
    };

    expect(() => assertTrustedMainFrameIpcSender(mutate(input))).toThrow(
      /trusted top-level wallet frame/u,
    );
  });

  it("guards each vault, VPN and clipboard channel before dispatch", () => {
    const source = readFileSync(
      resolve(process.cwd(), "electron/main.ts"),
      "utf8",
    );
    const secureHandler = source.slice(
      source.indexOf("const handleTrustedIpc ="),
      source.indexOf("const registerVpnHandlers ="),
    );
    expect(secureHandler).toMatch(
      /assertTrustedMainFrameIpcEvent\(event\);\s*return handler\(event, \.\.\.args\)/,
    );
    expect(source).not.toMatch(/ipcMain\.handle\(\s*"(?:vpn|vault|clipboard):/);
    expect(source).toContain('handleTrustedIpc("clipboard:writeText"');
  });

  it("bounds clipboard text by UTF-8 byte length", () => {
    expect(requireClipboardText("α".repeat(32768))).toHaveLength(32768);
    expect(() => requireClipboardText("α".repeat(32769))).toThrow("byte limit");
    expect(() => requireClipboardText({ text: "value" })).toThrow("required");
  });

  it("never imports main-process-only Electron modules into the preload", () => {
    const preload = readFileSync(
      resolve(process.cwd(), "electron/preload.ts"),
      "utf8",
    );
    const electronImport = preload.match(
      /import \{([^}]*)\} from "electron";/u,
    );
    expect(electronImport).not.toBeNull();
    const names = electronImport![1]
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    expect(names.sort()).toEqual(["contextBridge", "ipcRenderer"]);
  });
});

type BoundaryInput = Parameters<typeof assertTrustedMainFrameIpcSender>[0];
