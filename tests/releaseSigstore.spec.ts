import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (path: string): string =>
  readFileSync(resolve(process.cwd(), path), "utf8");

describe("release Sigstore boundary", () => {
  const workflow = source(".github/workflows/release.yml");
  const releaseGuide = source("RELEASE.md");
  const tairaApiGate = source("scripts/e2e/taira-api-smoke.mjs");

  it("grants OIDC only to the draft-release job and signs every release blob", () => {
    expect(workflow).toContain("permissions:\n  contents: read");

    const draftJob = workflow.slice(workflow.indexOf("  publish:"));
    expect(draftJob).toContain("contents: write");
    expect(draftJob).toContain("id-token: write");
    expect(draftJob).toContain(
      "sigstore/cosign-installer@6f9f17788090df1f26f669e9d70d6ae9567deba6",
    );
    expect(draftJob).toContain("cosign sign-blob");
    expect(draftJob).toContain('--bundle "$file.sigstore.json"');
    expect(draftJob).toContain("! -name '*.sigstore.json'");
    expect(draftJob).toContain("! -name 'SHA256SUMS.txt'");
    expect(draftJob).toContain("https://token.actions.githubusercontent.com");
    expect(draftJob).toContain(
      '--certificate-github-workflow-ref "$GITHUB_REF"',
    );
    expect(draftJob).toContain(
      '--certificate-github-workflow-repository "$GITHUB_REPOSITORY"',
    );
    expect(draftJob).toContain(
      '--certificate-github-workflow-sha "$GITHUB_SHA"',
    );

    const actionRefs = Array.from(
      workflow.matchAll(/^\s+uses:\s+\S+@([^\s#]+)/gm),
      (match) => match[1],
    );
    expect(actionRefs.length).toBeGreaterThan(0);
    expect(actionRefs.every((ref) => /^[0-9a-f]{40}$/.test(ref))).toBe(true);
  });

  it("binds signing to the exact tag and verifies before bundle upload", () => {
    expect(workflow).toContain('expected_ref="refs/tags/$RELEASE_TAG"');
    expect(workflow).toContain(
      'SIGSTORE_CERTIFICATE_IDENTITY: "https://github.com/${{ github.workflow_ref }}"',
    );

    const draftUpload = workflow.indexOf(
      "- name: Upload draft distributables and checksums",
    );
    const sign = workflow.indexOf(
      "- name: Sign release artifacts with GitHub OIDC",
    );
    const verify = workflow.indexOf("- name: Verify every Sigstore bundle");
    const bundleUpload = workflow.indexOf("- name: Upload Sigstore bundles");
    const inventory = workflow.indexOf(
      "- name: Verify exact draft inventory and unpublished state",
    );

    expect(draftUpload).toBeGreaterThanOrEqual(0);
    expect(sign).toBeGreaterThan(draftUpload);
    expect(verify).toBeGreaterThan(sign);
    expect(bundleUpload).toBeGreaterThan(verify);
    expect(inventory).toBeGreaterThan(bundleUpload);
    expect(workflow).not.toContain("--draft=false");
  });

  it("requires an exact IROHA_REF and verifies the signed wallet tag and commit", () => {
    expect(workflow).toContain(
      "IROHA_REF: ${{ github.event_name == 'workflow_dispatch' && github.event.inputs.iroha_ref || vars.IROHA_REF }}",
    );
    expect(workflow).not.toContain("vars.IROHA_REF || 'main'");
    expect(workflow).not.toContain('default: "main"');
    expect(workflow).toContain('"$IROHA_REF" =~ ^[0-9a-f]{40}$');
    expect(workflow).toContain('GITHUB_REF_PROTECTED" != "true"');
    expect(workflow).toContain("Release tag $RELEASE_TAG must be protected.");
    expect(workflow).toContain(
      'expected_workflow_ref="$GITHUB_REPOSITORY/.github/workflows/release.yml@$expected_ref"',
    );
    expect(workflow).toContain(
      'test "$(git -C iroha-demo-javascript cat-file -t "refs/tags/$RELEASE_TAG")" = tag',
    );
    expect(workflow).toContain(
      'gh api "repos/$GITHUB_REPOSITORY/git/tags/$tag_object_sha"',
    );
    expect(workflow).toContain(
      'gh api "repos/$GITHUB_REPOSITORY/commits/$wallet_sha"',
    );
    expect(workflow).toContain(
      'gh api "repos/hyperledger-iroha/iroha/commits/$iroha_sha"',
    );
    expect(workflow).toContain(
      'test "$(jq -r .verification.verified <<<"$tag_json")" = true',
    );
    expect(workflow).toContain(
      'test "$(jq -r .verification.reason <<<"$tag_json")" = valid',
    );
    expect(workflow).toContain(
      'test "$(jq -r .commit.verification.verified <<<"$wallet_json")" = true',
    );
    expect(workflow).toContain(
      'test "$(jq -r .commit.verification.reason <<<"$wallet_json")" = valid',
    );
  });

  it("binds the exact upstream commit closure and requires its valid signature", () => {
    expect(workflow).toContain("git -C iroha rev-list --parents -n 1 HEAD");
    expect(workflow).toContain(`jq -Rc 'split(" ") | map(select(length > 0))'`);
    expect(workflow).toContain(
      'test "$(jq -r .sha <<<"$iroha_json")" = "$iroha_sha"',
    );
    expect(workflow).toContain(
      'test "$(jq -r .commit.tree.sha <<<"$iroha_json")" = "$iroha_tree"',
    );
    expect(workflow).toContain(
      'test "$(jq -c \'[.parents[].sha]\' <<<"$iroha_json")" = "$iroha_parents"',
    );
    expect(workflow).toContain(
      'iroha_signature_verified="$(jq -r .commit.verification.verified <<<"$iroha_json")"',
    );
    expect(workflow).toContain(
      'iroha_signature_reason="$(jq -r .commit.verification.reason <<<"$iroha_json")"',
    );
    expect(workflow).toContain('test "$iroha_signature_verified" = true');
    expect(workflow).toContain('test "$iroha_signature_reason" = valid');
    expect(workflow).toContain(
      "git -C iroha ls-files --error-unmatch Cargo.lock",
    );
    expect(workflow).toContain(
      "git -C iroha ls-files --error-unmatch javascript/iroha_js/package-lock.json",
    );
    expect(workflow).toContain("scripts/iroha-sdk-current.mjs");
    expect(workflow).not.toContain("git apply");
    expect(workflow).not.toContain("REVIEWED_IROHA_");
    expect(workflow).not.toContain("resources/release/");
    expect(workflow).not.toContain("install-iroha-js-release");
    expect(workflow).not.toContain("iroha-js-release-source");
    expect(workflow).not.toContain("verify-iroha-js-release");
  });

  it("binds the current direct-sibling source identities into signed metadata", () => {
    expect(workflow).toContain('"sora.wallet.release-source.v3"');
    expect(workflow).not.toContain('"sora.wallet.release-source.v1"');
    expect(workflow).not.toContain('"sora.wallet.release-source.v2"');
    expect(workflow).toContain("SOURCE-IDENTITY.json");
    expect(workflow).toContain(
      "IROHA_COMMIT_SHA: ${{ needs.preflight.outputs.iroha_sha }}",
    );
    expect(workflow).toContain(
      "RELEASE_TAG_OBJECT_SHA: ${{ needs.preflight.outputs.tag_object_sha }}",
    );
    expect(workflow).toContain(
      "WALLET_COMMIT_SHA: ${{ needs.preflight.outputs.wallet_sha }}",
    );
    expect(workflow).toContain("parent_commits: $iroha_parent_shas");
    expect(workflow).toContain("tree: $iroha_tree_sha");
    expect(workflow).toContain("javascript_tree: $iroha_js_tree_sha");
    expect(workflow).toContain("commit_signature:");
    expect(workflow).toContain("verified: $iroha_signature_verified");
    expect(workflow).toContain("reason: $iroha_signature_reason");
    expect(workflow).toContain("sha256: $cargo_lock_sha256");
    expect(workflow).toContain("size_bytes: $cargo_lock_size");
    expect(workflow).toContain("source_tree_clean: true");
    expect(workflow).toContain('sdk_policy: "current-direct-sibling-v1"');

    const identity = workflow.indexOf(
      "- name: Write immutable source identity",
    );
    const checksum = workflow.indexOf("- name: Create checksum manifest");
    const signing = workflow.indexOf(
      "- name: Sign release artifacts with GitHub OIDC",
    );
    expect(identity).toBeGreaterThanOrEqual(0);
    expect(checksum).toBeGreaterThan(identity);
    expect(signing).toBeGreaterThan(checksum);
  });

  it("blocks platform builds on the deployed current API and exact artifact matrix", () => {
    expect(workflow).toContain("HAS_TAIRA_API_CREDENTIALS");
    expect(workflow).toContain("secrets.TAIRA_E2E_ACCOUNT_ID");
    expect(workflow).toContain("secrets.TAIRA_E2E_PRIVATE_KEY_HEX");
    expect(workflow).toContain("run: npm run verify:live:taira");
    expect(workflow).toContain(
      'node scripts/collect-release-artifacts.mjs --platform "${{ matrix.platform }}" --arch "${{ matrix.arch }}"',
    );
    expect(workflow).toContain('"SORA-Wallet-${version}-mac-arm64.dmg"');
    expect(workflow).toContain('"SORA-Wallet-${version}-linux-x64.rpm"');
    expect(tairaApiGate).toContain('"GET /v1/kaigi/calls/{call_id}"');
    expect(tairaApiGate).toContain('"GET /v1/kaigi/calls/{call_id}/signals"');
    expect(tairaApiGate).toContain('"GET /v1/vpn/receipts"');
    expect(tairaApiGate).toContain('"POST /v1/connect/session"');
  });

  it("documents verification without conflating provenance and OS signing", () => {
    expect(releaseGuide).toContain("## Artifact provenance");
    expect(releaseGuide).toContain("cosign verify-blob");
    expect(releaseGuide).toContain("<filename>.sigstore.json");
    expect(releaseGuide).toContain(
      "Sigstore provenance does not replace Apple or",
    );
    expect(releaseGuide).toContain("Windows platform signing.");
    expect(releaseGuide).toContain("## Production signing");
    expect(releaseGuide).toContain("MAC_CERTIFICATE_P12_BASE64");
    expect(releaseGuide).toContain("WIN_CSC_LINK");
    expect(releaseGuide).toContain("sora.wallet.release-source.v3");
    expect(releaseGuide).toContain("SOURCE-IDENTITY.json");
    expect(releaseGuide).toMatch(
      /current\s+`javascript\/iroha_js` tree directly/,
    );
    expect(releaseGuide).toContain("does not install a cached SDK");
    expect(releaseGuide).toContain(
      "must report a valid verified GitHub signature",
    );
    expect(releaseGuide).toContain("Create a signed annotated wallet tag");
    expect(releaseGuide).toContain("exact `IROHA_REF`");
    expect(releaseGuide).toMatch(
      /Never reuse a release tag with a different wallet or\s+Iroha source\./,
    );
  });
});
