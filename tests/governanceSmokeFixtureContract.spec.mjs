// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  governanceCapabilitiesContractFingerprintV1,
  parseGovernanceCapabilitiesV1,
} from "../electron/governanceCapabilities";
import {
  RELEASE_NETWORK_PREFIX,
  governanceCapabilities,
} from "../scripts/e2e/current-read-api-fixture.mjs";
import {
  GOVERNANCE_WRITE_ACTION_IDS,
  governanceWriteActionBlocker,
} from "../src/utils/governanceWriteActions";
import { currentToriiGovernanceCapabilities } from "./helpers/governanceCapabilitiesFixture";
import { TEST_TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";

const served = (upgrade) =>
  governanceCapabilities({
    networkId: TEST_TAIRA_NETWORK_ID,
    networkPrefix: RELEASE_NETWORK_PREFIX,
    upgrade,
  });

describe("Electron smoke governance capabilities fixture", () => {
  it("serves the 21-field projection the wallet decoder accepts", () => {
    const document = served(false);
    // Same fields, in Torii's struct order, as the unit-test document.
    expect(Object.keys(document)).toEqual(
      Object.keys(currentToriiGovernanceCapabilities()),
    );
    expect(Object.keys(document.target_body_sizes)).toEqual(
      Object.keys(currentToriiGovernanceCapabilities().target_body_sizes),
    );
    expect(document.supported_routes).toEqual(
      currentToriiGovernanceCapabilities().supported_routes,
    );
    expect(document.supported_proposal_kinds).toEqual(
      currentToriiGovernanceCapabilities().supported_proposal_kinds,
    );

    const decoded = parseGovernanceCapabilitiesV1(
      document,
      TEST_TAIRA_NETWORK_ID,
    );
    expect(decoded.standaloneZkBallotsSupported).toBe(false);
    for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
      expect(governanceWriteActionBlocker(decoded, action)).toBeNull();
    }
  });

  it("keeps the reviewed contract across the fixture's upgrade scenario", () => {
    const reviewed = parseGovernanceCapabilitiesV1(
      served(false),
      TEST_TAIRA_NETWORK_ID,
    );
    const upgraded = parseGovernanceCapabilitiesV1(
      served(true),
      TEST_TAIRA_NETWORK_ID,
    );
    expect(upgraded.supportedRoutes.length).toBeGreaterThan(
      reviewed.supportedRoutes.length,
    );
    expect(upgraded.supportedProposalKinds.length).toBeGreaterThan(
      reviewed.supportedProposalKinds.length,
    );
    expect(governanceCapabilitiesContractFingerprintV1(upgraded)).toBe(
      governanceCapabilitiesContractFingerprintV1(reviewed),
    );
    for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
      expect(governanceWriteActionBlocker(upgraded, action)).toBeNull();
    }
  });
});
