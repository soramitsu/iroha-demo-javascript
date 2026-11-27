import { TEST_TAIRA_NETWORK_ID } from "./networkIdentityFixture";

/**
 * `GET /v1/gov/capabilities` as the pinned sibling Torii serves it
 * (`crates/iroha_torii/src/gov.rs`, `GovernanceCapabilitiesV1` and
 * `handle_gov_capabilities`), with the recommended TAIRA `[gov]` profile from
 * `configs/soranexus/taira/config.toml`. The wallet pins none of the
 * configured values.
 */
export const TEST_GOVERNANCE_XOR_ASSET_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
export const TEST_GOVERNANCE_ESCROW_ACCOUNT =
  "testuﾛ1NfｷgﾉﾓﾉBｦKﾌﾘﾒoﾇﾂﾛrG81ﾋjWﾎﾕVncwﾌSｱ3pﾘﾋﾉhUS9Q76";

/** `GOVERNANCE_SUPPORTED_PROPOSAL_KINDS_V1`, in Torii's order. */
export const CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS = [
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

/** The thirteen `supported_routes`, in Torii's order. */
export const CURRENT_TORII_GOVERNANCE_ROUTES = [
  "/v1/gov/capabilities",
  "/v1/gov/citizens/draft",
  "/v1/gov/parliament/attempts/draft",
  "/v1/gov/parliament/attempts/{governance_attempt_id}",
  "/v1/gov/parliament/attempts/{governance_attempt_id}/plan",
  "/v1/gov/parliament/transitions/draft",
  "/v1/gov/sorafs/authority/proposals/{id}",
  "/v1/gov/sorafs/authority/heads/{id}",
  "/v1/gov/sorafs/authority/leases/{id}",
  "/v1/gov/ballots/plain",
  "/v1/validation-fee/proposals",
  "/v1/validation-fee/proposals/{proposal_id}",
  "/v1/validation-fee/proposals/draft",
] as const;

/** The 21 fields in the order Torii's struct serializes them. */
export const currentToriiGovernanceCapabilities = (
  networkId: string = TEST_TAIRA_NETWORK_ID,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  schema: "iroha.governance.capabilities.v1",
  version: 1,
  network_id: networkId,
  current_height: "42000",
  network_prefix: "369",
  abi_version: "1",
  data_model_version: "4",
  proposal_backed_referendum_ballots_supported: false,
  standalone_plain_ballots_supported: true,
  standalone_zk_ballots_supported: false,
  citizenship_asset_id: TEST_GOVERNANCE_XOR_ASSET_ID,
  citizenship_bond_amount: "1000000",
  citizenship_escrow_account: TEST_GOVERNANCE_ESCROW_ACCOUNT,
  voting_asset_id: TEST_GOVERNANCE_XOR_ASSET_ID,
  min_bond_amount: "150",
  bond_escrow_account: TEST_GOVERNANCE_ESCROW_ACCOUNT,
  min_enactment_delay: "50",
  invitation_phase_blocks: "300",
  target_body_sizes: {
    rules_committee: "5",
    agenda_council: "5",
    interest_panel: "5",
    review_panel: "5",
    coordination_council: "5",
    mpc_committee: "5",
    fma_committee: "5",
    oversight_committee: "5",
    policy_jury: "9",
    confirmation_jury: "7",
  },
  supported_proposal_kinds: [...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS],
  supported_routes: [...CURRENT_TORII_GOVERNANCE_ROUTES],
  ...overrides,
});
