import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import EncryptedBackupDialog from "@/components/EncryptedBackupDialog.vue";
const identity = {
  accountId: "public-address",
  publicKeyHex: "22".repeat(32),
  signingAlgorithm: "ed25519",
};
const preview = {
  identity,
  displayName: "Alice",
  domain: "default",
  importToken: "opaque",
  expiresAtMs: Date.now() + 120000,
};
const setup = (mode: "save" | "restore" = "save") =>
  mount(EncryptedBackupDialog, {
    props: {
      open: true,
      mode,
      identity,
      recoveryPhrase: "only temporary setup phrase",
      displayName: "Alice",
      domain: "default",
      networkId: "network",
      networkPrefix: 369,
    },
    global: {
      plugins: [createPinia()],
      stubs: { AppDialog: { template: "<section><slot /></section>" } },
    },
  });
beforeEach(() => {
  window.iroha = {
    ...window.iroha,
    exportEncryptedBackup: vi.fn(async () => ({ status: "saved" as const })),
    openEncryptedBackup: vi.fn(async () => ({
      status: "selected" as const,
      encryptedJson: "ciphertext",
      fileName: "wallet.json",
    })),
    readSavedEncryptedBackup: vi.fn(async () => ({
      status: "selected" as const,
      encryptedJson: "ciphertext",
      fileName: "wallet.json",
    })),
    prepareEncryptedBackupImport: vi.fn(async () => preview),
    cancelBackupOperation: vi.fn(),
  };
});
const button = (wrapper: ReturnType<typeof setup>, label: string) =>
  wrapper.findAll("button").find((item) => item.text() === label)!;
const savePasswords = async (
  wrapper: ReturnType<typeof setup>,
  password: string,
) => {
  const inputs = wrapper.findAll('input[type="password"]');
  expect(inputs).toHaveLength(2);
  await inputs[0].setValue(password);
  await inputs[1].setValue(password);
  await wrapper.get("form").trigger("submit");
  await flushPromises();
};
describe("encrypted backup verification UI", () => {
  it("verifies the file it just saved by re-reading it with the single password re-entry", async () => {
    const wrapper = setup();
    expect(button(wrapper, "Open encrypted backup")).toBeUndefined();
    await savePasswords(wrapper, "password unchanged");
    expect(window.iroha.exportEncryptedBackup).toHaveBeenCalledWith({
      recoveryPhrase: "only temporary setup phrase",
      signingAlgorithm: "ed25519",
      networkPrefix: 369,
      displayName: "Alice",
      domain: "default",
      password: "password unchanged",
      passwordConfirmation: "password unchanged",
    });
    expect(window.iroha.readSavedEncryptedBackup).toHaveBeenCalledOnce();
    expect(window.iroha.openEncryptedBackup).not.toHaveBeenCalled();
    expect(window.iroha.prepareEncryptedBackupImport).toHaveBeenCalledWith({
      encryptedJson: "ciphertext",
      password: "password unchanged",
      networkId: "network",
      networkPrefix: 369,
    });
    const [exported] = vi.mocked(window.iroha.exportEncryptedBackup).mock
      .invocationCallOrder;
    const [reread] = vi.mocked(window.iroha.readSavedEncryptedBackup).mock
      .invocationCallOrder;
    const [unlocked] = vi.mocked(window.iroha.prepareEncryptedBackupImport).mock
      .invocationCallOrder;
    expect(exported).toBeLessThan(reread);
    expect(reread).toBeLessThan(unlocked);
    expect(wrapper.emitted("verified")).toHaveLength(1);
    expect(wrapper.emitted("close")).toHaveLength(1);
    expect(window.iroha.cancelBackupOperation).toHaveBeenCalled();
    wrapper.unmount();
  });
  it("never verifies a cancelled export", async () => {
    vi.mocked(window.iroha.exportEncryptedBackup).mockResolvedValueOnce({
      status: "cancelled",
    });
    const wrapper = setup();
    await savePasswords(wrapper, "exact password bytes");
    expect(window.iroha.readSavedEncryptedBackup).not.toHaveBeenCalled();
    expect(window.iroha.prepareEncryptedBackupImport).not.toHaveBeenCalled();
    expect(wrapper.emitted("verified")).toBeUndefined();
    expect(wrapper.find("input").element.value).toBe("");
    wrapper.unmount();
  });
  it("does not verify when the saved file cannot be re-read or unlocked", async () => {
    vi.mocked(window.iroha.readSavedEncryptedBackup).mockRejectedValueOnce(
      new Error("Save the encrypted backup again before verifying it."),
    );
    const wrapper = setup();
    await savePasswords(wrapper, "exact password bytes");
    expect(window.iroha.prepareEncryptedBackupImport).not.toHaveBeenCalled();
    expect(wrapper.emitted("verified")).toBeUndefined();
    expect(wrapper.text()).toContain(
      "Save the encrypted backup again before verifying it.",
    );

    vi.mocked(window.iroha.prepareEncryptedBackupImport).mockRejectedValueOnce(
      new Error("Backup password is incorrect."),
    );
    await savePasswords(wrapper, "exact password bytes");
    expect(wrapper.emitted("verified")).toBeUndefined();
    expect(wrapper.text()).toContain("Backup password is incorrect.");
    wrapper.unmount();
  });
  it("rejects verification of an encrypted file for another wallet", async () => {
    vi.mocked(window.iroha.prepareEncryptedBackupImport).mockResolvedValueOnce({
      ...preview,
      identity: { ...identity, publicKeyHex: "33".repeat(32) },
    });
    const wrapper = setup();
    await savePasswords(wrapper, "exact password bytes");
    expect(window.iroha.openEncryptedBackup).not.toHaveBeenCalled();
    expect(wrapper.emitted("verified")).toBeUndefined();
    expect(wrapper.text()).toContain(
      "This backup belongs to a different wallet.",
    );
    expect(window.iroha.cancelBackupOperation).toHaveBeenCalled();
    wrapper.unmount();
  });
  it("drops late import results after cancellation", async () => {
    let resolve!: (value: typeof preview) => void;
    vi.mocked(window.iroha.prepareEncryptedBackupImport).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const wrapper = setup("restore");
    await button(wrapper, "Open encrypted backup").trigger("click");
    await flushPromises();
    await wrapper.get("input").setValue("exact password bytes");
    await wrapper.get("form").trigger("submit");
    await button(wrapper, "Cancel").trigger("click");
    resolve(preview);
    await flushPromises();
    expect(wrapper.emitted("prepared")).toBeUndefined();
    expect(wrapper.emitted("verified")).toBeUndefined();
    wrapper.unmount();
  });
});
