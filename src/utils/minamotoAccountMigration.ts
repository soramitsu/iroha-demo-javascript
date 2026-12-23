import {
  MINAMOTO_CHAIN_ID,
  MINAMOTO_NETWORK_PREFIX,
  MINAMOTO_TORII_URL,
} from "./firstReleaseNetworkIdentity";

/**
 * One-time migration of Minamoto accounts saved before Iroha made account IDs
 * commit to their key. The previous ID spelled the public key itself, so the
 * saved ID proves which key it named and the current ID follows from that key.
 *
 * This reads saved wallet data only. The previous ID form is never accepted
 * from a user, a link or the network, and no other network is migrated.
 */

const MINAMOTO_SENTINEL = "sora";
const I105_SYMBOLS =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz" +
  "ｲﾛﾊﾆﾎﾍﾄﾁﾘﾇﾙｦﾜｶﾖﾀﾚｿﾂﾈﾅﾗﾑｳヰﾉｵｸﾔﾏｹﾌｺｴﾃｱｻｷﾕﾒﾐｼヱﾋﾓｾｽ";
const CHECKSUM_LENGTH = 6;
/** Header, single-key tag, Ed25519 curve and key length, then the 32-byte key. */
const PREVIOUS_ED25519_PREFIX = "02000120";
const PREVIOUS_ED25519_HEX_LENGTH = PREVIOUS_ED25519_PREFIX.length + 64;
const BECH32_GENERATOR = [
  0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3,
];
const BECH32M_RESIDUE = 0x2bc830a3;
const CHECKSUM_DOMAIN = "snx";

const checksumDigits = (canonicalHex: string): number[] => {
  const domain = Array.from(CHECKSUM_DOMAIN, (char) => char.charCodeAt(0));
  const bits = Array.from(canonicalHex, (nibble) =>
    Number.parseInt(nibble, 16).toString(2).padStart(4, "0"),
  ).join("");
  const values = (bits.match(/.{1,5}/gu) ?? []).map((group) =>
    Number.parseInt(group.padEnd(5, "0"), 2),
  );
  const residue =
    [
      ...domain.map((code) => code >> 5),
      0,
      ...domain.map((code) => code & 0x1f),
      ...values,
      ...Array<number>(CHECKSUM_LENGTH).fill(0),
    ].reduce((state, value) => {
      const top = state >>> 25;
      return BECH32_GENERATOR.reduce(
        (next, generator, index) =>
          (top >>> index) & 1 ? next ^ generator : next,
        ((state & 0x1ffffff) << 5) ^ value,
      );
    }, 1) ^ BECH32M_RESIDUE;
  return Array.from(
    { length: CHECKSUM_LENGTH },
    (_unused, index) => (residue >>> (5 * (CHECKSUM_LENGTH - 1 - index))) & 31,
  );
};

/**
 * The Ed25519 public key spelled by a previous-form Minamoto account ID, or
 * null for anything else, including every current ID.
 */
export const previousMinamotoPublicKeyHex = (
  accountId: unknown,
): string | null => {
  if (
    typeof accountId !== "string" ||
    !accountId.startsWith(MINAMOTO_SENTINEL)
  ) {
    return null;
  }
  const digits = Array.from(
    accountId.slice(MINAMOTO_SENTINEL.length),
    (symbol) => I105_SYMBOLS.indexOf(symbol),
  );
  const payload = digits.slice(0, -CHECKSUM_LENGTH);
  if (!payload.length || payload[0] === 0 || digits.includes(-1)) {
    return null;
  }
  const canonicalHex = payload
    .reduce((value, digit) => value * 105n + BigInt(digit), 0n)
    .toString(16)
    .padStart(PREVIOUS_ED25519_HEX_LENGTH, "0");
  if (
    canonicalHex.length !== PREVIOUS_ED25519_HEX_LENGTH ||
    !canonicalHex.startsWith(PREVIOUS_ED25519_PREFIX)
  ) {
    return null;
  }
  const checksum = digits.slice(-CHECKSUM_LENGTH);
  return checksumDigits(canonicalHex).every(
    (digit, index) => digit === checksum[index],
  )
    ? canonicalHex.slice(PREVIOUS_ED25519_PREFIX.length).toUpperCase()
    : null;
};

export type MinamotoSessionMigration = {
  session: Record<string, unknown>;
  /** Keys whose vault entries still carry the previous account name. */
  publicKeysHex: string[];
};

/**
 * Rewrites the previous-form account IDs of a saved session on the official
 * Minamoto profile. Returns null when there is nothing to migrate. The caller
 * has checked the session's shape and must still validate the result.
 */
export const migrateMinamotoSession = (
  session: Record<string, unknown>,
  deriveAccountId: (publicKeyHex: string) => string,
): MinamotoSessionMigration | null => {
  const connection = session.connection as Record<string, unknown>;
  if (
    connection.toriiUrl !== MINAMOTO_TORII_URL ||
    connection.chainId !== MINAMOTO_CHAIN_ID ||
    connection.networkPrefix !== MINAMOTO_NETWORK_PREFIX
  ) {
    return null;
  }
  const authority = session.authority as Record<string, unknown>;
  const accounts = session.accounts as Record<string, unknown>[];
  const publicKeys = new Map<unknown, string>();
  for (const { accountId } of [...accounts, authority]) {
    const publicKeyHex = previousMinamotoPublicKeyHex(accountId);
    if (publicKeyHex) publicKeys.set(accountId, publicKeyHex);
  }
  if (!publicKeys.size) {
    return null;
  }
  const currentId = (accountId: unknown): unknown => {
    const publicKeyHex = publicKeys.get(accountId);
    return publicKeyHex ? deriveAccountId(publicKeyHex) : accountId;
  };
  return {
    session: {
      ...session,
      authority: { ...authority, accountId: currentId(authority.accountId) },
      accounts: accounts.map((account, index) => {
        const publicKeyHex = publicKeys.get(account.accountId);
        if (publicKeyHex && publicKeyHex !== account.publicKeyHex) {
          throw new Error(
            `Saved session account ${index} identity does not match its public key.`,
          );
        }
        return { ...account, accountId: currentId(account.accountId) };
      }),
      activeAccountId: currentId(session.activeAccountId),
    },
    publicKeysHex: [...new Set(publicKeys.values())],
  };
};
