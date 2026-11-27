import { defineStore } from "pinia";
import {
  deleteKaigiHostSessionSecret,
  getKaigiHostSessionSecret,
  isSecureVaultAvailable,
  storeKaigiHostSessionSecret,
} from "@/services/iroha";
import type {
  KaigiHostSessionSecretMaterial,
  KaigiSignalKeyPair,
} from "@/types/iroha";
import {
  buildEndpointIdentityScope,
  type EndpointIdentityScope,
  type EndpointIdentityScopeInput,
} from "@/utils/endpointScope";
import {
  requireKaigiCallId,
  requireKaigiInviteSecretBase64Url,
} from "@/utils/kaigiInvite";

export const KAIGI_STORAGE_KEY = "iroha-demo:kaigi:host-sessions:v3";
export const KAIGI_STORAGE_SCHEMA =
  "iroha-demo-kaigi-host-sessions/v1" as const;
const OBSOLETE_KAIGI_STORAGE_KEYS = [
  "iroha-demo:kaigi",
  "iroha-demo:kaigi:v2",
  "iroha-demo:kaigi:host-sessions:v1",
  "iroha-demo:kaigi:host-sessions:v2",
] as const;

export type KaigiHostSessionRecord = {
  endpointScope: EndpointIdentityScope;
  accountId: string;
  callId: string;
  meetingCode: string;
  inviteSecretBase64Url: string;
  hostKaigiKeys: KaigiSignalKeyPair;
  createdAtMs: number;
  scheduledStartMs: number;
  expiresAtMs: number;
  title?: string;
  live: boolean;
};

export type KaigiHostSessionMetadata = Omit<
  KaigiHostSessionRecord,
  "inviteSecretBase64Url" | "hostKaigiKeys"
> & {
  secretId: string;
  hostKaigiPublicKeyBase64Url: string;
};

type KaigiStoreState = {
  hydrated: boolean;
  hostSessions: KaigiHostSessionMetadata[];
};

type PersistedKaigiHostSession = Omit<KaigiHostSessionMetadata, "title"> & {
  title: string | null;
};

type PersistedKaigiState = {
  schema: typeof KAIGI_STORAGE_SCHEMA;
  hostSessions: PersistedKaigiHostSession[];
};

const inMemorySecrets = new Map<string, KaigiHostSessionSecretMaterial>();

const defaultState = (): KaigiStoreState => ({
  hydrated: false,
  hostSessions: [],
});

const requireExactRecord = (
  value: unknown,
  expectedKeys: readonly string[],
  label: string,
): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  const record = value as Record<string, unknown>;
  const actualKeys = Object.keys(record).sort();
  const canonicalKeys = [...expectedKeys].sort();
  if (
    actualKeys.length !== canonicalKeys.length ||
    actualKeys.some((key, index) => key !== canonicalKeys[index])
  ) {
    throw new Error(`${label} has unsupported fields.`);
  }
  return record;
};

const requireExactString = (value: unknown, label: string): string => {
  if (typeof value !== "string" || !value || value.trim() !== value) {
    throw new Error(`${label} must be an exact non-empty string.`);
  }
  return value;
};

const requirePositiveInteger = (value: unknown, label: string): number => {
  if (!Number.isSafeInteger(value) || (value as number) <= 0) {
    throw new Error(`${label} must be a positive safe integer.`);
  }
  return value as number;
};

const requireSecretId = (value: unknown): string => {
  if (typeof value !== "string" || !/^[0-9a-f]{32}$/.test(value)) {
    throw new Error("secretId must be an exact 128-bit lowercase hex value.");
  }
  return value;
};

const requireX25519KeyBase64Url = (value: unknown, label: string): string => {
  const key = requireExactString(value, label);
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) {
    throw new Error(`${label} must be an unpadded base64url X25519 key.`);
  }
  const standard = key.replace(/-/g, "+").replace(/_/g, "/") + "=";
  let bytes: string;
  try {
    bytes = atob(standard);
  } catch {
    throw new Error(`${label} must be an unpadded base64url X25519 key.`);
  }
  const canonical = btoa(bytes)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  if (bytes.length !== 32 || canonical !== key) {
    throw new Error(`${label} must be an unpadded base64url X25519 key.`);
  }
  return key;
};

const normalizeEndpointScope = (value: unknown): EndpointIdentityScope => {
  const record = requireExactRecord(
    value,
    ["origin", "networkId", "networkPrefix", "storageSegment"],
    "endpointScope",
  );
  const scope = buildEndpointIdentityScope({
    toriiUrl: requireExactString(record.origin, "endpointScope.origin"),
    observedNetworkId: requireExactString(
      record.networkId,
      "endpointScope.networkId",
    ),
    observedNetworkPrefix: record.networkPrefix as number,
  });
  if (
    record.networkPrefix !== scope.networkPrefix ||
    record.storageSegment !== scope.storageSegment
  ) {
    throw new Error("endpointScope is not canonical.");
  }
  return scope;
};

const normalizeTitle = (value: unknown): string | undefined => {
  if (value === null || value === undefined) {
    return undefined;
  }
  return requireExactString(value, "title");
};

const normalizePersistedHostSession = (
  value: unknown,
): KaigiHostSessionMetadata => {
  const record = requireExactRecord(
    value,
    [
      "endpointScope",
      "accountId",
      "callId",
      "meetingCode",
      "secretId",
      "hostKaigiPublicKeyBase64Url",
      "createdAtMs",
      "scheduledStartMs",
      "expiresAtMs",
      "title",
      "live",
    ],
    "Kaigi host-session metadata",
  );
  if (typeof record.live !== "boolean") {
    throw new Error("live must be a boolean.");
  }
  const title = normalizeTitle(record.title);
  return {
    endpointScope: normalizeEndpointScope(record.endpointScope),
    accountId: requireExactString(record.accountId, "accountId"),
    callId: requireKaigiCallId(record.callId),
    meetingCode: requireExactString(record.meetingCode, "meetingCode"),
    secretId: requireSecretId(record.secretId),
    hostKaigiPublicKeyBase64Url: requireX25519KeyBase64Url(
      record.hostKaigiPublicKeyBase64Url,
      "hostKaigiPublicKeyBase64Url",
    ),
    createdAtMs: requirePositiveInteger(record.createdAtMs, "createdAtMs"),
    scheduledStartMs: requirePositiveInteger(
      record.scheduledStartMs,
      "scheduledStartMs",
    ),
    expiresAtMs: requirePositiveInteger(record.expiresAtMs, "expiresAtMs"),
    ...(title ? { title } : {}),
    live: record.live,
  };
};

const normalizeHostSessionSecret = (
  value: KaigiHostSessionSecretMaterial,
): KaigiHostSessionSecretMaterial => ({
  inviteSecretBase64Url: requireKaigiInviteSecretBase64Url(
    value.inviteSecretBase64Url,
  ),
  hostKaigiKeys: {
    publicKeyBase64Url: requireX25519KeyBase64Url(
      value.hostKaigiKeys?.publicKeyBase64Url,
      "hostKaigiKeys.publicKeyBase64Url",
    ),
    privateKeyBase64Url: requireX25519KeyBase64Url(
      value.hostKaigiKeys?.privateKeyBase64Url,
      "hostKaigiKeys.privateKeyBase64Url",
    ),
  },
});

const normalizeHostSessionInput = (
  value: KaigiHostSessionRecord,
  secretId: string,
): {
  metadata: KaigiHostSessionMetadata;
  secret: KaigiHostSessionSecretMaterial;
} => {
  const secret = normalizeHostSessionSecret({
    inviteSecretBase64Url: value.inviteSecretBase64Url,
    hostKaigiKeys: value.hostKaigiKeys,
  });
  const title = normalizeTitle(value.title);
  if (typeof value.live !== "boolean") {
    throw new Error("live must be a boolean.");
  }
  return {
    metadata: {
      endpointScope: normalizeEndpointScope(value.endpointScope),
      accountId: requireExactString(value.accountId, "accountId"),
      callId: requireKaigiCallId(value.callId),
      meetingCode: requireExactString(value.meetingCode, "meetingCode"),
      secretId: requireSecretId(secretId),
      hostKaigiPublicKeyBase64Url: secret.hostKaigiKeys.publicKeyBase64Url,
      createdAtMs: requirePositiveInteger(value.createdAtMs, "createdAtMs"),
      scheduledStartMs: requirePositiveInteger(
        value.scheduledStartMs,
        "scheduledStartMs",
      ),
      expiresAtMs: requirePositiveInteger(value.expiresAtMs, "expiresAtMs"),
      ...(title ? { title } : {}),
      live: value.live,
    },
    secret,
  };
};

const createSecretId = (): string => {
  const bytes = new Uint8Array(16);
  const crypto = globalThis.crypto;
  if (!crypto?.getRandomValues) {
    throw new Error("Cryptographically secure randomness is unavailable.");
  }
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
};

const serializeHostSession = (
  metadata: KaigiHostSessionMetadata,
): PersistedKaigiHostSession => ({
  endpointScope: metadata.endpointScope,
  accountId: metadata.accountId,
  callId: metadata.callId,
  meetingCode: metadata.meetingCode,
  secretId: metadata.secretId,
  hostKaigiPublicKeyBase64Url: metadata.hostKaigiPublicKeyBase64Url,
  createdAtMs: metadata.createdAtMs,
  scheduledStartMs: metadata.scheduledStartMs,
  expiresAtMs: metadata.expiresAtMs,
  title: metadata.title ?? null,
  live: metadata.live,
});

const canUseSecureVault = async (): Promise<boolean> => {
  try {
    return await isSecureVaultAvailable();
  } catch {
    return false;
  }
};

const sameHostSession = (
  left: KaigiHostSessionMetadata,
  right: Pick<
    KaigiHostSessionMetadata,
    "endpointScope" | "accountId" | "callId"
  >,
): boolean =>
  left.endpointScope.storageSegment === right.endpointScope.storageSegment &&
  left.accountId === right.accountId &&
  left.callId === right.callId;

export const useKaigiStore = defineStore("kaigi", {
  state: (): KaigiStoreState => defaultState(),
  actions: {
    async hydrate() {
      if (this.hydrated) {
        return;
      }
      for (const obsoleteKey of OBSOLETE_KAIGI_STORAGE_KEYS) {
        localStorage.removeItem(obsoleteKey);
      }

      let hostSessions: KaigiHostSessionMetadata[] = [];
      const raw = localStorage.getItem(KAIGI_STORAGE_KEY);
      if (raw) {
        try {
          const parsed = requireExactRecord(
            JSON.parse(raw),
            ["schema", "hostSessions"],
            "Kaigi persisted state",
          );
          if (
            parsed.schema !== KAIGI_STORAGE_SCHEMA ||
            !Array.isArray(parsed.hostSessions)
          ) {
            throw new Error("Kaigi persisted state schema is unsupported.");
          }
          hostSessions = parsed.hostSessions.map(normalizePersistedHostSession);
        } catch {
          localStorage.removeItem(KAIGI_STORAGE_KEY);
        }
      }

      inMemorySecrets.clear();
      if (hostSessions.length && (await canUseSecureVault())) {
        await Promise.all(
          hostSessions.map(async (metadata) => {
            try {
              const secret = await getKaigiHostSessionSecret({
                secretId: metadata.secretId,
              });
              if (!secret) {
                return;
              }
              const normalized = normalizeHostSessionSecret(secret);
              if (
                normalized.hostKaigiKeys.publicKeyBase64Url ===
                metadata.hostKaigiPublicKeyBase64Url
              ) {
                inMemorySecrets.set(metadata.secretId, normalized);
              }
            } catch {
              // Keep non-secret resume metadata, but never use invalid vault data.
            }
          }),
        );
      }

      this.$patch({
        hydrated: true,
        hostSessions,
      });
    },
    persist() {
      const payload: PersistedKaigiState = {
        schema: KAIGI_STORAGE_SCHEMA,
        hostSessions: this.hostSessions.map(serializeHostSession),
      };
      localStorage.setItem(KAIGI_STORAGE_KEY, JSON.stringify(payload));
    },
    async saveHostSession(session: KaigiHostSessionRecord) {
      await this.hydrate();
      const endpointScope = normalizeEndpointScope(session.endpointScope);
      const existing = this.hostSessions.find((entry) =>
        sameHostSession(entry, {
          endpointScope,
          accountId: session.accountId,
          callId: session.callId,
        }),
      );
      const { metadata, secret } = normalizeHostSessionInput(
        session,
        existing?.secretId ?? createSecretId(),
      );

      if (await canUseSecureVault()) {
        await storeKaigiHostSessionSecret({
          secretId: metadata.secretId,
          material: secret,
        });
      }
      inMemorySecrets.set(metadata.secretId, secret);
      this.hostSessions = [
        metadata,
        ...this.hostSessions.filter(
          (entry) => !sameHostSession(entry, metadata),
        ),
      ];
      this.persist();
    },
    async removeHostSession(
      endpointIdentity: EndpointIdentityScopeInput,
      accountId: string,
      callId: string,
    ) {
      await this.hydrate();
      const scope = buildEndpointIdentityScope(endpointIdentity);
      const removed = this.hostSessions.filter(
        (entry) =>
          entry.endpointScope.storageSegment === scope.storageSegment &&
          entry.accountId === accountId &&
          entry.callId === callId,
      );
      this.hostSessions = this.hostSessions.filter(
        (entry) => !removed.includes(entry),
      );
      removed.forEach((entry) => inMemorySecrets.delete(entry.secretId));
      this.persist();
      if (removed.length && (await canUseSecureVault())) {
        await Promise.all(
          removed.map((entry) =>
            deleteKaigiHostSessionSecret({ secretId: entry.secretId }),
          ),
        );
      }
    },
    async pruneExpired(nowMs = Date.now()) {
      await this.hydrate();
      const expired = this.hostSessions.filter(
        (entry) => entry.expiresAtMs <= nowMs,
      );
      this.hostSessions = this.hostSessions.filter(
        (entry) => entry.expiresAtMs > nowMs,
      );
      expired.forEach((entry) => inMemorySecrets.delete(entry.secretId));
      this.persist();
      if (expired.length && (await canUseSecureVault())) {
        await Promise.all(
          expired.map((entry) =>
            deleteKaigiHostSessionSecret({ secretId: entry.secretId }),
          ),
        );
      }
    },
  },
  getters: {
    findLatestActiveHostSession:
      (state) =>
      (
        endpointIdentity: EndpointIdentityScopeInput,
        accountId: string,
        nowMs = Date.now(),
      ): KaigiHostSessionRecord | null => {
        const scope = buildEndpointIdentityScope(endpointIdentity);
        const metadata = state.hostSessions.find(
          (entry) =>
            entry.endpointScope.storageSegment === scope.storageSegment &&
            entry.accountId === accountId &&
            entry.expiresAtMs > nowMs,
        );
        if (!metadata) {
          return null;
        }
        const secret = inMemorySecrets.get(metadata.secretId);
        if (
          !secret ||
          secret.hostKaigiKeys.publicKeyBase64Url !==
            metadata.hostKaigiPublicKeyBase64Url
        ) {
          return null;
        }
        return {
          endpointScope: metadata.endpointScope,
          accountId: metadata.accountId,
          callId: metadata.callId,
          meetingCode: metadata.meetingCode,
          inviteSecretBase64Url: secret.inviteSecretBase64Url,
          hostKaigiKeys: secret.hostKaigiKeys,
          createdAtMs: metadata.createdAtMs,
          scheduledStartMs: metadata.scheduledStartMs,
          expiresAtMs: metadata.expiresAtMs,
          ...(metadata.title ? { title: metadata.title } : {}),
          live: metadata.live,
        };
      },
  },
});
