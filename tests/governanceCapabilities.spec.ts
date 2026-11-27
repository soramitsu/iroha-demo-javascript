import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GOVERNANCE_BODY_KEYS,
  assertGovernanceWriteActionAuthorizedV1,
  governanceCapabilitiesContractFingerprintV1,
  parseGovernanceCapabilitiesV1,
  readGovernanceCapabilitiesIdentityV1,
} from "../electron/governanceCapabilities";
import {
  GOVERNANCE_WALLET_PROPOSAL_KINDS,
  GOVERNANCE_WALLET_ROUTES,
} from "../src/utils/governanceWriteActions";
import {
  CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
  CURRENT_TORII_GOVERNANCE_ROUTES,
  TEST_GOVERNANCE_ESCROW_ACCOUNT,
  TEST_GOVERNANCE_XOR_ASSET_ID,
  currentToriiGovernanceCapabilities,
} from "./helpers/governanceCapabilitiesFixture";
import {
  TEST_PREVIOUS_TAIRA_NETWORK_ID,
  TEST_TAIRA_NETWORK_ID,
} from "./helpers/networkIdentityFixture";

const capabilities = (overrides: Record<string, unknown> = {}) =>
  currentToriiGovernanceCapabilities(TEST_TAIRA_NETWORK_ID, overrides);

const parse = (value: unknown) =>
  parseGovernanceCapabilitiesV1(value, TEST_TAIRA_NETWORK_ID);

// A response body with Torii's exact field names, wire types and
// `GovernanceCapabilitiesV1` field order, for the recommended TAIRA profile.
const CURRENT_TORII_RESPONSE_BODY =
  `{"schema":"iroha.governance.capabilities.v1","version":1,` +
  `"network_id":"${TEST_TAIRA_NETWORK_ID}","current_height":"42000",` +
  `"network_prefix":"369","abi_version":"1","data_model_version":"4",` +
  `"proposal_backed_referendum_ballots_supported":false,` +
  `"standalone_plain_ballots_supported":true,` +
  `"standalone_zk_ballots_supported":false,` +
  `"citizenship_asset_id":"${TEST_GOVERNANCE_XOR_ASSET_ID}",` +
  `"citizenship_bond_amount":"1000000",` +
  `"citizenship_escrow_account":"${TEST_GOVERNANCE_ESCROW_ACCOUNT}",` +
  `"voting_asset_id":"${TEST_GOVERNANCE_XOR_ASSET_ID}",` +
  `"min_bond_amount":"150",` +
  `"bond_escrow_account":"${TEST_GOVERNANCE_ESCROW_ACCOUNT}",` +
  `"min_enactment_delay":"50","invitation_phase_blocks":"300",` +
  `"target_body_sizes":{"rules_committee":"5","agenda_council":"5",` +
  `"interest_panel":"5","review_panel":"5","coordination_council":"5",` +
  `"mpc_committee":"5","fma_committee":"5","oversight_committee":"5",` +
  `"policy_jury":"9","confirmation_jury":"7"},` +
  `"supported_proposal_kinds":["DEPLOY_CONTRACT","RUNTIME_UPGRADE",` +
  `"SCCP_ROUTE_GOVERNANCE","VALIDATION_FEE_POLICY",` +
  `"VALIDATION_FEE_PAYOUT_LIFECYCLE","MUSUBI_REGISTRY_GOVERNANCE",` +
  `"SORAFS_PROVIDER_GOVERNANCE","CONTRACT_LIFECYCLE_GOVERNANCE",` +
  `"CONTRACT_EMERGENCY_HOLD","GLOBAL_DATA_TRIGGER_PERMISSION_GOVERNANCE"],` +
  `"supported_routes":["/v1/gov/capabilities","/v1/gov/citizens/draft",` +
  `"/v1/gov/parliament/attempts/draft",` +
  `"/v1/gov/parliament/attempts/{governance_attempt_id}",` +
  `"/v1/gov/parliament/attempts/{governance_attempt_id}/plan",` +
  `"/v1/gov/parliament/transitions/draft",` +
  `"/v1/gov/sorafs/authority/proposals/{id}",` +
  `"/v1/gov/sorafs/authority/heads/{id}",` +
  `"/v1/gov/sorafs/authority/leases/{id}","/v1/gov/ballots/plain",` +
  `"/v1/validation-fee/proposals",` +
  `"/v1/validation-fee/proposals/{proposal_id}",` +
  `"/v1/validation-fee/proposals/draft"]}`;

const RETIRED_TIMED_OVN_FIELDS = {
  approval_mode: "PARLIAMENT_ATTEMPT_TIMED_OVN_V1",
  private_ballot_protocol: "TIMED_OVN_TLE_THRESHOLD_BLS_V1",
  mandatory_private_ballots: true,
  registration_phase_blocks: "3600",
  survivor_freeze_phase_blocks: "1000",
  commitment_phase_blocks: "3600",
  release_delay_blocks: "600",
  opening_phase_blocks: "600",
  max_ballot_retries: "3",
  max_corpus_entries: "1000",
} as const;

const bodySizes = (overrides: Record<string, unknown>) => ({
  ...(capabilities().target_body_sizes as Record<string, string>),
  ...overrides,
});

describe("current Torii governance capabilities", () => {
  it("decodes the exact document the current Torii serves", () => {
    const document = JSON.parse(CURRENT_TORII_RESPONSE_BODY) as Record<
      string,
      unknown
    >;
    // The fixture every other spec uses is this same document.
    expect(JSON.stringify(capabilities())).toBe(CURRENT_TORII_RESPONSE_BODY);
    expect(Object.keys(document)).toHaveLength(21);

    expect(parse(document)).toEqual({
      schema: "iroha.governance.capabilities.v1",
      version: 1,
      networkId: TEST_TAIRA_NETWORK_ID,
      currentHeight: "42000",
      networkPrefix: 369,
      abiVersion: 1,
      dataModelVersion: 4,
      proposalBackedReferendumBallotsSupported: false,
      standalonePlainBallotsSupported: true,
      standaloneZkBallotsSupported: false,
      citizenshipAssetId: TEST_GOVERNANCE_XOR_ASSET_ID,
      citizenshipBondAmount: "1000000",
      citizenshipEscrowAccount: TEST_GOVERNANCE_ESCROW_ACCOUNT,
      votingAssetId: TEST_GOVERNANCE_XOR_ASSET_ID,
      minBondAmount: "150",
      bondEscrowAccount: TEST_GOVERNANCE_ESCROW_ACCOUNT,
      minEnactmentDelay: "50",
      invitationPhaseBlocks: "300",
      targetBodySizes: {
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
      supportedProposalKinds: [...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS],
      supportedRoutes: [...CURRENT_TORII_GOVERNANCE_ROUTES],
    });
    expect(GOVERNANCE_BODY_KEYS).toHaveLength(10);
  });

  it("serves configured values as observed instead of pinning one release", () => {
    // Bonds, windows, body targets and standalone plain voting are operator
    // configuration, not part of the wire contract.
    const reconfigured = parse(
      capabilities({
        standalone_plain_ballots_supported: false,
        citizenship_bond_amount: "150",
        min_bond_amount: "0.5",
        min_enactment_delay: "18446744073709551615",
        invitation_phase_blocks: "3600",
        target_body_sizes: {
          rules_committee: "50",
          agenda_council: "150",
          interest_panel: "12",
          review_panel: "150",
          coordination_council: "150",
          mpc_committee: "50",
          fma_committee: "50",
          oversight_committee: "50",
          policy_jury: "500",
          confirmation_jury: "1000",
        },
      }),
    );
    expect(reconfigured).toMatchObject({
      standalonePlainBallotsSupported: false,
      citizenshipBondAmount: "150",
      minBondAmount: "0.5",
      minEnactmentDelay: "18446744073709551615",
      invitationPhaseBlocks: "3600",
    });
    expect(reconfigured.targetBodySizes.confirmation_jury).toBe("1000");
  });

  it("rejects every field of the retired timed-OVN projection", () => {
    for (const [field, value] of Object.entries(RETIRED_TIMED_OVN_FIELDS)) {
      expect(() => parse(capabilities({ [field]: value })), field).toThrow(
        /missing or unknown fields/u,
      );
    }
    // The whole former 31-field document is refused, with either ZK value.
    for (const standaloneZk of [true, false]) {
      expect(() =>
        parse(
          capabilities({
            ...RETIRED_TIMED_OVN_FIELDS,
            standalone_zk_ballots_supported: standaloneZk,
          }),
        ),
      ).toThrow(/missing or unknown fields/u);
    }
  });

  it("rejects unknown fields, aliases, accessors, and non-plain objects", () => {
    expect(() => parse(capabilities({ chain_id: "retired" }))).toThrow(
      /missing or unknown fields/u,
    );
    expect(() => parse(capabilities({ future_field: true }))).toThrow(
      /missing or unknown fields/u,
    );

    const aliased = capabilities();
    aliased.networkId = aliased.network_id;
    delete aliased.network_id;
    expect(() => parse(aliased)).toThrow(/missing or unknown fields/u);

    const accessor = capabilities();
    Object.defineProperty(accessor, "current_height", {
      enumerable: true,
      get: () => "42000",
    });
    expect(() => parse(accessor)).toThrow(/JSON data fields/u);

    expect(() =>
      parse(Object.assign(Object.create({ inherited: true }), capabilities())),
    ).toThrow(/plain object/u);

    for (const field of Object.keys(capabilities())) {
      const missing = capabilities();
      delete missing[field];
      expect(() => parse(missing), field).toThrow(/missing or unknown fields/u);
    }
  });

  it("rejects retired public validation-fee referendum capability fields", () => {
    for (const field of [
      "chain_id",
      "genesis_hash",
      "plain_voting_enabled",
      "auto_finalize_plain",
      "auto_finalize_plain_scope",
      "validation_fee_plain_requires_explicit_finalization",
      "validation_fee_plain_electorate_rules",
      "window_span",
      "conviction_step_blocks",
      "max_conviction",
      "min_turnout",
      "approval_threshold_numerator",
      "approval_threshold_denominator",
      "parliament_quorum_bps",
    ]) {
      expect(() => parse(capabilities({ [field]: null })), field).toThrow(
        /missing or unknown fields/u,
      );
    }
  });

  it("rejects every string, number and boolean wire-type swap", () => {
    const swaps: Array<[string, unknown]> = [
      // The layout version is the one JSON number.
      ["version", "1"],
      ["version", 1.5],
      ["version", true],
      // Every other integer is a canonical unsigned decimal string.
      ["current_height", 42_000],
      ["network_prefix", 369],
      ["abi_version", 1],
      ["data_model_version", 4],
      ["min_enactment_delay", 50],
      ["invitation_phase_blocks", 300],
      ["citizenship_bond_amount", 1_000_000],
      ["min_bond_amount", 150],
      // Flags are JSON booleans.
      ["proposal_backed_referendum_ballots_supported", "false"],
      ["proposal_backed_referendum_ballots_supported", 0],
      ["proposal_backed_referendum_ballots_supported", null],
      ["standalone_plain_ballots_supported", "true"],
      ["standalone_plain_ballots_supported", 1],
      ["standalone_plain_ballots_supported", null],
      ["standalone_zk_ballots_supported", "false"],
      ["standalone_zk_ballots_supported", 0],
      ["standalone_zk_ballots_supported", null],
      // Text and structure.
      ["schema", 1],
      ["network_id", 7],
      ["citizenship_asset_id", 7],
      ["voting_asset_id", null],
      ["citizenship_escrow_account", 7],
      ["bond_escrow_account", null],
      ["target_body_sizes", []],
      ["target_body_sizes", "5"],
      ["supported_proposal_kinds", "DEPLOY_CONTRACT"],
      ["supported_proposal_kinds", { 0: "DEPLOY_CONTRACT" }],
      ["supported_routes", "/v1/gov/capabilities"],
      ["supported_routes", [1]],
    ];
    for (const [field, value] of swaps) {
      expect(
        () => parse(capabilities({ [field]: value })),
        `${field}=${JSON.stringify(value)}`,
      ).toThrow();
    }

    for (const body of GOVERNANCE_BODY_KEYS) {
      expect(
        () =>
          parse(capabilities({ target_body_sizes: bodySizes({ [body]: 5 }) })),
        body,
      ).toThrow(/canonical uint64 string/u);
    }
  });

  it("fails closed on identity, version, flag, and canonical-form drift", () => {
    const candidates = [
      capabilities({ schema: "iroha.governance.capabilities.v2" }),
      capabilities({ version: 2 }),
      capabilities({ network_id: "hash:" + "11".repeat(32) + "#0000" }),
      capabilities({ network_id: TEST_TAIRA_NETWORK_ID.toLowerCase() }),
      capabilities({ network_prefix: "753" }),
      capabilities({ network_prefix: "0369" }),
      capabilities({ abi_version: "2" }),
      capabilities({ abi_version: "0" }),
      capabilities({ data_model_version: "3" }),
      capabilities({ data_model_version: "5" }),
      capabilities({ proposal_backed_referendum_ballots_supported: true }),
      capabilities({ citizenship_asset_id: "xor#sora" }),
      capabilities({ voting_asset_id: ` ${TEST_GOVERNANCE_XOR_ASSET_ID}` }),
      capabilities({ citizenship_bond_amount: "01000000" }),
      capabilities({ citizenship_bond_amount: "1000000.0" }),
      capabilities({ citizenship_bond_amount: "-1" }),
      capabilities({ min_bond_amount: "1e3" }),
      capabilities({ min_bond_amount: "" }),
      capabilities({ citizenship_escrow_account: "alice@wonderland" }),
      capabilities({ bond_escrow_account: "alice@wonderland" }),
      capabilities({ min_enactment_delay: "0" }),
      capabilities({ min_enactment_delay: "18446744073709551616" }),
      capabilities({ invitation_phase_blocks: "0" }),
      capabilities({ invitation_phase_blocks: "0300" }),
      capabilities({ current_height: "0" }),
      capabilities({ current_height: "42000blocks" }),
      capabilities({ current_height: "042000" }),
      capabilities({
        target_body_sizes: bodySizes({ confirmation_jury: "0" }),
      }),
      capabilities({
        target_body_sizes: bodySizes({ confirmation_jury: "1001" }),
      }),
      capabilities({ target_body_sizes: bodySizes({ eleventh_body: "5" }) }),
      capabilities({
        supported_routes: [
          ...CURRENT_TORII_GOVERNANCE_ROUTES,
          CURRENT_TORII_GOVERNANCE_ROUTES[0],
        ],
      }),
      capabilities({
        supported_proposal_kinds: [
          ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
          " FUTURE_PROPOSAL_KIND",
        ],
      }),
      capabilities({
        supported_proposal_kinds: [
          ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
          "",
        ],
      }),
    ];

    for (const candidate of candidates) {
      expect(() => parse(candidate), JSON.stringify(candidate)).toThrow();
    }
  });

  it("never accepts a document that advertises standalone ZK ballots", () => {
    expect(() =>
      parse(capabilities({ standalone_zk_ballots_supported: true })),
    ).toThrow(/standalone ZK ballots/u);
    // Advertising the refused ZK draft routes does not turn the flag on, and
    // observing them authorizes nothing: no wallet action uses a ballot route.
    const advertised = parse(
      capabilities({
        supported_routes: [
          ...CURRENT_TORII_GOVERNANCE_ROUTES,
          "/v1/gov/ballots/zk-v1",
          "/v1/gov/ballots/zk-v1/ballot-proof",
        ],
      }),
    );
    expect(advertised.standaloneZkBallotsSupported).toBe(false);
    expect(GOVERNANCE_WALLET_ROUTES.join("\n")).not.toMatch(/ballot/u);
  });

  it("keeps the retired timed-OVN contract out of the decoder source", () => {
    const decoder = readFileSync(
      resolve(process.cwd(), "electron/governanceCapabilities.ts"),
      "utf8",
    );
    for (const retired of [
      ...Object.keys(RETIRED_TIMED_OVN_FIELDS),
      "TIMED_OVN",
      "approvalMode",
      "privateBallotProtocol",
      "mandatoryPrivateBallots",
      "casting-context",
      "casting-proof",
      "release-context",
      "partial-release",
      "/v1/gov/ballots/",
    ]) {
      expect(decoder, retired).not.toContain(retired);
    }
  });

  it("accepts routes and proposal kinds added by a network upgrade", () => {
    const reviewed = parse(capabilities());
    const upgraded = parse(
      capabilities({
        current_height: "42001",
        supported_proposal_kinds: [
          "FUTURE_PROPOSAL_KIND",
          ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
        ],
        supported_routes: [
          ...CURRENT_TORII_GOVERNANCE_ROUTES,
          "/v1/gov/future/{id}",
        ],
      }),
    );

    // The full advertised inventory is observed, in the endpoint's order.
    expect(upgraded.supportedProposalKinds).toEqual([
      "FUTURE_PROPOSAL_KIND",
      ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
    ]);
    expect(upgraded.supportedRoutes).toEqual([
      ...CURRENT_TORII_GOVERNANCE_ROUTES,
      "/v1/gov/future/{id}",
    ]);
    expect(upgraded.networkId).toBe(reviewed.networkId);
    // A review prepared before the upgrade stays valid after it.
    expect(governanceCapabilitiesContractFingerprintV1(upgraded)).toBe(
      governanceCapabilitiesContractFingerprintV1(reviewed),
    );
    // The upgrade authorizes exactly what the reviewed contract did.
    for (const action of [
      "register-citizen",
      "propose-validation-fee-policy",
    ] as const) {
      expect(() =>
        assertGovernanceWriteActionAuthorizedV1(upgraded, action),
      ).not.toThrow();
    }
  });

  it("observes a reduced inventory and leaves authorization to each action", () => {
    const reviewedFingerprint = governanceCapabilitiesContractFingerprintV1(
      parse(capabilities()),
    );
    // Routes and kinds this wallet never uses can disappear without touching it.
    const withoutUnusedEntries = parse(
      capabilities({
        supported_proposal_kinds: [...GOVERNANCE_WALLET_PROPOSAL_KINDS],
        supported_routes: [...GOVERNANCE_WALLET_ROUTES],
      }),
    );
    expect(
      governanceCapabilitiesContractFingerprintV1(withoutUnusedEntries),
    ).toBe(reviewedFingerprint);

    const withoutCitizenDraft = parse(
      capabilities({
        supported_routes: CURRENT_TORII_GOVERNANCE_ROUTES.filter(
          (route) => route !== "/v1/gov/citizens/draft",
        ),
      }),
    );
    expect(() =>
      assertGovernanceWriteActionAuthorizedV1(
        withoutCitizenDraft,
        "register-citizen",
      ),
    ).toThrow(/\/v1\/gov\/citizens\/draft/u);
    expect(() =>
      assertGovernanceWriteActionAuthorizedV1(
        withoutCitizenDraft,
        "propose-validation-fee-policy",
      ),
    ).not.toThrow();
    // Losing a relied-on route is a different reviewed contract.
    expect(
      governanceCapabilitiesContractFingerprintV1(withoutCitizenDraft),
    ).not.toBe(reviewedFingerprint);
  });

  it("reads the advertised identity separately from the write contract", () => {
    expect(readGovernanceCapabilitiesIdentityV1(capabilities())).toEqual({
      networkId: TEST_TAIRA_NETWORK_ID,
      networkPrefix: 369,
    });
    // A conflicting NetworkId is returned for the caller to compare, where
    // the write-contract parser rejects it.
    expect(
      readGovernanceCapabilitiesIdentityV1(
        capabilities({
          network_id: TEST_PREVIOUS_TAIRA_NETWORK_ID,
          network_prefix: "753",
        }),
      ),
    ).toEqual({
      networkId: TEST_PREVIOUS_TAIRA_NETWORK_ID,
      networkPrefix: 753,
    });
    // Contract changes that keep chain identity do not hide the observation.
    for (const upgraded of [
      capabilities({ future_governance_field: true }),
      capabilities({ supported_routes: ["/v1/gov/capabilities"] }),
      capabilities({ standalone_zk_ballots_supported: true }),
      capabilities(RETIRED_TIMED_OVN_FIELDS),
      {
        schema: "iroha.governance.capabilities.v1",
        version: 1,
        network_id: TEST_TAIRA_NETWORK_ID,
        network_prefix: "369",
      },
    ]) {
      expect(readGovernanceCapabilitiesIdentityV1(upgraded)).toEqual({
        networkId: TEST_TAIRA_NETWORK_ID,
        networkPrefix: 369,
      });
    }
  });

  it("refuses an identity observation that is not an exact V1 document", () => {
    for (const invalid of [
      null,
      [],
      "iroha.governance.capabilities.v1",
      Object.assign(Object.create({ inherited: true }), capabilities()),
      capabilities({ schema: "iroha.governance.capabilities.v2" }),
      capabilities({ version: "1" }),
      capabilities({ version: 2 }),
      capabilities({ network_id: 7 }),
      capabilities({ network_id: TEST_TAIRA_NETWORK_ID.toLowerCase() }),
      capabilities({ network_id: TEST_TAIRA_NETWORK_ID.slice(5, 69) }),
      capabilities({
        network_id: TEST_TAIRA_NETWORK_ID.replace("#44D9", "#0000"),
      }),
      capabilities({ network_id: ` ${TEST_TAIRA_NETWORK_ID}` }),
      capabilities({ network_prefix: 369 }),
      capabilities({ network_prefix: "0369" }),
      capabilities({ network_prefix: "16384" }),
      capabilities({ network_prefix: "-1" }),
      capabilities({ network_prefix: undefined }),
    ]) {
      expect(() => readGovernanceCapabilitiesIdentityV1(invalid)).toThrow();
    }
  });

  it("fingerprints all immutable fields without binding moving height or set order", () => {
    const reviewed = parse(capabilities());
    const nextHeight = parse(capabilities({ current_height: "42001" }));
    const reorderedSets = parse(
      capabilities({
        supported_proposal_kinds: [
          ...CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
        ].reverse(),
        supported_routes: [...CURRENT_TORII_GOVERNANCE_ROUTES].reverse(),
      }),
    );

    const fingerprint = governanceCapabilitiesContractFingerprintV1(reviewed);
    expect(fingerprint).toMatch(/^[0-9a-f]{64}$/u);
    expect(governanceCapabilitiesContractFingerprintV1(nextHeight)).toBe(
      fingerprint,
    );
    expect(governanceCapabilitiesContractFingerprintV1(reorderedSets)).toBe(
      fingerprint,
    );

    // Every other decoded field is part of the reviewed contract.
    const drifted: Array<Record<string, unknown>> = [
      { standalone_plain_ballots_supported: false },
      { citizenship_bond_amount: "1000001" },
      { min_bond_amount: "151" },
      { min_enactment_delay: "51" },
      { invitation_phase_blocks: "301" },
      { target_body_sizes: bodySizes({ policy_jury: "10" }) },
      {
        supported_proposal_kinds:
          CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS.filter(
            (kind) => !GOVERNANCE_WALLET_PROPOSAL_KINDS.includes(kind),
          ),
      },
      {
        supported_routes: CURRENT_TORII_GOVERNANCE_ROUTES.filter(
          (route) => route !== "/v1/validation-fee/proposals/draft",
        ),
      },
    ];
    for (const overrides of drifted) {
      expect(
        governanceCapabilitiesContractFingerprintV1(
          parse(capabilities(overrides)),
        ),
        JSON.stringify(overrides),
      ).not.toBe(fingerprint);
    }
  });

  it("binds capabilities to the endpoint's pinned NetworkId", () => {
    expect(() =>
      parseGovernanceCapabilitiesV1(
        capabilities(),
        TEST_PREVIOUS_TAIRA_NETWORK_ID,
      ),
    ).toThrow("pinned NetworkId");
  });
});
