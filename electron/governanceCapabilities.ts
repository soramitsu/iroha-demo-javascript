import { createHash } from "node:crypto";
import { NetworkId } from "@iroha/iroha-js";
import { normalizeCanonicalAccountIdLiteral } from "./accountAddress";
import { normalizeCanonicalAssetDefinitionId } from "./assetDefinitionId";

export const TAIRA_GOVERNANCE_NETWORK_PREFIX = 369;
export const TAIRA_GOVERNANCE_ABI_VERSION = 1;
export const TAIRA_GOVERNANCE_DATA_MODEL_VERSION = 4;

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

export const GOVERNANCE_SUPPORTED_PROPOSAL_KINDS = [
  "DEPLOY_CONTRACT",
  "RUNTIME_UPGRADE",
  "SCCP_ROUTE_GOVERNANCE",
  "VALIDATION_FEE_POLICY",
  "VALIDATION_FEE_PAYOUT_LIFECYCLE",
  "MUSUBI_REGISTRY_GOVERNANCE",
  "SORAFS_PROVIDER_GOVERNANCE",
  "CONTRACT_LIFECYCLE_GOVERNANCE",
  "CONTRACT_EMERGENCY_HOLD",
  "GLOBAL_DATA_TRIGGER_PERMISSION_GOVERNANCE",
] as const;

export const GOVERNANCE_SUPPORTED_ROUTES = [
  "/v1/gov/capabilities",
  "/v1/gov/citizens/draft",
  "/v1/gov/parliament/attempts/draft",
  "/v1/gov/parliament/attempts/{governance_attempt_id}",
  "/v1/gov/parliament/attempts/{governance_attempt_id}/plan",
  "/v1/gov/parliament/transitions/draft",
  "/v1/gov/ballots/plain",
  "/v1/validation-fee/proposals",
  "/v1/validation-fee/proposals/{proposal_id}",
  "/v1/validation-fee/proposals/draft",
] as const;

export interface GovernanceCapabilitiesV1 {
  schema: "iroha.governance.capabilities.v1";
  version: 1;
  networkId: string;
  currentHeight: string;
  networkPrefix: number;
  abiVersion: number;
  dataModelVersion: number;
  proposalBackedReferendumBallotsSupported: false;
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
  targetBodySizes: Readonly<Record<GovernanceBodyKey, string>>;
  supportedProposalKinds: readonly string[];
  supportedRoutes: readonly string[];
}

type PlainRecord = Record<string, unknown>;
const CAPABILITY_KEYS = [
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
].sort();

const record = (value: unknown, label: string): PlainRecord => {
  if (
    value === null ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    (Object.getPrototypeOf(value) !== Object.prototype &&
      Object.getPrototypeOf(value) !== null)
  )
    throw new TypeError(`${label} must be a plain object.`);
  return value as PlainRecord;
};

const exactKeys = (
  value: PlainRecord,
  expected: readonly string[],
  label: string,
) => {
  const actual = Object.keys(value).sort();
  if (
    actual.length !== expected.length ||
    actual.some((key, i) => key !== expected[i])
  ) {
    throw new TypeError(
      `${label} contains missing, unknown, or retired fields.`,
    );
  }
};

const text = (value: unknown, label: string): string => {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.trim() !== value
  ) {
    throw new TypeError(`${label} must be canonical non-empty text.`);
  }
  return value;
};

const u64 = (value: unknown, label: string, positive = false): string => {
  const literal = text(value, label);
  const maximum = "18446744073709551615";
  const pattern = positive ? /^[1-9][0-9]*$/u : /^(?:0|[1-9][0-9]*)$/u;
  if (
    !pattern.test(literal) ||
    literal.length > maximum.length ||
    (literal.length === maximum.length && literal > maximum)
  ) {
    throw new TypeError(
      `${label} must be a canonical ${positive ? "positive " : ""}u64 decimal string.`,
    );
  }
  return literal;
};

const fixedBoolean = <T extends boolean>(
  value: unknown,
  expected: T,
  label: string,
): T => {
  if (value !== expected)
    throw new TypeError(`${label} must be ${String(expected)}.`);
  return expected;
};

// Keep the full inventory for the Parliament view after verifying the wallet's subset.
const requiredInventory = (
  value: unknown,
  required: readonly string[],
  label: string,
): string[] => {
  if (
    !Array.isArray(value) ||
    value.some((entry) => typeof entry !== "string") ||
    new Set(value).size !== value.length
  ) {
    throw new TypeError(`${label} must be a duplicate-free string array.`);
  }
  const advertised = new Set<string>(value);
  const missing = required.filter((entry) => !advertised.has(entry));
  if (missing.length > 0) {
    throw new TypeError(
      `${label} no longer advertises required entries: ${missing.join(", ")}.`,
    );
  }
  return [...advertised];
};

export function parseGovernanceCapabilitiesV1(
  value: unknown,
): GovernanceCapabilitiesV1 {
  const payload = record(value, "Governance capabilities");
  exactKeys(payload, CAPABILITY_KEYS, "Governance capabilities");
  if (
    payload.schema !== "iroha.governance.capabilities.v1" ||
    payload.version !== 1
  ) {
    throw new TypeError(
      "Governance capabilities schema/version is unsupported.",
    );
  }
  const networkId = NetworkId.parse(
    text(payload.network_id, "Governance network_id"),
  ).literal;
  const networkPrefix = Number(
    u64(payload.network_prefix, "Governance network_prefix"),
  );
  const abiVersion = Number(u64(payload.abi_version, "Governance abi_version"));
  const dataModelVersion = Number(
    u64(payload.data_model_version, "Governance data_model_version"),
  );
  if (
    !Number.isInteger(networkPrefix) ||
    networkPrefix < 0 ||
    networkPrefix > 0xffff ||
    !Number.isSafeInteger(abiVersion) ||
    !Number.isSafeInteger(dataModelVersion)
  ) {
    throw new TypeError(
      "Governance network/ABI/data-model versions are out of range.",
    );
  }
  if (
    abiVersion !== TAIRA_GOVERNANCE_ABI_VERSION ||
    dataModelVersion !== TAIRA_GOVERNANCE_DATA_MODEL_VERSION
  ) {
    throw new TypeError(
      `Governance requires ABI ${TAIRA_GOVERNANCE_ABI_VERSION} and data model ${TAIRA_GOVERNANCE_DATA_MODEL_VERSION}.`,
    );
  }
  const exactAccount = (value: unknown, label: string) => {
    const literal = text(value, label);
    if (
      normalizeCanonicalAccountIdLiteral(literal, label, networkPrefix) !==
      literal
    ) {
      throw new TypeError(`${label} must be an exact canonical I105 account.`);
    }
    return literal;
  };
  const rawSizes = record(
    payload.target_body_sizes,
    "Governance target_body_sizes",
  );
  exactKeys(
    rawSizes,
    [...GOVERNANCE_BODY_KEYS].sort(),
    "Governance target_body_sizes",
  );
  const targetBodySizes = Object.freeze(
    Object.fromEntries(
      GOVERNANCE_BODY_KEYS.map((key) => [
        key,
        u64(rawSizes[key], `Governance target_body_sizes.${key}`, true),
      ]),
    ) as Record<GovernanceBodyKey, string>,
  );
  const standalonePlain = payload.standalone_plain_ballots_supported;
  if (typeof standalonePlain !== "boolean") {
    throw new TypeError(
      "Governance standalone_plain_ballots_supported must be boolean.",
    );
  }
  return {
    schema: "iroha.governance.capabilities.v1",
    version: 1,
    networkId,
    currentHeight: u64(
      payload.current_height,
      "Governance current_height",
      true,
    ),
    networkPrefix,
    abiVersion,
    dataModelVersion,
    proposalBackedReferendumBallotsSupported: fixedBoolean(
      payload.proposal_backed_referendum_ballots_supported,
      false,
      "Governance proposal_backed_referendum_ballots_supported",
    ),
    standalonePlainBallotsSupported: standalonePlain,
    standaloneZkBallotsSupported: fixedBoolean(
      payload.standalone_zk_ballots_supported,
      false,
      "Governance standalone_zk_ballots_supported",
    ),
    citizenshipAssetId: normalizeCanonicalAssetDefinitionId(
      payload.citizenship_asset_id,
      "Governance citizenship_asset_id",
    ),
    citizenshipBondAmount: text(
      payload.citizenship_bond_amount,
      "Governance citizenship_bond_amount",
    ),
    citizenshipEscrowAccount: exactAccount(
      payload.citizenship_escrow_account,
      "Governance citizenship_escrow_account",
    ),
    votingAssetId: normalizeCanonicalAssetDefinitionId(
      payload.voting_asset_id,
      "Governance voting_asset_id",
    ),
    minBondAmount: text(payload.min_bond_amount, "Governance min_bond_amount"),
    bondEscrowAccount: exactAccount(
      payload.bond_escrow_account,
      "Governance bond_escrow_account",
    ),
    minEnactmentDelay: u64(
      payload.min_enactment_delay,
      "Governance min_enactment_delay",
    ),
    invitationPhaseBlocks: u64(
      payload.invitation_phase_blocks,
      "Governance invitation_phase_blocks",
      true,
    ),
    targetBodySizes,
    supportedProposalKinds: requiredInventory(
      payload.supported_proposal_kinds,
      GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
      "Governance supported_proposal_kinds",
    ),
    supportedRoutes: requiredInventory(
      payload.supported_routes,
      GOVERNANCE_SUPPORTED_ROUTES,
      "Governance supported_routes",
    ),
  };
}

export function governanceCapabilitiesContractFingerprintV1(
  capabilities: Readonly<GovernanceCapabilitiesV1>,
): string {
  const { currentHeight: _currentHeight, ...contract } = capabilities;
  void _currentHeight;
  return createHash("sha256")
    .update("iroha.wallet.governance-capabilities-contract.v1")
    .update("\0")
    .update(
      JSON.stringify({
        ...contract,
        // Additions and server ordering do not change the wallet's supported contract.
        supportedProposalKinds: GOVERNANCE_SUPPORTED_PROPOSAL_KINDS.filter(
          (kind) => capabilities.supportedProposalKinds.includes(kind),
        ),
        supportedRoutes: GOVERNANCE_SUPPORTED_ROUTES.filter((route) =>
          capabilities.supportedRoutes.includes(route),
        ),
      }),
    )
    .digest("hex");
}
