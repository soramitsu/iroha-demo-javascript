import { defineStore } from "pinia";
import { CHAIN_PRESETS, DEFAULT_CHAIN_PRESET } from "@/constants/chains";
import { deriveAccountAddress, normalizeAccountId } from "@/services/iroha";
import {
  normalizeChainIdValue,
  normalizeNetworkPrefixValue,
} from "@/utils/chainMetadata";
import { normalizeEndpointUrl } from "@/utils/endpoint";
import { MINAMOTO_NETWORK_PREFIX } from "@/utils/firstReleaseNetworkIdentity";
import {
  normalizeNetworkIdLiteral,
  normalizeOptionalNetworkIdLiteral,
} from "@/utils/networkId";
import {
  DEFAULT_SIGNING_ALGORITHM,
  normalizeStoredSigningAlgorithm,
} from "@/utils/signingAlgorithms";
import { migrateMinamotoSession } from "@/utils/minamotoAccountMigration";

export const SESSION_STORAGE_SCHEMA = "iroha-demo-session/v1" as const;
export const SESSION_STORAGE_KEY = "iroha-demo:session:v1";
/** Public keys of migrated Minamoto accounts whose vault entries must follow. */
export const MINAMOTO_VAULT_MIGRATION_KEY =
  "iroha-demo:minamoto-vault-migration:v1";

export type ConnectionConfig = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  assetDefinitionId: string;
  networkPrefix: number;
};

export type UserProfile = {
  displayName: string;
  domain: string;
  accountId: string;
  publicKeyHex: string;
  signingAlgorithm: string;
  hasStoredSecret?: boolean;
  localOnly: boolean;
};

export type AuthorityProfile = {
  accountId: string;
  signingAlgorithm?: string;
  hasStoredSecret?: boolean;
};

export type SessionState = {
  hydrated: boolean;
  secretsHydrated: boolean;
  secretsSyncing: boolean;
  connection: ConnectionConfig;
  authority: AuthorityProfile;
  accounts: UserProfile[];
  activeAccountId: string | null;
  customChains: SavedChain[];
};

export type SavedChain = ConnectionConfig & {
  id: string;
  label: string;
};

const DEFAULT_DOMAIN_LABEL = "default";
const defaultUser = (): UserProfile => ({
  displayName: "",
  domain: DEFAULT_DOMAIN_LABEL,
  accountId: "",
  publicKeyHex: "",
  signingAlgorithm: DEFAULT_SIGNING_ALGORITHM,
  hasStoredSecret: false,
  localOnly: false,
});

const defaultState = (): SessionState => ({
  hydrated: false,
  secretsHydrated: false,
  secretsSyncing: false,
  connection: { ...DEFAULT_CHAIN_PRESET.connection },
  authority: {
    accountId: "",
    signingAlgorithm: DEFAULT_SIGNING_ALGORITHM,
    hasStoredSecret: false,
  },
  accounts: [],
  activeAccountId: null,
  customChains: [],
});

const trimString = (value: unknown): string => String(value ?? "").trim();

const isCanonicalAccountCandidate = (
  value: string,
  networkPrefix: number,
): boolean => {
  const literal = trimString(value);
  if (!literal || literal !== value) return false;
  try {
    return (
      normalizeAccountId({ accountId: literal, networkPrefix }) === literal
    );
  } catch {
    return false;
  }
};

const normalizeDomainLabel = (domain: string): string =>
  trimString(domain) || DEFAULT_DOMAIN_LABEL;

const deriveAccountAddressesFromProfile = (
  user: Partial<UserProfile> & Record<string, unknown>,
  networkPrefix: number,
): {
  accountId: string;
  publicKeyHex: string;
  signingAlgorithm: string;
} | null => {
  const publicKeyLiteral = trimString(user.publicKeyHex);
  if (!publicKeyLiteral) {
    return null;
  }
  const identity = deriveAccountAddress({
    publicKeyHex: publicKeyLiteral,
    signingAlgorithm: normalizeStoredSigningAlgorithm(user.signingAlgorithm),
    networkPrefix,
  });
  if (!isCanonicalAccountCandidate(identity.accountId, networkPrefix)) {
    throw new Error("The account identity is not canonical for this network.");
  }
  return identity;
};

const resolveAccountIdLiteral = (
  user: Partial<UserProfile> & Record<string, unknown>,
  _networkPrefix: number,
  derivedAccountId?: string | null,
): string => {
  const accountId = trimString(user.accountId);
  if (derivedAccountId) {
    return derivedAccountId;
  }
  return isCanonicalAccountCandidate(accountId, _networkPrefix)
    ? accountId
    : "";
};

const normalizeUser = (
  user: Partial<UserProfile> & Record<string, unknown>,
  options?: { networkPrefix?: number },
): UserProfile => {
  const normalized = { ...defaultUser(), ...user };
  const networkPrefix =
    options?.networkPrefix ?? DEFAULT_CHAIN_PRESET.connection.networkPrefix;
  const derivedAccountAddresses = deriveAccountAddressesFromProfile(
    normalized,
    networkPrefix,
  );
  const resolvedAccountId = resolveAccountIdLiteral(
    normalized,
    networkPrefix,
    derivedAccountAddresses?.accountId,
  );
  if (!resolvedAccountId) {
    throw new Error("A canonical account identity is required.");
  }
  return {
    displayName: trimString(normalized.displayName),
    domain: normalizeDomainLabel(normalized.domain),
    accountId: resolvedAccountId,
    publicKeyHex:
      derivedAccountAddresses?.publicKeyHex ??
      trimString(normalized.publicKeyHex),
    signingAlgorithm:
      derivedAccountAddresses?.signingAlgorithm ??
      normalizeStoredSigningAlgorithm(normalized.signingAlgorithm),
    hasStoredSecret: Boolean(normalized.hasStoredSecret),
    localOnly: Boolean(normalized.localOnly),
  };
};

const normalizeAuthority = (
  authority: Partial<AuthorityProfile> & Record<string, unknown>,
): AuthorityProfile => ({
  accountId: trimString(authority.accountId),
  signingAlgorithm: normalizeStoredSigningAlgorithm(authority.signingAlgorithm),
  hasStoredSecret: Boolean(authority.hasStoredSecret),
});

const assertExactKeys = (
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string,
) => {
  const actual = Object.keys(value).sort();
  const canonical = [...expected].sort();
  if (
    actual.length !== canonical.length ||
    actual.some((key, index) => key !== canonical[index])
  ) {
    throw new Error(`${label} does not match the current session schema.`);
  }
};

const requireRecord = (
  value: unknown,
  label: string,
): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
};

const assertCurrentSessionPayload = (
  payload: Record<string, unknown>,
): void => {
  assertExactKeys(
    payload,
    ["schema", "connection", "authority", "accounts", "activeAccountId"],
    "Saved session",
  );
  assertExactKeys(
    requireRecord(payload.connection, "Saved session connection"),
    ["toriiUrl", "chainId", "networkId", "assetDefinitionId", "networkPrefix"],
    "Saved session connection",
  );
  assertExactKeys(
    requireRecord(payload.authority, "Saved session authority"),
    ["accountId", "signingAlgorithm", "hasStoredSecret"],
    "Saved session authority",
  );
  if (!Array.isArray(payload.accounts)) {
    throw new Error("Saved session accounts must be an array.");
  }
  payload.accounts.forEach((account, index) => {
    assertExactKeys(
      requireRecord(account, `Saved session account ${index}`),
      [
        "displayName",
        "domain",
        "accountId",
        "publicKeyHex",
        "signingAlgorithm",
        "hasStoredSecret",
        "localOnly",
      ],
      `Saved session account ${index}`,
    );
  });
  if (
    payload.activeAccountId !== null &&
    typeof payload.activeAccountId !== "string"
  ) {
    throw new Error("Saved session activeAccountId must be a string or null.");
  }
};

const requireCanonicalStoredString = (
  value: unknown,
  label: string,
  allowEmpty = false,
): string => {
  if (typeof value !== "string" || value.trim() !== value) {
    throw new Error(`${label} must be a canonical string.`);
  }
  if (!allowEmpty && !value) {
    throw new Error(`${label} must not be empty.`);
  }
  return value;
};

const requireStoredBoolean = (value: unknown, label: string): boolean => {
  if (typeof value !== "boolean") {
    throw new Error(`${label} must be a boolean.`);
  }
  return value;
};

const requireCanonicalStoredSigningAlgorithm = (
  value: unknown,
  label: string,
): string => {
  const literal = requireCanonicalStoredString(value, label);
  if (normalizeStoredSigningAlgorithm(literal) !== literal) {
    throw new Error(`${label} is not canonical.`);
  }
  return literal;
};

const readMinamotoVaultMigration = (): string[] => {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(MINAMOTO_VAULT_MIGRATION_KEY) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter(
          (key): key is string =>
            typeof key === "string" && /^[0-9A-F]{64}$/u.test(key),
        )
      : [];
  } catch {
    return [];
  }
};

const parseStoredConnection = (value: unknown): ConnectionConfig => {
  const record = requireRecord(value, "Saved session connection");
  const toriiUrl = requireCanonicalStoredString(
    record.toriiUrl,
    "Saved connection Torii endpoint",
  );
  if (normalizeEndpointUrl(toriiUrl) !== toriiUrl) {
    throw new Error("Saved connection Torii endpoint is not canonical.");
  }
  const chainId = requireCanonicalStoredString(
    record.chainId,
    "Saved connection chain ID",
  );
  const networkId = requireCanonicalStoredString(
    record.networkId,
    "Saved connection NetworkId",
    true,
  );
  if (
    networkId &&
    normalizeNetworkIdLiteral(networkId, "Saved connection NetworkId") !==
      networkId
  ) {
    throw new Error("Saved connection NetworkId is not canonical.");
  }
  if (
    typeof record.networkPrefix !== "number" ||
    normalizeNetworkPrefixValue(record.networkPrefix) !== record.networkPrefix
  ) {
    throw new Error("Saved connection network prefix is invalid.");
  }
  const assetDefinitionId = requireCanonicalStoredString(
    record.assetDefinitionId,
    "Saved connection asset definition ID",
    true,
  );
  return {
    toriiUrl,
    chainId,
    networkId,
    assetDefinitionId,
    networkPrefix: record.networkPrefix,
  };
};

const parseStoredAuthority = (
  value: unknown,
  networkPrefix: number,
): AuthorityProfile => {
  const record = requireRecord(value, "Saved session authority");
  const accountId = requireCanonicalStoredString(
    record.accountId,
    "Saved authority account ID",
    true,
  );
  if (accountId && !isCanonicalAccountCandidate(accountId, networkPrefix)) {
    throw new Error("Saved authority account ID is not canonical.");
  }
  const hasStoredSecret = requireStoredBoolean(
    record.hasStoredSecret,
    "Saved authority secret flag",
  );
  if (!accountId && hasStoredSecret) {
    throw new Error("An empty saved authority cannot have a stored secret.");
  }
  return {
    accountId,
    signingAlgorithm: requireCanonicalStoredSigningAlgorithm(
      record.signingAlgorithm,
      "Saved authority signing algorithm",
    ),
    hasStoredSecret,
  };
};

const parseStoredAccount = (
  value: unknown,
  networkPrefix: number,
  index: number,
): UserProfile => {
  const label = `Saved session account ${index}`;
  const record = requireRecord(value, label);
  const displayName = requireCanonicalStoredString(
    record.displayName,
    `${label} display name`,
    true,
  );
  const domain = requireCanonicalStoredString(record.domain, `${label} domain`);
  const accountId = requireCanonicalStoredString(
    record.accountId,
    `${label} account ID`,
  );
  const publicKeyHex = requireCanonicalStoredString(
    record.publicKeyHex,
    `${label} public key`,
  );
  if (publicKeyHex.length % 2 !== 0 || !/^[0-9A-F]+$/u.test(publicKeyHex)) {
    throw new Error(`${label} public key is not canonical uppercase hex.`);
  }
  const signingAlgorithm = requireCanonicalStoredSigningAlgorithm(
    record.signingAlgorithm,
    `${label} signing algorithm`,
  );
  const derived = deriveAccountAddressesFromProfile(
    { publicKeyHex, signingAlgorithm },
    networkPrefix,
  );
  if (
    derived === null ||
    derived.accountId !== accountId ||
    derived.publicKeyHex !== publicKeyHex ||
    derived.signingAlgorithm !== signingAlgorithm
  ) {
    throw new Error(`${label} identity does not match its public key.`);
  }
  return {
    displayName,
    domain,
    accountId,
    publicKeyHex,
    signingAlgorithm,
    hasStoredSecret: requireStoredBoolean(
      record.hasStoredSecret,
      `${label} secret flag`,
    ),
    localOnly: requireStoredBoolean(record.localOnly, `${label} local flag`),
  };
};

const parseStoredAccounts = (
  payload: Record<string, unknown>,
  networkPrefix: number,
): Pick<SessionState, "accounts" | "activeAccountId"> => {
  if (!Array.isArray(payload.accounts)) {
    throw new Error("Saved session accounts must be an array.");
  }
  const accounts = payload.accounts.map((account, index) =>
    parseStoredAccount(account, networkPrefix, index),
  );
  if (
    new Set(accounts.map((account) => account.accountId)).size !==
    accounts.length
  ) {
    throw new Error("Saved session account IDs must be unique.");
  }
  const activeAccountId = payload.activeAccountId;
  if (accounts.length === 0) {
    if (activeAccountId !== null) {
      throw new Error("An empty saved session cannot select an account.");
    }
    return { accounts, activeAccountId: null };
  }
  if (
    typeof activeAccountId !== "string" ||
    !accounts.some((account) => account.accountId === activeAccountId)
  ) {
    throw new Error(
      "Saved session activeAccountId must select one exact account.",
    );
  }
  return { accounts, activeAccountId };
};

const resolvePresetConnectionForEndpoint = (
  toriiUrl: unknown,
): ConnectionConfig | null => {
  try {
    const normalizedEndpoint = normalizeEndpointUrl(String(toriiUrl ?? ""));
    const presets = [DEFAULT_CHAIN_PRESET, ...CHAIN_PRESETS];
    return (
      presets.find(
        (preset) =>
          normalizeEndpointUrl(preset.connection.toriiUrl) ===
          normalizedEndpoint,
      )?.connection ?? null
    );
  } catch (_error) {
    return null;
  }
};

const normalizeConnection = (
  partial?: Partial<ConnectionConfig>,
): ConnectionConfig => {
  if (!partial) {
    return { ...DEFAULT_CHAIN_PRESET.connection };
  }
  const rawToriiUrl = trimString(partial.toriiUrl);
  if (!rawToriiUrl) {
    throw new Error("Saved connection is missing its Torii endpoint.");
  }
  let toriiUrl = rawToriiUrl;
  let endpointValid = false;
  try {
    toriiUrl = normalizeEndpointUrl(rawToriiUrl);
    endpointValid = true;
  } catch (_error) {
    // Preserve the configured literal so a malformed profile fails closed
    // instead of silently targeting the default endpoint.
  }
  const endpointPresetConnection = endpointValid
    ? resolvePresetConnectionForEndpoint(toriiUrl)
    : null;
  const networkId = normalizeOptionalNetworkIdLiteral(
    partial?.networkId ?? endpointPresetConnection?.networkId,
    "Saved connection networkId",
  );
  const normalizedChainId = normalizeChainIdValue(partial?.chainId);
  const normalizedNetworkPrefix = normalizeNetworkPrefixValue(
    partial?.networkPrefix,
  );
  const networkPrefix =
    normalizedNetworkPrefix ?? endpointPresetConnection?.networkPrefix;
  const chainId = normalizedChainId ?? endpointPresetConnection?.chainId;
  if (!chainId || networkPrefix === undefined) {
    throw new Error(
      "Saved connection is missing its chain ID or network prefix.",
    );
  }
  const hasExplicitAssetDefinitionId = Object.prototype.hasOwnProperty.call(
    partial,
    "assetDefinitionId",
  );
  const assetDefinitionId = hasExplicitAssetDefinitionId
    ? trimString(partial.assetDefinitionId)
    : trimString(endpointPresetConnection?.assetDefinitionId);
  return {
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    assetDefinitionId,
  };
};

const serializeSessionState = (state: SessionState) =>
  JSON.stringify({
    schema: SESSION_STORAGE_SCHEMA,
    connection: state.connection,
    authority: state.authority,
    accounts: state.accounts,
    activeAccountId: state.activeAccountId,
  });

const normalizeSessionNetworkPrefix = (value: unknown): number | null => {
  return normalizeNetworkPrefixValue(value);
};

const normalizeAccounts = (
  payload: Partial<SessionState>,
  options?: { networkPrefix?: number },
): Pick<SessionState, "accounts" | "activeAccountId"> & {
  accountIdMap: Map<string, string>;
} => {
  const accountIdMap = new Map<string, string>();
  const connectionNetworkPrefix =
    normalizeSessionNetworkPrefix(options?.networkPrefix) ??
    normalizeConnection(payload.connection).networkPrefix;

  const normalizeCollection = (
    entries: Array<Partial<UserProfile> & Record<string, unknown>>,
    activeAccountId: string | null,
  ) => {
    const dedupeIndexByKey = new Map<string, number>();
    const orderedAccounts: UserProfile[] = [];
    entries.forEach((account, index) => {
      const originalAccountId = trimString(account.accountId);
      const normalized = normalizeUser(account, {
        networkPrefix: connectionNetworkPrefix,
      });
      if (originalAccountId && originalAccountId !== normalized.accountId) {
        accountIdMap.set(originalAccountId, normalized.accountId);
      }
      const dedupeKey = normalized.accountId || `__empty-${index}`;
      const existingIndex = dedupeIndexByKey.get(dedupeKey);
      if (existingIndex !== undefined) {
        orderedAccounts[existingIndex] = {
          ...orderedAccounts[existingIndex],
          ...normalized,
        };
        return;
      }
      dedupeIndexByKey.set(dedupeKey, orderedAccounts.length);
      orderedAccounts.push(normalized);
    });

    const rawActiveAccountId = trimString(activeAccountId);
    const mappedActiveAccountId = rawActiveAccountId
      ? (accountIdMap.get(rawActiveAccountId) ?? rawActiveAccountId)
      : "";
    const resolvedActiveAccountId =
      mappedActiveAccountId &&
      orderedAccounts.some(
        (account) => account.accountId === mappedActiveAccountId,
      )
        ? mappedActiveAccountId
        : (orderedAccounts[0]?.accountId ?? null);

    return {
      accounts: orderedAccounts,
      activeAccountId: resolvedActiveAccountId,
    };
  };

  if (Array.isArray(payload.accounts) && payload.accounts.length) {
    return {
      ...normalizeCollection(payload.accounts, payload.activeAccountId ?? null),
      accountIdMap,
    };
  }

  return { accounts: [], activeAccountId: null, accountIdMap };
};

const storedSecretSyncs = new WeakMap<object, Promise<void>>();

export const useSessionStore = defineStore("session", {
  state: defaultState,
  getters: {
    hasAccount: (state) => {
      const active =
        state.accounts.find(
          (account) => account.accountId === state.activeAccountId,
        ) ?? null;
      const secretStateIsTrusted = !state.hydrated || state.secretsHydrated;
      return Boolean(
        secretStateIsTrusted && active?.accountId && active?.hasStoredSecret,
      );
    },
    activeAccount: (state) =>
      state.accounts.find(
        (account) => account.accountId === state.activeAccountId,
      ) ?? null,
  },
  actions: {
    async hydrate() {
      if (this.hydrated) {
        return;
      }
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        try {
          const saved = JSON.parse(raw) as Record<string, unknown>;
          if (saved.schema !== SESSION_STORAGE_SCHEMA) {
            throw new Error("Saved session schema is unsupported.");
          }
          assertCurrentSessionPayload(saved);
          const migration = migrateMinamotoSession(
            saved,
            (publicKeyHex) =>
              deriveAccountAddress({
                publicKeyHex,
                signingAlgorithm: DEFAULT_SIGNING_ALGORITHM,
                networkPrefix: MINAMOTO_NETWORK_PREFIX,
              }).accountId,
          );
          const parsed = migration?.session ?? saved;
          const normalizedConnection = parseStoredConnection(parsed.connection);
          const normalizedAccounts = parseStoredAccounts(
            parsed,
            normalizedConnection.networkPrefix,
          );
          const base = defaultState();
          const authority = parseStoredAuthority(
            parsed.authority,
            normalizedConnection.networkPrefix,
          );
          if (migration) {
            // Queue the vault step first, so stopping here only repeats it.
            localStorage.setItem(
              MINAMOTO_VAULT_MIGRATION_KEY,
              JSON.stringify([
                ...new Set([
                  ...readMinamotoVaultMigration(),
                  ...migration.publicKeysHex,
                ]),
              ]),
            );
            localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(parsed));
          }
          this.$patch({
            ...base,
            connection: normalizedConnection,
            authority: {
              ...base.authority,
              ...authority,
            },
            accounts: normalizedAccounts.accounts,
            activeAccountId: normalizedAccounts.activeAccountId,
            hydrated: true,
            customChains: [],
          });
          return;
        } catch (error) {
          console.warn("Failed to parse saved session", error);
          localStorage.removeItem(SESSION_STORAGE_KEY);
        }
      }
      this.hydrated = true;
    },
    persistState(snapshot?: SessionState) {
      const payload = serializeSessionState(snapshot ?? this.$state);
      localStorage.setItem(SESSION_STORAGE_KEY, payload);
    },
    reset() {
      const fresh = defaultState();
      this.$patch(fresh);
      this.persistState();
    },
    updateConnection(partial: Partial<ConnectionConfig>) {
      const definedPartial = Object.fromEntries(
        Object.entries(partial).filter(([, value]) => value !== undefined),
      ) as Partial<ConnectionConfig>;
      const presetConnection =
        definedPartial.toriiUrl !== undefined
          ? resolvePresetConnectionForEndpoint(definedPartial.toriiUrl)
          : null;
      const presetConnectionOverlay = presetConnection
        ? { ...presetConnection }
        : null;
      if (
        presetConnectionOverlay &&
        !trimString(presetConnectionOverlay.assetDefinitionId) &&
        !Object.prototype.hasOwnProperty.call(
          definedPartial,
          "assetDefinitionId",
        )
      ) {
        delete (presetConnectionOverlay as Partial<ConnectionConfig>)
          .assetDefinitionId;
      }
      const nextConnection = normalizeConnection({
        ...this.connection,
        ...(presetConnectionOverlay ?? {}),
        ...definedPartial,
      });

      if (nextConnection.networkPrefix === this.connection.networkPrefix) {
        this.connection = nextConnection;
        return;
      }

      const normalizedAccounts = normalizeAccounts(
        {
          accounts: this.accounts,
          activeAccountId: this.activeAccountId,
        },
        { networkPrefix: nextConnection.networkPrefix },
      );
      const rawAuthorityAccountId = trimString(this.authority.accountId);
      const migratedAuthorityAccountId = rawAuthorityAccountId
        ? (normalizedAccounts.accountIdMap.get(rawAuthorityAccountId) ??
          rawAuthorityAccountId)
        : "";

      this.$patch({
        connection: nextConnection,
        authority: {
          ...this.authority,
          accountId: migratedAuthorityAccountId,
        },
        accounts: normalizedAccounts.accounts,
        activeAccountId: normalizedAccounts.activeAccountId,
      });
    },
    syncChainNetworkPrefix(networkPrefix: number) {
      const normalizedPrefix = normalizeSessionNetworkPrefix(networkPrefix);
      if (
        normalizedPrefix === null ||
        normalizedPrefix === this.connection.networkPrefix
      ) {
        return false;
      }

      const normalizedAccounts = normalizeAccounts(
        {
          accounts: this.accounts,
          activeAccountId: this.activeAccountId,
        },
        { networkPrefix: normalizedPrefix },
      );
      const rawAuthorityAccountId = trimString(this.authority.accountId);
      const migratedAuthorityAccountId = rawAuthorityAccountId
        ? (normalizedAccounts.accountIdMap.get(rawAuthorityAccountId) ??
          rawAuthorityAccountId)
        : "";

      this.$patch({
        connection: {
          ...this.connection,
          networkPrefix: normalizedPrefix,
        },
        authority: {
          ...this.authority,
          accountId: migratedAuthorityAccountId,
        },
        accounts: normalizedAccounts.accounts,
        activeAccountId: normalizedAccounts.activeAccountId,
      });
      return true;
    },
    updateAuthority(partial: Partial<AuthorityProfile>) {
      this.authority = normalizeAuthority({ ...this.authority, ...partial });
    },
    addAccount(account: Partial<UserProfile> & Record<string, unknown>) {
      const normalized = normalizeUser(account, {
        networkPrefix: this.connection.networkPrefix,
      });
      const existingIndex = this.accounts.findIndex(
        (item) => item.accountId === normalized.accountId,
      );
      if (existingIndex >= 0) {
        this.accounts.splice(existingIndex, 1, {
          ...this.accounts[existingIndex],
          ...normalized,
        });
      } else {
        this.accounts.push(normalized);
      }
      this.activeAccountId = normalized.accountId;
    },
    async syncStoredSecrets() {
      const activeSync = storedSecretSyncs.get(this);
      if (activeSync) {
        await activeSync;
        return;
      }
      const sync = (async () => {
        this.secretsSyncing = true;
        const accounts = [...this.accounts];
        const accountIds = [
          ...new Set(
            [
              ...accounts.map((account) => account.accountId),
              this.authority.accountId,
            ].filter(Boolean),
          ),
        ];
        if (accountIds.length === 0) {
          this.$patch({ secretsHydrated: true, secretsSyncing: false });
          return;
        }

        const bridge = typeof window === "undefined" ? undefined : window.iroha;
        let vaultAvailable = false;
        if (bridge) {
          try {
            vaultAvailable = await bridge.isSecureVaultAvailable();
          } catch (_error) {
            vaultAvailable = false;
          }
        }

        const publicKeysHex = readMinamotoVaultMigration();
        if (bridge && vaultAvailable && publicKeysHex.length) {
          try {
            await bridge.migrateMinamotoAccountSecrets({ publicKeysHex });
            localStorage.removeItem(MINAMOTO_VAULT_MIGRATION_KEY);
          } catch (error) {
            // The previous entries are untouched; the next start tries again.
            console.warn("Failed to migrate Minamoto account secrets", error);
          }
        }

        const flags =
          bridge && vaultAvailable
            ? await bridge
                .listAccountSecretFlags({ accountIds })
                .catch(() => ({}) as Record<string, boolean>)
            : {};

        this.$patch({
          authority: {
            ...this.authority,
            hasStoredSecret: this.authority.accountId
              ? Boolean(flags[this.authority.accountId])
              : false,
          },
          accounts: accounts.map((account) => ({
            ...account,
            hasStoredSecret: vaultAvailable
              ? Boolean(flags[account.accountId])
              : false,
          })),
          secretsHydrated: true,
          secretsSyncing: false,
        });
        this.persistState();
      })();
      storedSecretSyncs.set(this, sync);
      try {
        await sync;
      } finally {
        storedSecretSyncs.delete(this);
        this.secretsSyncing = false;
      }
    },
    setActiveAccount(accountId: string) {
      const exists = this.accounts.some(
        (account) => account.accountId === accountId,
      );
      if (exists) {
        this.activeAccountId = accountId;
      }
    },
    updateActiveAccount(
      partial: Partial<UserProfile> & Record<string, unknown>,
    ) {
      if (!this.activeAccountId && partial.accountId) {
        this.addAccount(
          normalizeUser(partial, {
            networkPrefix: this.connection.networkPrefix,
          }),
        );
        return;
      }
      const index = this.accounts.findIndex(
        (account) => account.accountId === this.activeAccountId,
      );
      if (index === -1) {
        return;
      }
      const normalized = normalizeUser(
        { ...this.accounts[index], ...partial },
        {
          networkPrefix: this.connection.networkPrefix,
        },
      );
      this.accounts.splice(index, 1, normalized);
      this.activeAccountId = normalized.accountId;
    },
    addCustomChain(chain: Partial<SavedChain> & Partial<ConnectionConfig>) {
      // Saved chain profile management is disabled; Settings owns the active endpoint.
      this.updateConnection({
        assetDefinitionId:
          chain.assetDefinitionId ?? this.connection.assetDefinitionId,
      });
    },
    removeCustomChain(id: string) {
      this.customChains = this.customChains.filter((chain) => chain.id !== id);
    },
    useChainProfile(connection: Partial<ConnectionConfig>) {
      this.updateConnection(connection);
    },
  },
});
