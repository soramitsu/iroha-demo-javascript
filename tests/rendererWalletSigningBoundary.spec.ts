import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const readProjectFile = (path: string) =>
  readFileSync(resolve(process.cwd(), path), "utf8");

describe("renderer wallet signing boundary", () => {
  it("does not expose raw private-key bridge contracts", () => {
    const bridgeTypes = readProjectFile("src/types/iroha.d.ts");
    const services = readProjectFile("src/services/iroha.ts");

    for (const source of [bridgeTypes, services]) {
      expect(source).not.toContain("privateKeyHex");
      expect(source).not.toContain("seedHex");
      expect(source).not.toMatch(/\bgenerateKeyPair\b/);
      expect(source).not.toMatch(/\bderivePublicKey\b/);
      expect(source).not.toMatch(/\bstoreAccountSecret\b/);
    }
    expect(bridgeTypes).toContain("deriveAccountFromRecoveryPhrase");
    expect(bridgeTypes).toContain("storeAccountFromRecoveryPhrase");
  });

  it("keeps private-key state and inputs out of renderer setup views", () => {
    const accountSetup = readProjectFile("src/views/AccountSetupView.vue");
    const settingsSetup = readProjectFile("src/views/SetupView.vue");

    for (const source of [accountSetup, settingsSetup]) {
      expect(source).not.toContain("privateKeyHex");
      expect(source).not.toContain("Private Key (hex)");
      expect(source).not.toContain("Authority Private Key (hex)");
    }
  });

  it("does not publish the internal raw-key helpers on the preload API", () => {
    const preload = readProjectFile("electron/preload.ts");
    const exposedApi = preload.slice(
      preload.indexOf("const api: IrohaBridge ="),
      preload.indexOf('contextBridge.exposeInMainWorld("iroha", api)'),
    );

    expect(exposedApi).not.toMatch(/^\s{2}generateKeyPair\(/m);
    expect(exposedApi).not.toMatch(/^\s{2}derivePublicKey\(/m);
    expect(exposedApi).not.toMatch(/^\s{2}(?:async )?storeAccountSecret\(/m);
    expect(exposedApi).toMatch(/^\s{2}deriveAccountFromRecoveryPhrase\(/m);
    expect(exposedApi).toMatch(/^\s{2}async storeAccountFromRecoveryPhrase\(/m);
  });

  it("validates transfer quantity before endpoint, vault, quote, or signing work and forwards its literal unchanged", () => {
    const preload = readProjectFile("electron/preload.ts");
    const transferStart = preload.indexOf(
      "const prepareAssetTransferDraft = async (",
    );
    const transferEnd = preload.indexOf(
      "\nconst assetTransferReviews =",
      transferStart + 1,
    );
    const transfer = preload.slice(transferStart, transferEnd);

    const validation = transfer.indexOf(
      "const quantity = requirePositiveCanonicalQuantity(input.quantity);",
    );
    const endpointInspection = transfer.indexOf(
      "assertWriteConnectionMatchesEndpoint",
    );
    const vaultAccess = transfer.indexOf("withAssetTransferSigningMaterial");
    const quoteAndSign = transfer.indexOf(".quoteFees(");
    const instruction = transfer.indexOf("buildTransferAssetInstruction");

    expect(transferStart).toBeGreaterThanOrEqual(0);
    expect(transferEnd).toBeGreaterThan(transferStart);
    expect(validation).toBeGreaterThanOrEqual(0);
    expect(endpointInspection).toBeGreaterThan(validation);
    expect(vaultAccess).toBeGreaterThan(endpointInspection);
    expect(quoteAndSign).toBeGreaterThan(vaultAccess);
    expect(instruction).toBeGreaterThan(validation);
    expect(transfer).toMatch(
      /buildTransferAssetInstruction\(\{[\s\S]*?sourceAssetHoldingId,[\s\S]*?quantity,[\s\S]*?destinationAccountId,[\s\S]*?\}\)/u,
    );
    expect(transfer).not.toContain("quantity: input.quantity");
  });
});
