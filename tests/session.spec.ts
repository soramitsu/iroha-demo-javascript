import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { accountAddressBridge } from "./helpers/accountAddressBridge";
import {
  MINAMOTO_VAULT_MIGRATION_KEY,
  SESSION_STORAGE_KEY,
  SESSION_STORAGE_SCHEMA,
  useSessionStore,
} from "@/stores/session";
import {
  DEFAULT_CHAIN_PRESET,
  MINAMOTO_CHAIN_PRESET,
} from "@/constants/chains";
import { previousMinamotoPublicKeyHex } from "@/utils/minamotoAccountMigration";
import capture from "./fixtures/sora-cars-settlement-20261120/capture.json";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";

vi.mock("@iroha/iroha-js/browser", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@iroha/iroha-js/browser")>()),
  AccountAddress: {
    fromAccount: () => {
      throw new Error("Native binding is unavailable in the renderer.");
    },
    parseEncoded: () => {
      throw new Error("Native binding is unavailable in the renderer.");
    },
  },
}));

const ALICE_PUBLIC_KEY =
  "8A88E3DD7409F195FD52DB2D3CBA5D72CA6709BF1D94121BF3748801B40F6F5C";
const BOB_PUBLIC_KEY =
  "8139770EA87D175F56A35466C34C7ECCCB8D8A91B4EE37A25DF60F5B8FC9B394";
const accountIdFor = (publicKeyHex: string) =>
  accountAddressBridge.deriveAccountAddress({
    publicKeyHex,
    signingAlgorithm: "ed25519",
    networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
  }).accountId;
const ALICE_ACCOUNT_ID = accountIdFor(ALICE_PUBLIC_KEY);
const BOB_ACCOUNT_ID = accountIdFor(BOB_PUBLIC_KEY);
// Recorded on November 20 by the previous Iroha release from test seed 11.
const PREVIOUS_MINAMOTO_ID = capture.authority;
const PREVIOUS_PUBLIC_KEY = previousMinamotoPublicKeyHex(PREVIOUS_MINAMOTO_ID)!;
const PREVIOUS_TAIRA_ID =
  "testuﾛ1PｸCｶrﾑhyﾜｴﾄhｳﾔSqP2GFGﾗヱﾐｹﾇﾏzﾍｵﾐMﾇﾖﾄksJヱRRJXVB";
const MIGRATED_ID = accountAddressBridge.deriveAccountAddress({
  publicKeyHex: PREVIOUS_PUBLIC_KEY,
  signingAlgorithm: "ed25519",
  networkPrefix: MINAMOTO_CHAIN_PRESET.connection.networkPrefix,
}).accountId;
const snapshot = () =>
  JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}");

describe("session store v1", () => {
  beforeEach(() => {
    localStorage.clear();
    (window as { iroha?: unknown }).iroha = { ...accountAddressBridge };
    setActivePinia(createPinia());
  });

  it("initializes with the exact default chain and NetworkId", () => {
    const store = useSessionStore();

    expect(store.connection).toEqual(DEFAULT_CHAIN_PRESET.connection);
    expect(store.accounts).toEqual([]);
    expect(store.activeAccount).toBeNull();
    expect(store.hasAccount).toBe(false);
  });

  it("skips secure-vault IPC when there are no saved account identities", async () => {
    const isSecureVaultAvailable = vi.fn(async () => true);
    (window as { iroha?: unknown }).iroha = {
      ...accountAddressBridge,
      isSecureVaultAvailable,
    };
    const store = useSessionStore();

    await store.syncStoredSecrets();

    expect(store.secretsHydrated).toBe(true);
    expect(isSecureVaultAvailable).not.toHaveBeenCalled();
  });

  it("persists canonical accounts without renderer-held secrets", () => {
    const store = useSessionStore();
    store.addAccount({
      displayName: "Alice",
      domain: "default",
      accountId: ALICE_ACCOUNT_ID,
      publicKeyHex: ALICE_PUBLIC_KEY,
      hasStoredSecret: true,
      localOnly: false,
    });
    store.addAccount({
      displayName: "Bob",
      domain: "default",
      accountId: BOB_ACCOUNT_ID,
      publicKeyHex: BOB_PUBLIC_KEY,
      hasStoredSecret: true,
      localOnly: true,
    });
    store.setActiveAccount(ALICE_ACCOUNT_ID);
    store.updateAuthority({
      accountId: ALICE_ACCOUNT_ID,
      hasStoredSecret: true,
    });
    store.persistState();

    expect(store.activeAccount?.accountId).toBe(ALICE_ACCOUNT_ID);
    expect(store.hasAccount).toBe(true);
    expect(snapshot()).toMatchObject({
      schema: SESSION_STORAGE_SCHEMA,
      activeAccountId: ALICE_ACCOUNT_ID,
      accounts: [
        { accountId: ALICE_ACCOUNT_ID },
        { accountId: BOB_ACCOUNT_ID },
      ],
      authority: { accountId: ALICE_ACCOUNT_ID },
    });
    expect(JSON.stringify(snapshot())).not.toContain("privateKeyHex");
  });

  it("derives and rehydrates through preload when browser address operations are unavailable", async () => {
    const derive = vi.spyOn(window.iroha, "deriveAccountAddress");
    const normalize = vi.spyOn(window.iroha, "normalizeAccountId");
    const store = useSessionStore();
    store.addAccount({
      accountId: ALICE_ACCOUNT_ID,
      publicKeyHex: ALICE_PUBLIC_KEY,
      signingAlgorithm: "ed25519",
      hasStoredSecret: true,
    });
    store.persistState();

    setActivePinia(createPinia());
    const restored = useSessionStore();
    await restored.hydrate();

    expect(restored.activeAccount?.accountId).toBe(ALICE_ACCOUNT_ID);
    expect(restored.accounts).toHaveLength(1);
    expect(derive).toHaveBeenCalledWith({
      publicKeyHex: ALICE_PUBLIC_KEY,
      signingAlgorithm: "ed25519",
      networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
    });
    expect(normalize).toHaveBeenCalledWith({
      accountId: ALICE_ACCOUNT_ID,
      networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
    });
  });

  it("keeps the selected identity when its network prefix changes through preload", () => {
    const store = useSessionStore();
    store.addAccount({
      accountId: ALICE_ACCOUNT_ID,
      publicKeyHex: ALICE_PUBLIC_KEY,
      signingAlgorithm: "ed25519",
    });
    store.updateAuthority({ accountId: ALICE_ACCOUNT_ID });
    const nextPrefix = 753;
    const expected = accountAddressBridge.deriveAccountAddress({
      publicKeyHex: ALICE_PUBLIC_KEY,
      networkPrefix: nextPrefix,
      signingAlgorithm: "ed25519",
    }).accountId;

    expect(store.syncChainNetworkPrefix(nextPrefix)).toBe(true);

    expect(store.activeAccount?.accountId).toBe(expected);
    expect(store.authority.accountId).toBe(expected);
    expect(store.accounts).toHaveLength(1);
  });

  it("does not insert an empty account when preload cannot derive its identity", () => {
    const store = useSessionStore();
    vi.spyOn(window.iroha, "deriveAccountAddress").mockImplementation(() => {
      throw new Error("Native address admission failed.");
    });

    expect(() =>
      store.addAccount({
        accountId: ALICE_ACCOUNT_ID,
        publicKeyHex: ALICE_PUBLIC_KEY,
      }),
    ).toThrow("Native address admission failed.");

    expect(store.accounts).toEqual([]);
    expect(store.activeAccountId).toBeNull();
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it("does not overwrite an active account with an absent or invalid canonical identity", () => {
    const store = useSessionStore();
    store.addAccount({
      accountId: ALICE_ACCOUNT_ID,
      publicKeyHex: ALICE_PUBLIC_KEY,
    });
    const original = { ...store.activeAccount };

    for (const accountId of ["", "alice@wonderland", "not-an-account"]) {
      expect(() =>
        store.updateActiveAccount({ accountId, publicKeyHex: "" }),
      ).toThrow("A canonical account identity is required.");
      expect(store.activeAccount).toEqual(original);
      expect(store.accounts).toHaveLength(1);
    }
  });

  it("rejects an empty derived identity before adding it", () => {
    const store = useSessionStore();
    vi.spyOn(window.iroha, "deriveAccountAddress").mockReturnValue({
      accountId: "",
      publicKeyHex: ALICE_PUBLIC_KEY,
      signingAlgorithm: "ed25519",
    });

    expect(() => store.addAccount({ publicKeyHex: ALICE_PUBLIC_KEY })).toThrow(
      "The account identity is not canonical for this network.",
    );
    expect(store.accounts).toEqual([]);
    expect(store.activeAccountId).toBeNull();
  });

  it("hydrates only the exact v1 schema and NetworkId-bearing connection", async () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        schema: SESSION_STORAGE_SCHEMA,
        connection: TAIRA_CHAIN_PRESET.connection,
        authority: {
          accountId: ALICE_ACCOUNT_ID,
          signingAlgorithm: "ed25519",
          hasStoredSecret: true,
        },
        accounts: [
          {
            displayName: "Alice",
            domain: "default",
            accountId: ALICE_ACCOUNT_ID,
            publicKeyHex: ALICE_PUBLIC_KEY,
            signingAlgorithm: "ed25519",
            hasStoredSecret: true,
            localOnly: false,
          },
        ],
        activeAccountId: ALICE_ACCOUNT_ID,
      }),
    );

    const store = useSessionStore();
    await store.hydrate();

    expect(store.connection).toEqual(TAIRA_CHAIN_PRESET.connection);
    expect(store.activeAccount?.accountId).toBe(ALICE_ACCOUNT_ID);
    expect(store.authority.accountId).toBe(ALICE_ACCOUNT_ID);
    expect(store.secretsHydrated).toBe(false);
    expect(store.hasAccount).toBe(false);
  });

  it("hydrates local session state without waiting for the secure vault", async () => {
    const isSecureVaultAvailable = vi.fn(
      () => new Promise<boolean>(() => undefined),
    );
    (window as { iroha?: unknown }).iroha = {
      ...accountAddressBridge,
      isSecureVaultAvailable,
    };
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        schema: SESSION_STORAGE_SCHEMA,
        connection: TAIRA_CHAIN_PRESET.connection,
        authority: {
          accountId: ALICE_ACCOUNT_ID,
          signingAlgorithm: "ed25519",
          hasStoredSecret: true,
        },
        accounts: [
          {
            displayName: "Alice",
            domain: "default",
            accountId: ALICE_ACCOUNT_ID,
            publicKeyHex: ALICE_PUBLIC_KEY,
            signingAlgorithm: "ed25519",
            hasStoredSecret: true,
            localOnly: false,
          },
        ],
        activeAccountId: ALICE_ACCOUNT_ID,
      }),
    );

    const store = useSessionStore();
    await store.hydrate();

    expect(store.hydrated).toBe(true);
    expect(store.activeAccount?.accountId).toBe(ALICE_ACCOUNT_ID);
    expect(store.hasAccount).toBe(false);
    expect(isSecureVaultAvailable).not.toHaveBeenCalled();
  });

  it("rejects secret-bearing session payloads instead of migrating them", async () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        schema: SESSION_STORAGE_SCHEMA,
        connection: TAIRA_CHAIN_PRESET.connection,
        authority: {
          accountId: "",
          signingAlgorithm: "ed25519",
          hasStoredSecret: false,
        },
        accounts: [
          {
            displayName: "Alice",
            domain: "default",
            accountId: ALICE_ACCOUNT_ID,
            publicKeyHex: ALICE_PUBLIC_KEY,
            signingAlgorithm: "ed25519",
            privateKeyHex: "11".repeat(32),
            hasStoredSecret: true,
            localOnly: false,
          },
        ],
        activeAccountId: ALICE_ACCOUNT_ID,
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const store = useSessionStore();
    await store.hydrate();

    expect(store.accounts).toEqual([]);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    warn.mockRestore();
  });

  it("discards unsupported session schemas instead of migrating them", async () => {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        connection: TAIRA_CHAIN_PRESET.connection,
        account: { accountId: ALICE_ACCOUNT_ID },
      }),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const store = useSessionStore();
    await store.hydrate();

    expect(store.connection).toEqual(DEFAULT_CHAIN_PRESET.connection);
    expect(store.accounts).toEqual([]);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    warn.mockRestore();
  });

  it("rejects current-schema identities that need coercion or remapping", async () => {
    const current = {
      schema: SESSION_STORAGE_SCHEMA,
      connection: TAIRA_CHAIN_PRESET.connection,
      authority: {
        accountId: "",
        signingAlgorithm: "ed25519",
        hasStoredSecret: false,
      },
      accounts: [
        {
          displayName: "Alice",
          domain: "default",
          accountId: ALICE_ACCOUNT_ID,
          publicKeyHex: ALICE_PUBLIC_KEY,
          signingAlgorithm: "ed25519",
          hasStoredSecret: true,
          localOnly: false,
        },
      ],
      activeAccountId: ALICE_ACCOUNT_ID,
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    for (const payload of [
      {
        ...current,
        accounts: [{ ...current.accounts[0], accountId: BOB_ACCOUNT_ID }],
      },
      {
        ...current,
        accounts: [
          {
            ...current.accounts[0],
            publicKeyHex: ALICE_PUBLIC_KEY.toLowerCase(),
          },
        ],
      },
      {
        ...current,
        accounts: [{ ...current.accounts[0], hasStoredSecret: 1 }],
      },
      { ...current, activeAccountId: BOB_ACCOUNT_ID },
    ]) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
      setActivePinia(createPinia());
      const store = useSessionStore();
      await store.hydrate();
      expect(store.accounts).toEqual([]);
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    }
    warn.mockRestore();
  });

  describe("accounts saved before account IDs committed to their key", () => {
    const saveSession = ({
      connection = MINAMOTO_CHAIN_PRESET.connection as Record<string, unknown>,
      accountId = PREVIOUS_MINAMOTO_ID,
      publicKeyHex = PREVIOUS_PUBLIC_KEY,
      authorityId = "",
    } = {}) =>
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({
          schema: SESSION_STORAGE_SCHEMA,
          connection,
          authority: {
            accountId: authorityId,
            signingAlgorithm: "ed25519",
            hasStoredSecret: Boolean(authorityId),
          },
          accounts: [
            {
              displayName: "Alice",
              domain: "default",
              accountId,
              publicKeyHex,
              signingAlgorithm: "ed25519",
              hasStoredSecret: true,
              localOnly: false,
            },
          ],
          activeAccountId: accountId,
        }),
      );
    const installBridge = (
      migrateMinamotoAccountSecrets = vi.fn(async () => undefined),
      available = true,
    ) => {
      const listAccountSecretFlags = vi.fn(
        async ({ accountIds }: { accountIds: string[] }) =>
          Object.fromEntries(accountIds.map((id) => [id, true])),
      );
      (window as { iroha?: unknown }).iroha = {
        ...accountAddressBridge,
        isSecureVaultAvailable: vi.fn(async () => available),
        listAccountSecretFlags,
        migrateMinamotoAccountSecrets,
      };
      return { listAccountSecretFlags, migrateMinamotoAccountSecrets };
    };
    const start = async () => {
      setActivePinia(createPinia());
      const store = useSessionStore();
      await store.hydrate();
      return store;
    };
    const queuedKeys = () =>
      JSON.parse(localStorage.getItem(MINAMOTO_VAULT_MIGRATION_KEY) ?? "null");

    it("keeps a Minamoto account and moves its vault entry once", async () => {
      const bridge = installBridge();
      saveSession({ authorityId: PREVIOUS_MINAMOTO_ID });
      const store = await start();

      expect(store.connection).toEqual(MINAMOTO_CHAIN_PRESET.connection);
      expect(store.accounts).toHaveLength(1);
      expect(store.activeAccount).toMatchObject({
        accountId: MIGRATED_ID,
        displayName: "Alice",
        publicKeyHex: PREVIOUS_PUBLIC_KEY,
      });
      expect(store.authority.accountId).toBe(MIGRATED_ID);
      expect(localStorage.getItem(SESSION_STORAGE_KEY)).not.toContain(
        PREVIOUS_MINAMOTO_ID,
      );
      expect(queuedKeys()).toEqual([PREVIOUS_PUBLIC_KEY]);

      await store.syncStoredSecrets();
      expect(bridge.migrateMinamotoAccountSecrets).toHaveBeenCalledWith({
        publicKeysHex: [PREVIOUS_PUBLIC_KEY],
      });
      expect(
        bridge.migrateMinamotoAccountSecrets.mock.invocationCallOrder[0],
      ).toBeLessThan(
        bridge.listAccountSecretFlags.mock.invocationCallOrder[0]!,
      );
      expect(store.hasAccount).toBe(true);
      expect(queuedKeys()).toBeNull();

      const restarted = await start();
      await restarted.syncStoredSecrets();
      expect(restarted.activeAccount?.accountId).toBe(MIGRATED_ID);
      expect(bridge.migrateMinamotoAccountSecrets).toHaveBeenCalledTimes(1);
    });

    it("retries the vault step on the next start until it succeeds", async () => {
      const warn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);
      installBridge(undefined, false);
      saveSession();
      await (await start()).syncStoredSecrets();
      expect(queuedKeys()).toEqual([PREVIOUS_PUBLIC_KEY]);

      installBridge(
        vi.fn(async () => {
          throw new Error("The secure vault could not be read.");
        }),
      );
      await (await start()).syncStoredSecrets();
      expect(queuedKeys()).toEqual([PREVIOUS_PUBLIC_KEY]);
      expect(warn).toHaveBeenCalledTimes(1);

      const { migrateMinamotoAccountSecrets } = installBridge();
      const store = await start();
      expect(store.activeAccount?.accountId).toBe(MIGRATED_ID);
      await store.syncStoredSecrets();
      expect(migrateMinamotoAccountSecrets).toHaveBeenCalledTimes(1);
      expect(queuedKeys()).toBeNull();
      warn.mockRestore();
    });

    it("does not migrate TAIRA, another endpoint or an ID of a different key", async () => {
      const warn = vi
        .spyOn(console, "warn")
        .mockImplementation(() => undefined);
      const bridge = installBridge();
      for (const change of [
        {
          connection: TAIRA_CHAIN_PRESET.connection,
          accountId: PREVIOUS_TAIRA_ID,
        },
        { connection: TAIRA_CHAIN_PRESET.connection },
        {
          connection: {
            ...MINAMOTO_CHAIN_PRESET.connection,
            toriiUrl: "https://minamoto.example",
          },
        },
        { publicKeyHex: ALICE_PUBLIC_KEY },
        { accountId: capture.wrongAuthority },
      ]) {
        saveSession(change);
        const store = await start();
        await store.syncStoredSecrets();
        expect(store.accounts).toEqual([]);
        expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
        expect(queuedKeys()).toBeNull();
      }
      expect(bridge.migrateMinamotoAccountSecrets).not.toHaveBeenCalled();
      warn.mockRestore();
    });
  });

  it("selecting a preset endpoint applies its exact chain identity", () => {
    const store = useSessionStore();

    store.updateConnection({
      toriiUrl: MINAMOTO_CHAIN_PRESET.connection.toriiUrl,
    });

    expect(store.connection).toEqual(MINAMOTO_CHAIN_PRESET.connection);
  });

  it("refreshes secret flags from the secure vault", async () => {
    const store = useSessionStore();
    store.addAccount({
      displayName: "Alice",
      domain: "default",
      accountId: ALICE_ACCOUNT_ID,
      publicKeyHex: ALICE_PUBLIC_KEY,
      hasStoredSecret: false,
      localOnly: false,
    });
    store.updateAuthority({ accountId: ALICE_ACCOUNT_ID });
    const listAccountSecretFlags = vi.fn(async () => ({
      [ALICE_ACCOUNT_ID]: true,
    }));
    (window as { iroha?: unknown }).iroha = {
      ...accountAddressBridge,
      isSecureVaultAvailable: vi.fn(async () => true),
      listAccountSecretFlags,
    };

    await store.syncStoredSecrets();

    expect(listAccountSecretFlags).toHaveBeenCalledTimes(1);
    expect(listAccountSecretFlags).toHaveBeenCalledWith({
      accountIds: [ALICE_ACCOUNT_ID],
    });
    expect(store.activeAccount?.hasStoredSecret).toBe(true);
    expect(store.authority.hasStoredSecret).toBe(true);
    expect(store.secretsHydrated).toBe(true);
    expect(store.hasAccount).toBe(true);
    expect(snapshot().connection.networkId).toBe(
      DEFAULT_CHAIN_PRESET.connection.networkId,
    );
  });

  it("deduplicates concurrent vault synchronization", async () => {
    const store = useSessionStore();
    store.addAccount({
      displayName: "Alice",
      domain: "default",
      accountId: ALICE_ACCOUNT_ID,
      publicKeyHex: ALICE_PUBLIC_KEY,
      hasStoredSecret: false,
      localOnly: false,
    });
    let resolveFlags: ((flags: Record<string, boolean>) => void) | undefined;
    const listAccountSecretFlags = vi.fn(
      () =>
        new Promise<Record<string, boolean>>((resolve) => {
          resolveFlags = resolve;
        }),
    );
    (window as { iroha?: unknown }).iroha = {
      ...accountAddressBridge,
      isSecureVaultAvailable: vi.fn(async () => true),
      listAccountSecretFlags,
    };

    const first = store.syncStoredSecrets();
    const second = store.syncStoredSecrets();
    await Promise.resolve();
    await Promise.resolve();

    expect(listAccountSecretFlags).toHaveBeenCalledTimes(1);
    resolveFlags?.({ [ALICE_ACCOUNT_ID]: true });
    await Promise.all([first, second]);
    expect(store.activeAccount?.hasStoredSecret).toBe(true);
  });
});
