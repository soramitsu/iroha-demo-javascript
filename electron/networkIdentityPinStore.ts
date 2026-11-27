import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import {
  TAIRA_TORII_URL,
  TAIRA_NETWORK_PREFIX,
} from "../src/utils/firstReleaseNetworkIdentity";
import { normalizeNetworkIdLiteral } from "../src/utils/networkId";
import { parseStrictJson } from "./secureBoundedJson";

const NETWORK_IDENTITY_PIN_SCHEMA = "iroha.wallet.network-identity-pin.v1";
type ObservedNetworkIdentity = { networkId: string; networkPrefix: number };
export type NetworkIdentityPin = {
  schema: typeof NETWORK_IDENTITY_PIN_SCHEMA;
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  confirmedAtMs: number;
  /** Official TAIRA resets follow the current verified identity automatically. */
  confirmation: "first-use" | "user-confirmed" | "testnet-current";
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const normalizeNetworkPrefixValue = (
  value: unknown,
  label = "network prefix",
): number => {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    Object.is(value, -0) ||
    value < 0 ||
    value > 16383
  ) {
    throw new Error(`${label} must be an integer between 0 and 16383.`);
  }
  return value;
};

export const isNetworkIdentityPin = (
  value: unknown,
): value is NetworkIdentityPin => {
  const record = asRecord(value);
  if (!record) return false;
  const keys = Object.keys(record).sort();
  const expected = [
    "confirmation",
    "confirmedAtMs",
    "networkId",
    "networkPrefix",
    "schema",
    "toriiUrl",
  ];
  if (
    keys.length !== expected.length ||
    keys.some((key, index) => key !== expected[index])
  ) {
    return false;
  }
  try {
    return (
      record.schema === NETWORK_IDENTITY_PIN_SCHEMA &&
      typeof record.toriiUrl === "string" &&
      normalizeEndpointUrl(record.toriiUrl) === record.toriiUrl &&
      normalizeNetworkIdLiteral(record.networkId) === record.networkId &&
      normalizeNetworkPrefixValue(record.networkPrefix) ===
        record.networkPrefix &&
      typeof record.confirmedAtMs === "number" &&
      Number.isSafeInteger(record.confirmedAtMs) &&
      record.confirmedAtMs >= 0 &&
      (record.confirmation === "first-use" ||
        record.confirmation === "user-confirmed" ||
        record.confirmation === "testnet-current")
    );
  } catch {
    return false;
  }
};

export const pinMatchesIdentity = (
  pin: Pick<NetworkIdentityPin, "networkId" | "networkPrefix">,
  identity: Pick<ObservedNetworkIdentity, "networkId" | "networkPrefix">,
): boolean =>
  pin.networkId === identity.networkId &&
  pin.networkPrefix === identity.networkPrefix;

const STORE_SCHEMA = "iroha.wallet.network-identity-pins.v1";
const MAX_PINNED_ENDPOINTS = 64;
const MAX_STORE_BYTES = 64 * 1024;

type StoreFile = {
  schema: typeof STORE_SCHEMA;
  pins: NetworkIdentityPin[];
};

/**
 * Per-endpoint network identity trust. Official TAIRA follows verified resets;
 * other endpoints keep trust-on-first-use pins until explicit confirmation.
 *
 * The file only records public network identities, so it is a plain JSON file
 * under Electron `userData`. Any malformed content fails closed: the store
 * refuses to load and every endpoint stays unpinned (read-only) until the file
 * is removed or repaired, rather than silently re-pinning.
 */
export class NetworkIdentityPinStore {
  readonly #filePath: string;
  readonly #now: () => number;

  constructor(userDataPath: string, options: { now?: () => number } = {}) {
    this.#filePath = join(userDataPath, "network-identity-pins.json");
    this.#now = options.now ?? Date.now;
  }

  get filePath(): string {
    return this.#filePath;
  }

  read(toriiUrlInput: string): NetworkIdentityPin | null {
    const toriiUrl = normalizeEndpointUrl(toriiUrlInput);
    return this.#load().pins.find((pin) => pin.toriiUrl === toriiUrl) ?? null;
  }

  /** Accept a verified identity, refreshing only the official TAIRA testnet. */
  pinFirstUse(
    toriiUrlInput: string,
    identity: Pick<ObservedNetworkIdentity, "networkId" | "networkPrefix">,
  ): NetworkIdentityPin {
    const toriiUrl = normalizeEndpointUrl(toriiUrlInput);
    const store = this.#load();
    const existing = store.pins.find((pin) => pin.toriiUrl === toriiUrl);
    if (existing) {
      if (
        pinMatchesIdentity(existing, identity) ||
        toriiUrl !== TAIRA_TORII_URL ||
        identity.networkPrefix !== TAIRA_NETWORK_PREFIX ||
        existing.networkPrefix !== identity.networkPrefix
      ) {
        return existing;
      }
      const pin = this.#buildPin(toriiUrl, identity, "testnet-current");
      this.#save({
        ...store,
        pins: store.pins.map((entry) =>
          entry.toriiUrl === toriiUrl ? pin : entry,
        ),
      });
      return pin;
    }
    if (store.pins.length >= MAX_PINNED_ENDPOINTS) {
      throw new Error(
        "Too many endpoints have pinned network identities; remove unused endpoints first.",
      );
    }
    const pin = this.#buildPin(toriiUrl, identity, "first-use");
    this.#save({ ...store, pins: [...store.pins, pin] });
    return pin;
  }

  /** Replace an endpoint pin after explicit user confirmation. */
  replaceConfirmed(
    toriiUrlInput: string,
    identity: Pick<ObservedNetworkIdentity, "networkId" | "networkPrefix">,
  ): NetworkIdentityPin {
    const toriiUrl = normalizeEndpointUrl(toriiUrlInput);
    const store = this.#load();
    const existing = store.pins.find((pin) => pin.toriiUrl === toriiUrl);
    if (!existing)
      throw new Error("The endpoint has no existing pin to replace.");
    if (pinMatchesIdentity(existing, identity)) {
      return existing;
    }
    const pin = this.#buildPin(toriiUrl, identity, "user-confirmed");
    this.#save({
      ...store,
      pins: [...store.pins.filter((entry) => entry.toriiUrl !== toriiUrl), pin],
    });
    return pin;
  }

  #buildPin(
    toriiUrl: string,
    identity: Pick<ObservedNetworkIdentity, "networkId" | "networkPrefix">,
    confirmation: NetworkIdentityPin["confirmation"],
  ): NetworkIdentityPin {
    const pin: NetworkIdentityPin = {
      schema: NETWORK_IDENTITY_PIN_SCHEMA,
      toriiUrl,
      networkId: identity.networkId,
      networkPrefix: identity.networkPrefix,
      confirmedAtMs: this.#now(),
      confirmation,
    };
    if (!isNetworkIdentityPin(pin)) {
      throw new Error("Refusing to persist a noncanonical network identity.");
    }
    return pin;
  }

  #load(): StoreFile {
    let raw: string;
    try {
      raw = readFileSync(this.#filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        return { schema: STORE_SCHEMA, pins: [] };
      }
      throw error;
    }
    if (Buffer.byteLength(raw, "utf8") > MAX_STORE_BYTES) {
      throw new Error("Network identity pin store exceeds its size limit.");
    }
    let parsed: unknown;
    try {
      parsed = parseStrictJson(raw, "Network identity pins");
    } catch {
      throw new Error("Network identity pin store is not valid JSON.");
    }
    const record =
      parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    if (
      !record ||
      record.schema !== STORE_SCHEMA ||
      !Array.isArray(record.pins) ||
      Object.keys(record).length !== 2 ||
      record.pins.length > MAX_PINNED_ENDPOINTS ||
      !record.pins.every(isNetworkIdentityPin) ||
      new Set(record.pins.map((pin) => (pin as NetworkIdentityPin).toriiUrl))
        .size !== record.pins.length
    ) {
      throw new Error(
        `Network identity pin store at ${this.#filePath} is malformed; remove it to re-pin endpoints.`,
      );
    }
    return { schema: STORE_SCHEMA, pins: record.pins as NetworkIdentityPin[] };
  }

  #save(store: StoreFile) {
    const serialized = `${JSON.stringify(store, null, 2)}\n`;
    if (Buffer.byteLength(serialized, "utf8") > MAX_STORE_BYTES) {
      throw new Error("Network identity pin store exceeds its size limit.");
    }
    mkdirSync(dirname(this.#filePath), { recursive: true, mode: 0o700 });
    const temporaryPath = `${this.#filePath}.${process.pid}.tmp`;
    try {
      writeFileSync(temporaryPath, serialized, { mode: 0o600, flag: "w" });
      renameSync(temporaryPath, this.#filePath);
    } finally {
      rmSync(temporaryPath, { force: true });
    }
  }
}
