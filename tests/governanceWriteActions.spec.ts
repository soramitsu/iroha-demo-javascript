import { describe, expect, it } from "vitest";
import {
  assertGovernanceWriteActionAuthorizedV1,
  parseGovernanceCapabilitiesV1,
} from "../electron/governanceCapabilities";
import { SORA_XOR_ASSET_DEFINITION_ID } from "../src/constants/chains";
import {
  GOVERNANCE_CITIZENSHIP_BOND_ASSET_ID,
  GOVERNANCE_WALLET_PROPOSAL_KINDS,
  GOVERNANCE_WALLET_ROUTES,
  GOVERNANCE_WRITE_ACTIONS,
  GOVERNANCE_WRITE_ACTION_IDS,
  GOVERNANCE_WRITE_FEATURE_OPERATIONS,
  governanceWriteActionBlocker,
  governanceWriteReadOperations,
  type GovernanceWriteAction,
} from "../src/utils/governanceWriteActions";
import {
  CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS,
  CURRENT_TORII_GOVERNANCE_ROUTES,
  currentToriiGovernanceCapabilities,
} from "./helpers/governanceCapabilitiesFixture";
import { TEST_TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";

const decoded = (overrides: Record<string, unknown> = {}) =>
  parseGovernanceCapabilitiesV1(
    currentToriiGovernanceCapabilities(TEST_TAIRA_NETWORK_ID, overrides),
    TEST_TAIRA_NETWORK_ID,
  );

const withoutRoute = (route: string) =>
  decoded({
    supported_routes: CURRENT_TORII_GOVERNANCE_ROUTES.filter(
      (advertised) => advertised !== route,
    ),
  });

const blockerCode = (
  capabilities: Parameters<typeof governanceWriteActionBlocker>[0],
  action: string,
) => governanceWriteActionBlocker(capabilities, action)?.code ?? null;

describe("governance write actions on the current Torii contract", () => {
  it("implements exactly citizen registration and validation-fee policy proposals", () => {
    expect(GOVERNANCE_WRITE_ACTION_IDS).toEqual([
      "register-citizen",
      "propose-validation-fee-policy",
    ]);
    expect(GOVERNANCE_WRITE_ACTIONS).toEqual({
      "register-citizen": {
        operation: "POST /v1/gov/citizens/draft",
        readOperations: ["GET /v1/gov/capabilities"],
        routes: ["/v1/gov/capabilities", "/v1/gov/citizens/draft"],
        proposalKind: null,
      },
      "propose-validation-fee-policy": {
        operation: "POST /v1/validation-fee/proposals/draft",
        readOperations: [
          "GET /v1/gov/capabilities",
          "GET /v1/gov/citizens/{account_id}",
        ],
        routes: ["/v1/gov/capabilities", "/v1/validation-fee/proposals/draft"],
        proposalKind: "VALIDATION_FEE_POLICY",
      },
    });
    expect(GOVERNANCE_WALLET_ROUTES).toEqual([
      "/v1/gov/capabilities",
      "/v1/gov/citizens/draft",
      "/v1/validation-fee/proposals/draft",
    ]);
    expect(GOVERNANCE_WALLET_PROPOSAL_KINDS).toEqual(["VALIDATION_FEE_POLICY"]);
    expect(GOVERNANCE_WRITE_FEATURE_OPERATIONS).toEqual([
      "GET /v1/gov/capabilities",
      "POST /v1/gov/citizens/draft",
      "GET /v1/gov/citizens/{account_id}",
      "POST /v1/validation-fee/proposals/draft",
    ]);
    expect(GOVERNANCE_CITIZENSHIP_BOND_ASSET_ID).toBe(
      SORA_XOR_ASSET_DEFINITION_ID,
    );
  });

  it("relies only on routes and kinds the current Torii advertises", () => {
    for (const route of GOVERNANCE_WALLET_ROUTES) {
      expect(CURRENT_TORII_GOVERNANCE_ROUTES).toContain(route);
    }
    for (const kind of GOVERNANCE_WALLET_PROPOSAL_KINDS) {
      expect(CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS).toContain(kind);
    }
    // No ballot, Parliament attempt, transition or retired private-ballot
    // route is requested from the endpoint or relied on.
    const requested = [
      ...GOVERNANCE_WALLET_ROUTES,
      ...GOVERNANCE_WRITE_FEATURE_OPERATIONS,
    ].join("\n");
    expect(requested).not.toMatch(
      /ballot|zk|parliament|transition|casting|release|finalize|enact/u,
    );
  });

  it("authorizes both implemented writes for the current Torii document", () => {
    const capabilities = decoded();
    for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
      expect(governanceWriteActionBlocker(capabilities, action)).toBeNull();
      expect(() =>
        assertGovernanceWriteActionAuthorizedV1(capabilities, action),
      ).not.toThrow();
    }
    // Standalone plain voting is descriptive: it changes no authorization.
    const plainDisabled = decoded({
      standalone_plain_ballots_supported: false,
    });
    for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
      expect(governanceWriteActionBlocker(plainDisabled, action)).toBeNull();
    }
  });

  it("gates each write on its own routes and proposal kind", () => {
    const expectations: Array<
      [string, Record<GovernanceWriteAction, string | null>]
    > = [
      [
        "/v1/gov/capabilities",
        {
          "register-citizen": "missing-route",
          "propose-validation-fee-policy": "missing-route",
        },
      ],
      [
        "/v1/gov/citizens/draft",
        {
          "register-citizen": "missing-route",
          "propose-validation-fee-policy": null,
        },
      ],
      [
        "/v1/validation-fee/proposals/draft",
        {
          "register-citizen": null,
          "propose-validation-fee-policy": "missing-route",
        },
      ],
    ];
    for (const [route, expected] of expectations) {
      const capabilities = withoutRoute(route);
      for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
        expect(blockerCode(capabilities, action), `${route} ${action}`).toBe(
          expected[action],
        );
      }
    }

    // Routes no implemented write calls never block one.
    for (const route of CURRENT_TORII_GOVERNANCE_ROUTES.filter(
      (advertised) => !GOVERNANCE_WALLET_ROUTES.includes(advertised),
    )) {
      const capabilities = withoutRoute(route);
      for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
        expect(blockerCode(capabilities, action), `${route} ${action}`).toBe(
          null,
        );
      }
    }

    const withoutPolicyKind = decoded({
      supported_proposal_kinds: CURRENT_TORII_GOVERNANCE_PROPOSAL_KINDS.filter(
        (kind) => kind !== "VALIDATION_FEE_POLICY",
      ),
    });
    expect(blockerCode(withoutPolicyKind, "register-citizen")).toBeNull();
    expect(
      blockerCode(withoutPolicyKind, "propose-validation-fee-policy"),
    ).toBe("missing-proposal-kind");
    expect(() =>
      assertGovernanceWriteActionAuthorizedV1(
        withoutPolicyKind,
        "propose-validation-fee-policy",
      ),
    ).toThrow(/VALIDATION_FEE_POLICY/u);
  });

  it("registers citizens only for a positive whole XOR bond", () => {
    for (const overrides of [
      { citizenship_bond_amount: "0" },
      { citizenship_bond_amount: "1000000.5" },
      { citizenship_asset_id: "5PgFjEiWr1iqE2a7Wp1R2gB4eVEB" },
    ]) {
      const capabilities = decoded(overrides);
      expect(
        blockerCode(capabilities, "register-citizen"),
        JSON.stringify(overrides),
      ).toBe("citizenship-bond");
      expect(
        blockerCode(capabilities, "propose-validation-fee-policy"),
      ).toBeNull();
    }
  });

  it("never authorizes a ZK, private, plain-ballot, attempt or transition action", () => {
    // Everything the endpoint could advertise in favour of those operations.
    const permissive = decoded({
      standalone_plain_ballots_supported: true,
      supported_routes: [
        ...CURRENT_TORII_GOVERNANCE_ROUTES,
        "/v1/gov/ballots/zk-v1",
        "/v1/gov/ballots/zk-v1/ballot-proof",
        "/v1/gov/anonymous-ballots",
        "/v1/gov/parliament/ballots/{ballot_attempt_id}/casting-context",
        "/v1/gov/parliament/ballots/{ballot_attempt_id}/casting-proof",
        "/v1/gov/parliament/ballots/{ballot_attempt_id}/release-context",
        "/v1/gov/parliament/ballots/{ballot_attempt_id}/partial-release",
      ],
    });
    for (const action of [
      "cast-zk-ballot",
      "cast-zk-ballot-proof",
      "cast-private-parliament-ballot",
      "release-private-parliament-ballot",
      "cast-plain-ballot",
      "create-parliament-attempt",
      "submit-parliament-transition",
      "propose-validation-fee-payout-lifecycle",
      "propose",
      "enact",
      "finalize",
      "toString",
      "constructor",
      "__proto__",
      "",
    ]) {
      expect(blockerCode(permissive, action), action).toBe(
        "unsupported-action",
      );
      expect(() =>
        assertGovernanceWriteActionAuthorizedV1(
          permissive,
          action as GovernanceWriteAction,
        ),
      ).toThrow(/does not implement/u);
    }
    // None of those routes has a draft operation or prerequisite either.
    for (const operation of [
      "POST /v1/gov/ballots/zk-v1",
      "POST /v1/gov/ballots/zk-v1/ballot-proof",
      "POST /v1/gov/ballots/plain",
      "POST /v1/gov/anonymous-ballots",
      "POST /v1/gov/parliament/attempts/draft",
      "POST /v1/gov/parliament/transitions/draft",
    ]) {
      expect(GOVERNANCE_WRITE_FEATURE_OPERATIONS).not.toContain(operation);
      expect(governanceWriteReadOperations(operation)).toEqual([]);
    }
  });

  it("blocks every write if a ballot path outside Parliament is advertised", () => {
    // The decoder refuses such a document; the gate does not depend on that.
    const capabilities = decoded();
    for (const flags of [
      { standaloneZkBallotsSupported: true },
      { proposalBackedReferendumBallotsSupported: true },
    ]) {
      for (const action of GOVERNANCE_WRITE_ACTION_IDS) {
        expect(
          blockerCode({ ...capabilities, ...flags }, action),
          `${JSON.stringify(flags)} ${action}`,
        ).toBe("ballot-contract");
      }
    }
  });

  it("names the reads each governance draft depends on", () => {
    expect(
      governanceWriteReadOperations("POST /v1/gov/citizens/draft"),
    ).toEqual(["GET /v1/gov/capabilities"]);
    expect(
      governanceWriteReadOperations("POST /v1/validation-fee/proposals/draft"),
    ).toEqual([
      "GET /v1/gov/capabilities",
      "GET /v1/gov/citizens/{account_id}",
    ]);
    expect(governanceWriteReadOperations("POST /v1/fees/quote")).toEqual([]);
  });
});
