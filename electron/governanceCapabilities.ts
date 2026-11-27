import { createHash } from "node:crypto";
import { normalizeCanonicalAccountIdLiteral } from "./accountAddress";
import { normalizeFirstReleaseAssetDefinitionId } from "./assetDefinitionId";
import { rethrowNativeBindingError } from "./preload-utils";
import {
  TAIRA_CHAIN_ID,
  TAIRA_NETWORK_PREFIX,
} from "../src/utils/firstReleaseNetworkIdentity";
import {
  GOVERNANCE_WALLET_PROPOSAL_KINDS,
  GOVERNANCE_WALLET_ROUTES,
  governanceWriteActionBlocker,
  type GovernanceWriteAction,
} from "../src/utils/governanceWriteActions";
import {
  normalizeNetworkPrefixValue,
  parseNetworkIdLiteral,
} from "../src/utils/networkIdentity";

export const TAIRA_GOVERNANCE_CHAIN_ID = TAIRA_CHAIN_ID;
export const TAIRA_GOVERNANCE_NETWORK_PREFIX = TAIRA_NETWORK_PREFIX;
export const TAIRA_GOVERNANCE_ABI_VERSION = 1;
export const TAIRA_GOVERNANCE_DATA_MODEL_VERSION = 4;
/** Core's `MAX_PARLIAMENT_BODY_TARGET_SEATS_V1`. */
export const GOVERNANCE_MAX_BODY_TARGET_SEATS = 1_000;

export const GOVERNANCE_BODY_KEYS = [
  "rules_committee",
  "agenda_council",
  "interest_panel",
  "review_panel",
  "coordination_council",
  "mpc_committee",
  "fma_committee",
  "oversight_committee",
  "policy_jury",
  "confirmation_jury",
] as const;

export type GovernanceBodyKey = (typeof GOVERNANCE_BODY_KEYS)[number];

/**
 * The current Torii `GovernanceCapabilitiesV1` projection. Every integer
 * except the layout `version` is a canonical unsigned decimal string on the
 * wire; heights, windows and body targets keep that exact form.
 */
export interface GovernanceCapabilitiesV1 {
  schema: "iroha.governance.capabilities.v1";
  version: 1;
  /** Endpoint-derived, pinned NetworkId the capabilities were checked against. */
  networkId: string;
  currentHeight: string;
  networkPrefix: typeof TAIRA_GOVERNANCE_NETWORK_PREFIX;
  abiVersion: typeof TAIRA_GOVERNANCE_ABI_VERSION;
  dataModelVersion: typeof TAIRA_GOVERNANCE_DATA_MODEL_VERSION;
  proposalBackedReferendumBallotsSupported: false;
  /** Descriptive only: the wallet implements no standalone ballot. */
  standalonePlainBallotsSupported: boolean;
  standaloneZkBallotsSupported: false;
  citizenshipAssetId: string;
  citizenshipBondAmount: string;
  citizenshipEscrowAccount: string;
  votingAssetId: string;
  minBondAmount: string;
  bondEscrowAccount: string;
  minEnactmentDelay: string;
  invitationPhaseBlocks: string;
  targetBodySizes: Record<GovernanceBodyKey, string>;
  /** Every advertised kind, including ones added by a network upgrade. */
  supportedProposalKinds: string[];
  /** Every advertised route, including ones added by a network upgrade. */
  supportedRoutes: string[];
}

const GOVERNANCE_CAPABILITIES_CONTRACT_FINGERPRINT_DOMAIN =
  "iroha.wallet.governance-capabilities-contract.v1";

/**
 * Fingerprint the immutable write contract, excluding moving height and any
 * inventory entries the wallet does not rely on.
 */
export function governanceCapabilitiesContractFingerprintV1(
  capabilities: Readonly<GovernanceCapabilitiesV1>,
): string {
  const contract = {
    schema: capabilities.schema,
    version: capabilities.version,
    networkId: capabilities.networkId,
    networkPrefix: capabilities.networkPrefix,
    abiVersion: capabilities.abiVersion,
    dataModelVersion: capabilities.dataModelVersion,
    proposalBackedReferendumBallotsSupported:
      capabilities.proposalBackedReferendumBallotsSupported,
    standalonePlainBallotsSupported:
      capabilities.standalonePlainBallotsSupported,
    standaloneZkBallotsSupported: capabilities.standaloneZkBallotsSupported,
    citizenshipAssetId: capabilities.citizenshipAssetId,
    citizenshipBondAmount: capabilities.citizenshipBondAmount,
    citizenshipEscrowAccount: capabilities.citizenshipEscrowAccount,
    votingAssetId: capabilities.votingAssetId,
    minBondAmount: capabilities.minBondAmount,
    bondEscrowAccount: capabilities.bondEscrowAccount,
    minEnactmentDelay: capabilities.minEnactmentDelay,
    invitationPhaseBlocks: capabilities.invitationPhaseBlocks,
    targetBodySizes: GOVERNANCE_BODY_KEYS.map((body) => [
      body,
      capabilities.targetBodySizes[body],
    ]),
    // Only the entries the wallet's writes rely on are part of the reviewed
    // contract: additions by a network upgrade and server ordering do not
    // change it.
    supportedProposalKinds: GOVERNANCE_WALLET_PROPOSAL_KINDS.filter((kind) =>
      capabilities.supportedProposalKinds.includes(kind),
    ),
    supportedRoutes: GOVERNANCE_WALLET_ROUTES.filter((route) =>
      capabilities.supportedRoutes.includes(route),
    ),
  };
  return createHash("sha256")
    .update(GOVERNANCE_CAPABILITIES_CONTRACT_FINGERPRINT_DOMAIN)
    .update("\0")
    .update(JSON.stringify(contract))
    .digest("hex");
}

/**
 * Refuse a governance write the decoded capabilities do not authorize: each
 * implemented action answers for its own routes, proposal kind and flags.
 */
export function assertGovernanceWriteActionAuthorizedV1(
  capabilities: Readonly<GovernanceCapabilitiesV1>,
  action: GovernanceWriteAction,
): void {
  const blocked = governanceWriteActionBlocker(capabilities, action);
  if (blocked) {
    throw new Error(blocked.message);
  }
}

type PlainRecord = Record<string, unknown>;

// Exactly the 21 fields of Torii's `GovernanceCapabilitiesV1`.
const CAPABILITY_KEYS = Object.freeze(
  [
    "abi_version",
    "bond_escrow_account",
    "citizenship_asset_id",
    "citizenship_bond_amount",
    "citizenship_escrow_account",
    "current_height",
    "data_model_version",
    "invitation_phase_blocks",
    "min_bond_amount",
    "min_enactment_delay",
    "network_id",
    "network_prefix",
    "proposal_backed_referendum_ballots_supported",
    "schema",
    "standalone_plain_ballots_supported",
    "standalone_zk_ballots_supported",
    "supported_proposal_kinds",
    "supported_routes",
    "target_body_sizes",
    "version",
    "voting_asset_id",
  ].sort(),
);

const record = (value: unknown, label: string): PlainRecord => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(`${label} must be a plain object.`);
  }
  return value as PlainRecord;
};

const exactKeys = (
  value: PlainRecord,
  expected: readonly string[],
  label: string,
): void => {
  const ownKeys = Reflect.ownKeys(value);
  if (
    ownKeys.some((key) => typeof key !== "string") ||
    ownKeys.some((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return !descriptor?.enumerable || !("value" in descriptor);
    })
  ) {
    throw new TypeError(`${label} must contain enumerable JSON data fields.`);
  }
  const actual = (ownKeys as string[]).sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, index) => key !== expected[index])
  ) {
    throw new TypeError(`${label} contains missing or unknown fields.`);
  }
};

const exactText = (value: unknown, label: string): string => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.trim() !== value
  ) {
    throw new TypeError(`${label} must be canonical non-empty text.`);
  }
  return value;
};

const U64_MAX = (1n << 64n) - 1n;

const exactU64Text = (
  value: unknown,
  label: string,
  options: { positive?: boolean } = {},
): string => {
  if (typeof value !== "string" || !/^(?:0|[1-9]\d*)$/u.test(value)) {
    throw new TypeError(`${label} must be a canonical uint64 string.`);
  }
  const parsed = BigInt(value);
  if (parsed > U64_MAX || (options.positive && parsed === 0n)) {
    throw new TypeError(`${label} is outside uint64.`);
  }
  return value;
};

const exactSafeInteger = (
  value: unknown,
  label: string,
  options: { positive?: boolean } = {},
): number => {
  const literal = exactU64Text(value, label, options);
  const parsed = BigInt(literal);
  if (parsed > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new TypeError(`${label} is outside the exactly representable range.`);
  }
  return Number(parsed);
};

// A Torii `Quantity`: canonical, non-negative, no trailing fractional zero.
const exactDecimal = (value: unknown, label: string): string => {
  const literal = exactText(value, label);
  const match = /^(?:0|[1-9]\d*)(?:\.(\d+))?$/u.exec(literal);
  const fractional = match?.[1] ?? "";
  const mantissa = match ? BigInt(literal.replace(".", "")) : 0n;
  if (
    !match ||
    fractional.length > 28 ||
    fractional.endsWith("0") ||
    mantissa > (1n << 511n) - 1n
  ) {
    throw new TypeError(`${label} must be a canonical decimal string.`);
  }
  return literal;
};

const exactTairaAccount = (value: unknown, label: string): string => {
  const literal = exactText(value, label);
  let canonical: string;
  try {
    canonical = normalizeCanonicalAccountIdLiteral(
      literal,
      label,
      TAIRA_GOVERNANCE_NETWORK_PREFIX,
    );
  } catch (error) {
    rethrowNativeBindingError(error);
    throw new TypeError(
      `${label} must be an exact Taira account literal: ${String(error)}`,
    );
  }
  if (canonical !== literal) {
    throw new TypeError(`${label} must use its exact canonical Taira literal.`);
  }
  return literal;
};

const exactStringArray = (value: unknown, label: string): string[] => {
  if (
    !Array.isArray(value) ||
    value.some(
      (entry) =>
        typeof entry !== "string" ||
        entry.length === 0 ||
        entry.trim() !== entry,
    ) ||
    new Set(value).size !== value.length
  ) {
    throw new TypeError(
      `${label} must be an array of unique canonical strings.`,
    );
  }
  return [...value];
};

const exactBoolean = (value: unknown, label: string): boolean => {
  if (typeof value !== "boolean") {
    throw new TypeError(`${label} must be a boolean.`);
  }
  return value;
};

const targetBodySizes = (value: unknown): Record<GovernanceBodyKey, string> => {
  const sizes = record(value, "governance capabilities.target_body_sizes");
  exactKeys(
    sizes,
    [...GOVERNANCE_BODY_KEYS].sort(),
    "governance capabilities.target_body_sizes",
  );
  return Object.fromEntries(
    GOVERNANCE_BODY_KEYS.map((body) => {
      const label = `governance capabilities.target_body_sizes.${body}`;
      const seats = exactU64Text(sizes[body], label, { positive: true });
      if (BigInt(seats) > BigInt(GOVERNANCE_MAX_BODY_TARGET_SEATS)) {
        throw new TypeError(
          `${label} exceeds ${GOVERNANCE_MAX_BODY_TARGET_SEATS} seats.`,
        );
      }
      return [body, seats];
    }),
  ) as Record<GovernanceBodyKey, string>;
};

/**
 * Parse the current Torii V1 readiness projection for observation: exactly
 * its 21 fields with their exact wire types, bound to the endpoint's pinned
 * NetworkId and the reviewed Taira prefix, ABI and data-model versions.
 * Aliases, retired fields and unknown fields are rejected.
 *
 * Configured values (bonds, escrow accounts, windows, body targets) and the
 * route and proposal-kind inventories are returned as the endpoint serves
 * them. Decoding authorizes nothing: every write is checked against its own
 * routes and flags with `assertGovernanceWriteActionAuthorizedV1`.
 */
export function parseGovernanceCapabilitiesV1(
  value: unknown,
  expectedNetworkId: string,
): GovernanceCapabilitiesV1 {
  const capabilities = record(value, "governance capabilities");
  exactKeys(capabilities, CAPABILITY_KEYS, "governance capabilities");

  if (
    capabilities.schema !== "iroha.governance.capabilities.v1" ||
    capabilities.version !== 1
  ) {
    throw new TypeError(
      "governance capabilities must use iroha.governance.capabilities.v1.",
    );
  }

  const networkId = exactText(
    capabilities.network_id,
    "governance capabilities.network_id",
  );
  if (
    !/^hash:[0-9A-F]{64}#[0-9A-F]{4}$/u.test(networkId) ||
    networkId !== expectedNetworkId
  ) {
    throw new TypeError(
      "governance capabilities.network_id differs from the endpoint's pinned NetworkId.",
    );
  }
  if (
    capabilities.proposal_backed_referendum_ballots_supported !== false ||
    capabilities.standalone_zk_ballots_supported !== false
  ) {
    throw new TypeError(
      "governance capabilities must not advertise proposal-backed referendum or standalone ZK ballots.",
    );
  }

  const networkPrefix = exactSafeInteger(
    capabilities.network_prefix,
    "governance capabilities.network_prefix",
  );
  const abiVersion = exactSafeInteger(
    capabilities.abi_version,
    "governance capabilities.abi_version",
  );
  const dataModelVersion = exactSafeInteger(
    capabilities.data_model_version,
    "governance capabilities.data_model_version",
  );
  if (
    networkPrefix !== TAIRA_GOVERNANCE_NETWORK_PREFIX ||
    abiVersion !== TAIRA_GOVERNANCE_ABI_VERSION ||
    dataModelVersion !== TAIRA_GOVERNANCE_DATA_MODEL_VERSION
  ) {
    throw new TypeError(
      "governance capabilities do not match the reviewed Taira prefix, ABI and data-model versions.",
    );
  }

  return {
    schema: "iroha.governance.capabilities.v1",
    version: 1,
    networkId,
    currentHeight: exactU64Text(
      capabilities.current_height,
      "governance capabilities.current_height",
      { positive: true },
    ),
    networkPrefix: TAIRA_GOVERNANCE_NETWORK_PREFIX,
    abiVersion: TAIRA_GOVERNANCE_ABI_VERSION,
    dataModelVersion: TAIRA_GOVERNANCE_DATA_MODEL_VERSION,
    proposalBackedReferendumBallotsSupported: false,
    standalonePlainBallotsSupported: exactBoolean(
      capabilities.standalone_plain_ballots_supported,
      "governance capabilities.standalone_plain_ballots_supported",
    ),
    standaloneZkBallotsSupported: false,
    citizenshipAssetId: normalizeFirstReleaseAssetDefinitionId(
      capabilities.citizenship_asset_id,
      "governance capabilities.citizenship_asset_id",
    ),
    citizenshipBondAmount: exactDecimal(
      capabilities.citizenship_bond_amount,
      "governance capabilities.citizenship_bond_amount",
    ),
    citizenshipEscrowAccount: exactTairaAccount(
      capabilities.citizenship_escrow_account,
      "governance capabilities.citizenship_escrow_account",
    ),
    votingAssetId: normalizeFirstReleaseAssetDefinitionId(
      capabilities.voting_asset_id,
      "governance capabilities.voting_asset_id",
    ),
    minBondAmount: exactDecimal(
      capabilities.min_bond_amount,
      "governance capabilities.min_bond_amount",
    ),
    bondEscrowAccount: exactTairaAccount(
      capabilities.bond_escrow_account,
      "governance capabilities.bond_escrow_account",
    ),
    minEnactmentDelay: exactU64Text(
      capabilities.min_enactment_delay,
      "governance capabilities.min_enactment_delay",
      { positive: true },
    ),
    invitationPhaseBlocks: exactU64Text(
      capabilities.invitation_phase_blocks,
      "governance capabilities.invitation_phase_blocks",
      { positive: true },
    ),
    targetBodySizes: targetBodySizes(capabilities.target_body_sizes),
    // A network upgrade may advertise routes and proposal kinds this wallet
    // does not implement; they are observed, never treated as a break.
    supportedProposalKinds: exactStringArray(
      capabilities.supported_proposal_kinds,
      "governance capabilities.supported_proposal_kinds",
    ),
    supportedRoutes: exactStringArray(
      capabilities.supported_routes,
      "governance capabilities.supported_routes",
    ),
  };
}

/**
 * Identity a governance capabilities document advertises about itself.
 *
 * Endpoint inspection compares this observation with the public
 * account-capabilities identity. It is deliberately separate from
 * `parseGovernanceCapabilitiesV1`: the write contract (fields, bounds, routes
 * and proposal kinds) can change with a network upgrade without changing which
 * chain the endpoint serves, and a NetworkId that differs from the trusted one
 * must be returned for comparison instead of rejected. Only the schema marker
 * and the two identity fields are read, with their exact wire types.
 */
export function readGovernanceCapabilitiesIdentityV1(value: unknown): {
  networkId: string;
  networkPrefix: number;
} {
  const capabilities = record(value, "governance capabilities");
  if (
    capabilities.schema !== "iroha.governance.capabilities.v1" ||
    capabilities.version !== 1
  ) {
    throw new TypeError(
      "governance capabilities must use iroha.governance.capabilities.v1.",
    );
  }
  const literal = capabilities.network_id;
  if (
    typeof literal !== "string" ||
    !/^hash:[0-9A-F]{64}#[0-9A-F]{4}$/u.test(literal)
  ) {
    throw new TypeError(
      "governance capabilities.network_id must be a canonical NetworkId literal.",
    );
  }
  return {
    // Validates the checksum; the literal form was required above.
    networkId: parseNetworkIdLiteral(
      literal,
      "governance capabilities.network_id",
    ),
    networkPrefix: normalizeNetworkPrefixValue(
      exactSafeInteger(
        capabilities.network_prefix,
        "governance capabilities.network_prefix",
      ),
      "governance capabilities.network_prefix",
    ),
  };
}
