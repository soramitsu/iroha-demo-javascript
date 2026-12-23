import { NetworkId } from "@iroha/iroha-js";
import { describe, expect, it } from "vitest";
import {
  GOVERNANCE_BODY_KEYS,
  GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
  GOVERNANCE_SUPPORTED_ROUTES,
  governanceCapabilitiesContractFingerprintV1,
  parseGovernanceCapabilitiesV1,
} from "../electron/governanceCapabilities";

const networkId = NetworkId.fromBytes(new Uint8Array(32).fill(11)).literal;
const escrow =
  "testQｹｷWFDZyﾊ3jhfYvﾄ3ﾄNSrｱiﾘﾋw8ｽrｸNYﾊﾖｽ6ETﾋQkhﾄﾂｵﾗMｽaHnｿ5ﾛ1ﾘpｾ597M2EB";
const capabilities = () => ({
  schema: "iroha.governance.capabilities.v1",
  version: 1,
  network_id: networkId,
  current_height: "42000",
  network_prefix: "369",
  abi_version: "1",
  data_model_version: "5",
  proposal_backed_referendum_ballots_supported: false,
  standalone_plain_ballots_supported: true,
  standalone_zk_ballots_supported: false,
  citizenship_asset_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  citizenship_bond_amount: "10000",
  citizenship_escrow_account: escrow,
  voting_asset_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  min_bond_amount: "150",
  bond_escrow_account: escrow,
  min_enactment_delay: "600",
  invitation_phase_blocks: "10",
  target_body_sizes: Object.fromEntries(
    GOVERNANCE_BODY_KEYS.map((body) => [body, "3"]),
  ),
  supported_proposal_kinds: [...GOVERNANCE_SUPPORTED_PROPOSAL_KINDS],
  supported_routes: [...GOVERNANCE_SUPPORTED_ROUTES],
});

describe("first-release governance capabilities", () => {
  it("accepts the current native governance projection", () => {
    expect(parseGovernanceCapabilitiesV1(capabilities())).toMatchObject({
      networkId,
      networkPrefix: 369,
      abiVersion: 1,
      dataModelVersion: 5,
      proposalBackedReferendumBallotsSupported: false,
      standaloneZkBallotsSupported: false,
    });
  });

  it("rejects retired protocols, unsupported ballots, aliases and missing inventory", () => {
    const candidates = [
      { ...capabilities(), chain_id: "retired" },
      { ...capabilities(), approval_mode: "PARLIAMENT_SORTITION_JIT" },
      { ...capabilities(), approval_mode: "PARLIAMENT_ATTEMPT_TIMED_OVN_V1" },
      {
        ...capabilities(),
        private_ballot_protocol: "TIMED_OVN_TLE_THRESHOLD_BLS_V1",
      },
      { ...capabilities(), mandatory_private_ballots: true },
      { ...capabilities(), registration_phase_blocks: "10" },
      { ...capabilities(), standalone_zk_ballots_supported: true },
      { ...capabilities(), network_id: "not-a-network-id" },
      {
        ...capabilities(),
        supported_routes: GOVERNANCE_SUPPORTED_ROUTES.slice(1),
      },
      {
        ...capabilities(),
        supported_proposal_kinds: GOVERNANCE_SUPPORTED_PROPOSAL_KINDS.slice(1),
      },
      {
        ...capabilities(),
        supported_routes: [
          ...GOVERNANCE_SUPPORTED_ROUTES,
          GOVERNANCE_SUPPORTED_ROUTES[0],
        ],
      },
      { ...capabilities(), current_height: 42000 },
    ];
    for (const candidate of candidates) {
      expect(() => parseGovernanceCapabilitiesV1(candidate)).toThrow();
    }
  });

  it("accepts routes and proposal kinds added by a network upgrade", () => {
    const upgraded = parseGovernanceCapabilitiesV1({
      ...capabilities(),
      supported_proposal_kinds: [
        ...GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
        "FUTURE_PROPOSAL_KIND",
      ],
      supported_routes: [
        ...GOVERNANCE_SUPPORTED_ROUTES,
        "/v1/gov/sorafs/authority/proposals/{id}",
        "/v1/gov/sorafs/authority/heads/{id}",
        "/v1/gov/sorafs/authority/leases/{id}",
      ],
    });
    expect(upgraded.supportedProposalKinds).toEqual([
      ...GOVERNANCE_SUPPORTED_PROPOSAL_KINDS,
      "FUTURE_PROPOSAL_KIND",
    ]);
    expect(upgraded.supportedRoutes).toEqual([
      ...GOVERNANCE_SUPPORTED_ROUTES,
      "/v1/gov/sorafs/authority/proposals/{id}",
      "/v1/gov/sorafs/authority/heads/{id}",
      "/v1/gov/sorafs/authority/leases/{id}",
    ]);
    expect(governanceCapabilitiesContractFingerprintV1(upgraded)).toBe(
      governanceCapabilitiesContractFingerprintV1(
        parseGovernanceCapabilitiesV1(capabilities()),
      ),
    );
  });

  it("fingerprints the contract independently of moving height", () => {
    const first = parseGovernanceCapabilitiesV1(capabilities());
    const next = parseGovernanceCapabilitiesV1({
      ...capabilities(),
      current_height: "42001",
    });
    expect(governanceCapabilitiesContractFingerprintV1(first)).toBe(
      governanceCapabilitiesContractFingerprintV1(next),
    );
  });
});
