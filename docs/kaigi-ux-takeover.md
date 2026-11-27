# Kaigi UX takeover verification

Date: 2026-11-08 (Asia/Seoul)

This continues Claude's **Kaigi call setup UX**, including **Simplify wallet
creation onboarding**, **Declutter navigation and Settings**, **Make staking
amount-first**, and **Re-translate remaining Staking screen copy**. Existing
uncommitted work was retained. The original takeover did not change sibling
Iroha source. The subsequent explicit request to add SCCP/offline APIs adds
current read methods, types, tests, and docs in `../iroha/javascript/iroha_js`.

## Implemented and reviewed

- Kaigi opens with New meeting and Join with an invite link. Camera preview,
  guest preparation, invite sharing, in-call controls, and manual connection
  disclosures are retained from the inherited implementation.
- Pending media, invite lookups, WebRTC setup, and transaction replies cannot
  revive a canceled call or overwrite a different wallet/network context.
  Late camera and microphone tracks are stopped. Replacement previews are
  preserved. Pending host cleanup blocks starting another meeting. Incoming
  hash invites cannot replace a submitted create/join, active call, manual peer,
  or pending hangup; idle invite lookups still accept the newest link.
- Invite expiry updates while the preparation screen is open and is checked
  again before joining and before submitting the prepared answer.
- The narrow camera preview reserves space for controls and stays within its
  column, including when its content wraps.
- The inherited onboarding automatically saves after backup verification;
  encrypted backups are verified by reopening the saved ciphertext. Navigation
  and Settings use the simplified network hub. Staking starts with the amount
  and keeps validator selection behind Change.
- The linked translation task completed its 57 staking-specific corrections
  and 18 shared terminology corrections across 30 modern locales. The runtime
  catalogs contain 2,521 keys across 33 locale chunks.
- Account assets and transactions now use the current SDK collections and
  cursor pages with canonical authentication. Holdings retain distinct
  account/asset/scope identities; Send and Staking use global balances, matching
  their existing write contract. Signed bounded activity reads use current
  cursor queries and require block/movement coordinates. History navigation
  keeps a cursor back-stack and resets it when the wallet context changes.
- The local Electron smoke script follows the current navigation and checks
  Kaigi, staking, and the network hub. Its loopback fixture permits only GET
  reads and authenticated account-assets query POSTs; unexpected POSTs fail
  the request audit.
- The authorized SCCP SDK addition provides current typed public capability,
  registry, and recent-message APIs on `ToriiClient`; the browser client supports
  capability reads. Native account validation uses the Rust codec without a
  syntax-only fallback. The wallet binds capability bytes to the selected exact
  NetworkId before displaying route revisions and bounded activity pages. Reads
  have an eight-second deadline and bounded native transport; filters, refresh,
  and page cursors reset stale results. The route remains read-only and does not
  treat public metadata or `provable` as verified bridge evidence.
- Offline uses the current authenticated Kagemusha original-byte evidence reads.
  It does not restore the retired readiness contract or synthesize a balance,
  settlement verdict, device lifecycle, or payment operation.

- Subscription drafts and SoraCloud instruction decoding now receive the
  verified endpoint's network prefix. Current signing-context construction
  retains the exact NetworkId and a required prefix. Health probing represents
  an unavailable response explicitly as null.
- Native publication checks the exact current sibling commit, clean flag, and
  source hash before loading code. Tests use the wallet's verified native output;
  all npm test entrypoints prepare it first. Existing output is reused only
  after that same source, checksum, ABI, and SDK verification.
- Release and packaged-app provenance checks now require the current v4
  manifest, including the macOS SDK/compiler/linker build identity.

## Verification evidence

- [Inherited subtask checks](../output/kaigi-inherited-tests.log): 218 tests in
  16 files passed. At that point the sibling widget source was temporarily
  absent, so an isolated Vitest config omitted only its eager alias resolution.
  The actual SDK source/distribution gate remained enabled.
- [Normal-config Kaigi and publication checks](../output/kaigi-final-tests.log):
  69 tests in five files passed, including 42 Kaigi tests and 12 new lifecycle
  regressions, after the sibling widget source returned.
- [Final Kaigi lifecycle checks](../output/kaigi-invite-race-tests.log): 45
  tests passed, including delayed create/join and active-call invite replacement,
  plus the extended hangup-cleanup regression. Renderer typecheck and scoped
  lint passed after this change.
- [Browser fixture results](../output/kaigi-visual-results.json): current Kaigi
  source rendered at 375px and 1280px in light and dark themes. This fixture
  supplies public wallet/endpoint state, denies camera access, and makes no
  ledger writes. It is not evidence of a live two-party call.
- [Scoped lint](../output/kaigi-final-lint.log).
- [Full repository lint](../output/kaigi-final-repo-lint.log) passed with zero
  warnings. The edited-file whitespace check and smoke-script syntax check
  also passed.
- [Current account-read checks](../output/kaigi-account-read-tests.log): 114
  tests in eight files passed against sibling revision
  `2679d1035f48a79237bec8f03e516b5e167873da`, including empty continuation pages,
  cursor signing/navigation, account changes, and scoped-balance restrictions.
  [Account integration lint](../output/kaigi-account-lint.log) passed.
- [Current SDK typechecks](../output/kaigi-unavailable-typecheck.log): both
  renderer and Electron typechecking passed after removing unavailable SDK
  surfaces and updating current authentication/decoder contracts.
- [Unavailable-surface checks](../output/kaigi-unavailable-tests.log): 45 tests
  in five files passed, covering the request-free SCCP/Offline states,
  retired bridge boundary, style architecture, and all localization checks.
  [Scoped lint](../output/kaigi-unavailable-lint.log) and the live-gate script's
  syntax check passed.
- [Native publication and provenance checks](../output/kaigi-native-publication-tests.log):
  79 tests across four files passed, including stale clean builds, v3 rejection,
  malformed macOS identity, and preserving output on failed builds.
- [Network-bound instruction decoding checks](../output/kaigi-codec-boundary-tests.log):
  27 tests across two files passed.
- [Normal Electron bundles](../output/kaigi-final-bundles.log): main, preload,
  and renderer compile against that same revision. This is the bundling step,
  not a completed native build or installer qualification.

## Kaigi integration result before the API follow-up

The previous local integration blockers are resolved. The current sibling
revision is `2679d1035f48a79237bec8f03e516b5e167873da`. Its native module was built
from the current source, verified, and published into the wallet output without
modifying sibling source.

- [Full verification](../output/kaigi-complete-verify.log): `npm run verify`
  passes repository lint, both typechecks, and 1,013 tests in 107 files.
- [Complete build](../output/kaigi-complete-build.log): `npm run build` passes,
  including compiled source-revision binding and current native verification.
- [Written backup flow](../output/wallet-ux-verification/production-wallet-written-flow.json)
  and [encrypted backup flow](../output/wallet-ux-verification/production-wallet-encrypted-flow.json)
  use the real compiled Electron main/preload/renderer, current native
  cryptography, filesystem handlers, and OS secure vault. Both verify saved
  identity, restart, authenticated asset reads, Kaigi lobby guards, optional
  staking selection, and network hub navigation. The encrypted flow additionally
  verifies ciphertext-only export, saved-file re-read, exact import identity,
  and one-use import-token enforcement.
- The smoke runner waits for rendered recovery fields and fully exits its
  isolated Electron process group before restarting, preventing orphaned test
  network helpers from retaining stdio or the temporary profile lock.
- The actual desktop run caught a renderer-only session defect that Node tests
  had masked: current SDK account validation requires native access. Session
  derivation/admission now uses the synchronous preload boundary, and invalid
  identities fail before modifying session state. Regression tests cover
  unavailable browser-native access, hydration, prefix changes, failed saves,
  and retry. The 221 related UI tests pass with explicit native bridge fixtures.

Desktop screenshots are under `output/playwright/wallet-ux/`. The earlier
375px/1280px theme and accessibility checks remain valid; the subsequent
lifecycle and native-boundary edits do not change layout.

A live two-party Kaigi call, mutating live-network checks, signed installer
qualification, deployment, publication, and commits were not part of these
local verification runs.

## SCCP and offline API follow-up

The subsequent explicit API request is complete. See [current API contracts and
verification](./sccp-offline-apis.md): 1,035 wallet tests, 21 SDK tests, production
build, and both real Electron flows pass against clean merged Iroha revision
`9f360917981968ddbfbabb4b53ad97ec0596d2a4`. The old unavailable-state results above
are historical; SCCP now displays typed read-only metadata, and Offline retrieves
and exports authenticated original evidence bytes for independent verification.
