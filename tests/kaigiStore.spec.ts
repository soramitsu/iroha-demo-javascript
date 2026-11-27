import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import {
  KAIGI_STORAGE_KEY,
  KAIGI_STORAGE_SCHEMA,
  useKaigiStore,
} from "@/stores/kaigi";
import { buildEndpointIdentityScope } from "@/utils/endpointScope";
import { TAIRA_NETWORK_ID } from "./helpers/inspectedTaira";
import { NetworkId } from "@iroha/iroha-js";

const vault = vi.hoisted(() => ({
  available: true,
  secrets: new Map<
    string,
    {
      inviteSecretBase64Url: string;
      hostKaigiKeys: {
        publicKeyBase64Url: string;
        privateKeyBase64Url: string;
      };
    }
  >(),
  store: vi.fn(),
  get: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/services/iroha", () => ({
  isSecureVaultAvailable: vi.fn(async () => vault.available),
  storeKaigiHostSessionSecret: vault.store,
  getKaigiHostSessionSecret: vault.get,
  deleteKaigiHostSessionSecret: vault.remove,
}));

const KAIGI_INVITE_SECRET = "MDEyMzQ1Njc4OWFiY2RlZmdoaWprbG1u";
const HOST_PUBLIC_KEY = Buffer.alloc(32, 1).toString("base64url");
const HOST_PRIVATE_KEY = Buffer.alloc(32, 2).toString("base64url");

const endpointIdentity = {
  toriiUrl: "https://taira.sora.org",
  observedNetworkId: TAIRA_NETWORK_ID,
  observedNetworkPrefix: 369,
};

const hostSession = (overrides: Record<string, unknown> = {}) => ({
  endpointScope: buildEndpointIdentityScope(endpointIdentity),
  accountId: "alice@wonderland",
  callId: "wonderland.universal:kaigi-room",
  meetingCode: "room",
  inviteSecretBase64Url: KAIGI_INVITE_SECRET,
  hostKaigiKeys: {
    publicKeyBase64Url: HOST_PUBLIC_KEY,
    privateKeyBase64Url: HOST_PRIVATE_KEY,
  },
  createdAtMs: 1_700_000_000_000,
  scheduledStartMs: 1_700_000_060_000,
  expiresAtMs: 1_700_086_460_000,
  title: "Demo Call",
  live: true,
  ...overrides,
});

describe("kaigi store", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
    vault.available = true;
    vault.secrets.clear();
    vault.store.mockReset();
    vault.get.mockReset();
    vault.remove.mockReset();
    vault.store.mockImplementation(
      async (input: {
        secretId: string;
        material: typeof vault.secrets extends Map<string, infer T> ? T : never;
      }) => {
        vault.secrets.set(input.secretId, structuredClone(input.material));
      },
    );
    vault.get.mockImplementation(async ({ secretId }: { secretId: string }) =>
      structuredClone(vault.secrets.get(secretId) ?? null),
    );
    vault.remove.mockImplementation(
      async ({ secretId }: { secretId: string }) => {
        vault.secrets.delete(secretId);
      },
    );
  });

  it("stores secrets in the OS vault and persists exact non-secret metadata", async () => {
    const store = useKaigiStore();
    await store.hydrate();
    await store.saveHostSession(hostSession());

    const raw = localStorage.getItem(KAIGI_STORAGE_KEY) ?? "";
    const persisted = JSON.parse(raw);
    expect(persisted).toMatchObject({
      schema: KAIGI_STORAGE_SCHEMA,
      hostSessions: [
        {
          callId: "wonderland.universal:kaigi-room",
          hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
          secretId: expect.stringMatching(/^[0-9a-f]{32}$/),
        },
      ],
    });
    expect(raw).not.toContain(KAIGI_INVITE_SECRET);
    expect(raw).not.toContain(HOST_PRIVATE_KEY);
    expect(raw).not.toContain("inviteSecretBase64Url");
    expect(raw).not.toContain("privateKeyBase64Url");
    expect(vault.store).toHaveBeenCalledOnce();

    setActivePinia(createPinia());
    const restored = useKaigiStore();
    await restored.hydrate();

    expect(
      restored.findLatestActiveHostSession(
        endpointIdentity,
        "alice@wonderland",
        1_700_000_000_001,
      ),
    ).toMatchObject({
      meetingCode: "room",
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
      hostKaigiKeys: {
        publicKeyBase64Url: HOST_PUBLIC_KEY,
        privateKeyBase64Url: HOST_PRIVATE_KEY,
      },
      live: true,
    });
    expect(restored.hostSessions[0]).not.toHaveProperty(
      "inviteSecretBase64Url",
    );
    expect(restored.hostSessions[0]).not.toHaveProperty("hostKaigiKeys");
  });

  it("keeps secrets memory-only when OS-backed storage is unavailable", async () => {
    vault.available = false;
    const store = useKaigiStore();
    await store.saveHostSession(hostSession());

    expect(
      store.findLatestActiveHostSession(
        endpointIdentity,
        "alice@wonderland",
        1_700_000_000_001,
      )?.inviteSecretBase64Url,
    ).toBe(KAIGI_INVITE_SECRET);
    expect(vault.store).not.toHaveBeenCalled();

    setActivePinia(createPinia());
    const restored = useKaigiStore();
    await restored.hydrate();
    expect(restored.hostSessions).toHaveLength(1);
    expect(
      restored.findLatestActiveHostSession(
        endpointIdentity,
        "alice@wonderland",
        1_700_000_000_001,
      ),
    ).toBeNull();
  });

  it("prunes expired metadata and deletes its vault secret", async () => {
    const store = useKaigiStore();
    await store.saveHostSession(
      hostSession({
        callId: "wonderland.universal:kaigi-old",
        meetingCode: "old",
        createdAtMs: 10,
        scheduledStartMs: 20,
        expiresAtMs: 30,
        title: undefined,
      }),
    );

    await store.pruneExpired(31);

    expect(store.hostSessions).toEqual([]);
    expect(vault.remove).toHaveBeenCalledOnce();
  });

  it("isolates endpoint identities", async () => {
    const store = useKaigiStore();
    await store.saveHostSession(hostSession());

    expect(
      store.findLatestActiveHostSession(
        {
          ...endpointIdentity,
          observedNetworkId: NetworkId.fromBytes(new Uint8Array(32).fill(9))
            .literal,
        },
        "alice@wonderland",
        1_700_000_000_001,
      ),
    ).toBeNull();
  });

  it("deletes obsolete host-session buckets without migrating secrets", async () => {
    for (const obsoleteKey of [
      "iroha-demo:kaigi",
      "iroha-demo:kaigi:v2",
      "iroha-demo:kaigi:host-sessions:v1",
      "iroha-demo:kaigi:host-sessions:v2",
    ]) {
      localStorage.setItem(
        obsoleteKey,
        JSON.stringify({
          hostSessions: [
            {
              callId: "wonderland.universal:legacy",
              inviteSecretBase64Url: "legacy-secret",
            },
          ],
        }),
      );
    }

    const store = useKaigiStore();
    await store.hydrate();

    expect(store.hostSessions).toEqual([]);
    for (const obsoleteKey of [
      "iroha-demo:kaigi",
      "iroha-demo:kaigi:v2",
      "iroha-demo:kaigi:host-sessions:v1",
      "iroha-demo:kaigi:host-sessions:v2",
    ]) {
      expect(localStorage.getItem(obsoleteKey)).toBeNull();
    }
    expect(vault.store).not.toHaveBeenCalled();
  });

  it("rejects current metadata carrying legacy plaintext secret fields", async () => {
    localStorage.setItem(
      KAIGI_STORAGE_KEY,
      JSON.stringify({
        schema: KAIGI_STORAGE_SCHEMA,
        hostSessions: [
          {
            endpointScope: buildEndpointIdentityScope(endpointIdentity),
            accountId: "alice@wonderland",
            callId: "wonderland.universal:kaigi-room",
            meetingCode: "room",
            secretId: "ab".repeat(16),
            hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
            inviteSecretBase64Url: KAIGI_INVITE_SECRET,
            createdAtMs: 1_700_000_000_000,
            scheduledStartMs: 1_700_000_060_000,
            expiresAtMs: 1_700_086_460_000,
            title: null,
            live: true,
          },
        ],
      }),
    );

    const store = useKaigiStore();
    await store.hydrate();

    expect(store.hostSessions).toEqual([]);
    expect(localStorage.getItem(KAIGI_STORAGE_KEY)).toBeNull();
  });
});
