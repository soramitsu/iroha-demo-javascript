/**
 * The governance writes this wallet implements, and the evidence each one
 * needs before it may be drafted: its own OpenAPI operations and its own
 * entries of the decoded `GET /v1/gov/capabilities` projection.
 *
 * Torii advertises more governance routes than the wallet uses (Parliament
 * attempt and transition drafts, SoraFS authority reads, the standalone plain
 * ballot draft). They have no action here and therefore cannot be drafted,
 * reviewed or signed. Standalone ZK ballots and the retired private-ballot
 * routes are not part of the current contract at all.
 */

type GovernanceWriteActionContract = Readonly<{
  /** OpenAPI operation that drafts the instruction. */
  operation: string;
  /** Reads the write performs before it can be drafted. */
  readOperations: readonly string[];
  /** Entries `supported_routes` must advertise. */
  routes: readonly string[];
  /** Entry `supported_proposal_kinds` must advertise, when it proposes. */
  proposalKind: string | null;
}>;

export const GOVERNANCE_WRITE_ACTIONS = Object.freeze({
  "register-citizen": Object.freeze({
    operation: "POST /v1/gov/citizens/draft",
    readOperations: Object.freeze(["GET /v1/gov/capabilities"]),
    routes: Object.freeze(["/v1/gov/capabilities", "/v1/gov/citizens/draft"]),
    proposalKind: null,
  }),
  "propose-validation-fee-policy": Object.freeze({
    operation: "POST /v1/validation-fee/proposals/draft",
    readOperations: Object.freeze([
      "GET /v1/gov/capabilities",
      // The proposer must be a current bonded citizen.
      "GET /v1/gov/citizens/{account_id}",
    ]),
    routes: Object.freeze([
      "/v1/gov/capabilities",
      "/v1/validation-fee/proposals/draft",
    ]),
    proposalKind: "VALIDATION_FEE_POLICY",
  }),
} satisfies Record<string, GovernanceWriteActionContract>);

export type GovernanceWriteAction = keyof typeof GOVERNANCE_WRITE_ACTIONS;

export const GOVERNANCE_WRITE_ACTION_IDS = Object.freeze(
  Object.keys(GOVERNANCE_WRITE_ACTIONS) as GovernanceWriteAction[],
);

const contracts: readonly GovernanceWriteActionContract[] = Object.values(
  GOVERNANCE_WRITE_ACTIONS,
);

const unique = (values: readonly string[]): readonly string[] =>
  Object.freeze([...new Set(values)]);

/** Capability routes the implemented writes rely on, in a stable order. */
export const GOVERNANCE_WALLET_ROUTES = unique(
  contracts.flatMap((contract) => contract.routes),
);

/** Proposal kinds the implemented writes rely on, in a stable order. */
export const GOVERNANCE_WALLET_PROPOSAL_KINDS = unique(
  contracts.flatMap((contract) =>
    contract.proposalKind === null ? [] : [contract.proposalKind],
  ),
);

/** Governance operations the endpoint must advertise for every write. */
export const GOVERNANCE_WRITE_FEATURE_OPERATIONS = unique(
  contracts.flatMap((contract) => [
    ...contract.readOperations,
    contract.operation,
  ]),
);

/** Reads a governance draft operation depends on; none for other routes. */
export const governanceWriteReadOperations = (
  operation: string,
): readonly string[] =>
  contracts.find((contract) => contract.operation === operation)
    ?.readOperations ?? [];

/**
 * The SORA XOR asset definition. The wallet shows, balance-checks and reviews
 * the citizenship bond as XOR, so it registers citizens only where the bond
 * is that asset.
 */
export const GOVERNANCE_CITIZENSHIP_BOND_ASSET_ID =
  "6TEAJqbb8oEPmLncoNiMRbLEK6tw";

/** The decoded capability fields a write is authorized against. */
export type GovernanceWriteEvidence = Readonly<{
  proposalBackedReferendumBallotsSupported: boolean;
  standaloneZkBallotsSupported: boolean;
  citizenshipAssetId: string;
  citizenshipBondAmount: string;
  supportedProposalKinds: readonly string[];
  supportedRoutes: readonly string[];
}>;

export type GovernanceWriteBlocker = Readonly<{
  code:
    | "unsupported-action"
    | "ballot-contract"
    | "missing-route"
    | "missing-proposal-kind"
    | "citizenship-bond";
  message: string;
}>;

const blocker = (
  code: GovernanceWriteBlocker["code"],
  message: string,
): GovernanceWriteBlocker => Object.freeze({ code, message });

/**
 * Why the decoded capabilities do not authorize `action`, or `null` when they
 * do. An action the wallet does not implement is never authorized, whatever
 * the endpoint advertises.
 */
export const governanceWriteActionBlocker = (
  capabilities: GovernanceWriteEvidence,
  action: string,
): GovernanceWriteBlocker | null => {
  if (!Object.hasOwn(GOVERNANCE_WRITE_ACTIONS, action)) {
    return blocker(
      "unsupported-action",
      `This wallet does not implement the governance action ${action}.`,
    );
  }
  const contract: GovernanceWriteActionContract =
    GOVERNANCE_WRITE_ACTIONS[action as GovernanceWriteAction];
  if (
    capabilities.proposalBackedReferendumBallotsSupported !== false ||
    capabilities.standaloneZkBallotsSupported !== false
  ) {
    return blocker(
      "ballot-contract",
      "Governance capabilities advertise a ballot path outside the current Parliament contract.",
    );
  }
  const missingRoutes = contract.routes.filter(
    (route) => !capabilities.supportedRoutes.includes(route),
  );
  if (missingRoutes.length > 0) {
    return blocker(
      "missing-route",
      `Governance capabilities do not advertise the routes required for ${action}: ${missingRoutes.join(", ")}.`,
    );
  }
  if (
    contract.proposalKind !== null &&
    !capabilities.supportedProposalKinds.includes(contract.proposalKind)
  ) {
    return blocker(
      "missing-proposal-kind",
      `Governance capabilities do not advertise the proposal kind ${contract.proposalKind}.`,
    );
  }
  if (
    action === "register-citizen" &&
    (capabilities.citizenshipAssetId !== GOVERNANCE_CITIZENSHIP_BOND_ASSET_ID ||
      !/^[1-9]\d*$/u.test(capabilities.citizenshipBondAmount))
  ) {
    return blocker(
      "citizenship-bond",
      "Governance capabilities do not configure a positive whole XOR citizenship bond.",
    );
  }
  return null;
};
