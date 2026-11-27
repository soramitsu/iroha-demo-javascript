import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const preload = readFileSync(
  resolve(process.cwd(), "electron/preload.ts"),
  "utf8",
);

const between = (startMarker: string, endMarker: string): string => {
  const start = preload.indexOf(startMarker);
  const end = preload.indexOf(endMarker, start + startMarker.length);
  expect(start, `missing source marker ${startMarker}`).toBeGreaterThanOrEqual(
    0,
  );
  expect(end, `missing source marker ${endMarker}`).toBeGreaterThan(start);
  return preload.slice(start, end);
};

describe("governance confirmation capability boundary", () => {
  it("captures the exact parsed capability contract fingerprint in the review", () => {
    const prepare = between(
      "const prepareGovernanceDecodedAction",
      "const assertGovernanceExactKeys",
    );
    const revalidation = prepare.indexOf(
      [
        "await assertGovernanceWriteCapabilities(",
        "    input.context,",
        "    action,",
        "  );",
      ].join("\n"),
    );
    const fingerprint = prepare.indexOf(
      "governanceCapabilitiesContractFingerprintV1(governanceCapabilities)",
    );
    const pendingReview = prepare.indexOf("governanceCapabilitiesFingerprint,");

    expect(revalidation).toBeGreaterThanOrEqual(0);
    expect(fingerprint).toBeGreaterThan(revalidation);
    expect(pendingReview).toBeGreaterThan(fingerprint);
    expect(prepare).toContain("buildFirstReleaseAuthorityTransactionDraft({");
    expect(prepare).toContain("await fetchFirstReleaseAuthorityFeeQuote({");
    expect(prepare).not.toContain("getClient(");
  });

  it("revalidates and rejects capability drift before vault access or signing", () => {
    const confirm = between(
      "const confirmPreparedGovernanceAction",
      "const assertIrohaConnectWalletContext",
    );
    // The exact reviewed context, re-authorized for the reviewed operation.
    const revalidation = confirm.indexOf(
      [
        "await assertGovernanceWriteCapabilities(",
        "    {",
        "      toriiUrl: prepared.toriiUrl,",
        "      chainId: prepared.chainId,",
        "      networkPrefix: prepared.networkPrefix,",
        "      accountId: prepared.accountId,",
        "    },",
        "    governanceWriteActionFor(prepared.view.operation),",
        "  );",
      ].join("\n"),
    );
    expect(confirm.match(/assertGovernanceWriteCapabilities\(/gu)).toHaveLength(
      1,
    );
    const fingerprint = confirm.indexOf(
      "governanceCapabilitiesContractFingerprintV1(governanceCapabilities)",
    );
    const comparison = confirm.indexOf(
      "prepared.governanceCapabilitiesFingerprint",
    );
    const vaultAccess = confirm.indexOf("resolveSigningMaterial({");
    const signing = confirm.indexOf("signFirstReleaseAuthorityTransaction({");

    expect(revalidation).toBeGreaterThanOrEqual(0);
    expect(fingerprint).toBeGreaterThan(revalidation);
    expect(comparison).toBeGreaterThan(fingerprint);
    expect(vaultAccess).toBeGreaterThan(comparison);
    expect(signing).toBeGreaterThan(vaultAccess);

    const driftRejection = confirm.slice(comparison, vaultAccess);
    expect(driftRejection).toContain(
      "preparedGovernanceActions.delete(reviewId);",
    );
    expect(driftRejection).toContain(
      "Governance capabilities changed after review. Prepare the action again.",
    );
  });

  it("authorizes each write against its own operation and capability routes", () => {
    const gate = between(
      "const assertGovernanceWriteCapabilities",
      "const assertCurrentBondedGovernanceCitizen",
    );
    const endpointGate = gate.indexOf("assertWriteConnectionMatchesEndpoint({");
    const operation = gate.indexOf(
      "operation: GOVERNANCE_WRITE_ACTIONS[action].operation,",
    );
    const read = gate.indexOf("fetchGovernanceCapabilities(");
    const actionGate = gate.indexOf(
      "assertGovernanceWriteActionAuthorizedV1(capabilities, action);",
    );
    expect(endpointGate).toBeGreaterThanOrEqual(0);
    expect(operation).toBeGreaterThan(endpointGate);
    expect(read).toBeGreaterThan(operation);
    expect(actionGate).toBeGreaterThan(read);
    expect(gate.indexOf("return capabilities;")).toBeGreaterThan(actionGate);

    // The two implemented operations are the only actions there are.
    expect(between("const governanceWriteActionFor", "const assert")).toMatch(
      /operation === "register-citizen"\s*\? "register-citizen"\s*: "propose-validation-fee-policy";/u,
    );
    const prepare = between(
      "const prepareGovernanceDecodedAction",
      "const assertGovernanceExactKeys",
    );
    expect(prepare).toContain(
      "const action = governanceWriteActionFor(input.operation);",
    );
    expect(
      prepare.match(
        /operation: GOVERNANCE_WRITE_ACTIONS\[action\]\.operation,/gu,
      ),
    ).toHaveLength(1);
    expect(
      between(
        "const prepareGovernanceCitizenRegistrationAction",
        "const prepareGovernanceProposalAction",
      ),
    ).toMatch(
      /assertGovernanceWriteCapabilities\(\s*input,\s*"register-citizen",\s*\)/u,
    );
    expect(
      between(
        "const prepareGovernanceProposalAction",
        "const confirmPreparedGovernanceAction",
      ),
    ).toMatch(
      /assertGovernanceWriteCapabilities\(\s*input,\s*"propose-validation-fee-policy",\s*\)/u,
    );
    expect(
      between(
        "const confirmPreparedGovernanceAction",
        "const assertIrohaConnectWalletContext",
      ),
    ).toContain("governanceWriteActionFor(prepared.view.operation),");
  });

  it("cannot construct a retired ballot or enactment review", () => {
    const confirm = between(
      "const confirmPreparedGovernanceAction",
      "const assertIrohaConnectWalletContext",
    );
    const types = readFileSync(
      resolve(process.cwd(), "src/types/iroha.d.ts"),
      "utf8",
    );
    const prepareBoundary = preload.slice(
      preload.indexOf("const prepareGovernanceCitizenRegistrationAction"),
      preload.indexOf("const confirmPreparedGovernanceAction"),
    );

    for (const source of [prepareBoundary, confirm, types]) {
      expect(source).not.toMatch(
        /plain-ballot|parliament-ballot|enact-referendum|CastPlainBallot|CastParliamentBallot|EnactReferendum/u,
      );
    }
  });
});
