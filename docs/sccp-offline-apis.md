# Current SCCP and offline read APIs

The 2026-11-08 follow-up request adds SDK reads for existing current Torii contracts
and connects them to the wallet. Source changes are limited to the sibling
`javascript/iroha_js` SDK; no Torii server or Rust contract was changed.

## SCCP

| SDK method | Current route | Response bound |
| --- | --- | --- |
| `getSccpCapabilitiesV1` | `GET /v1/sccp/capabilities` | 256 KiB |
| `getSccpRegistryV1` | `GET /v1/sccp/registry` | 4 MiB |
| `listSccpRecentMessagesV1` | `GET /v1/sccp/messages/recent` | 1 MiB, 50 entries |

These public reads omit configured account, API, operator, and cookie credentials.
They validate current native JSON without renaming wire fields, coercing shapes,
or losing large integers. Query filters use current external profile keys and
native direction-specific cursors. Registry/message account literals require the
native I105 codec. The browser client exposes capabilities only.

The wallet's `getSccpSnapshot` checks capability NetworkId bytes against the exact
selected NetworkId before fetching registry and messages. Its buffering transport
is bounded and all three requests share an eight-second deadline. The UI shows
route revisions and inbound/outbound messages, with filters and next-page cursors.
Public metadata and `provable` do not establish proof validity or write authority.

## Offline evidence

The Node `ToriiClient` implements five current private Kagemusha reads:

| Method suffix after `getKagemushaWallet` | Selection and path suffix | Response bound |
| --- | --- | --- |
| `LoadIssuanceOriginalV1` | `loads/{request}` | 64 KiB |
| `LoadFinalityOriginalV1` | `loads/{request}/finality` | 256 KiB |
| `LoadEpochOriginalV1` | `loads/{request}/epochs/{boundary}` | 256 KiB |
| `LedgerFinalityOriginalV1` | `ledger/{entrypoint}/finality` | 1,327,104 bytes |
| `LedgerEpochOriginalV1` | `ledger/{entrypoint}/epochs/{boundary}` | 256 KiB |

Every suffix is below `/v1/kagemusha/{scheme}/wallets/{wallet}/`. Selectors are exact
nonzero lowercase 32-byte hex; ledger entrypoints also require the Iroha hash marker.
Epoch boundaries are canonical decimal u64 strings of at least 2. The client requires
an HTTPS root, immutable `LocalSigningContext`, and explicit canonical I105 account
authentication bound to that context's exact NetworkId and address prefix.

Reads send one canonical signed GET, with no redirects, replay, inherited credentials,
or cache. They reject compressed/non-Norito responses, empty/oversize bodies, mismatched
content lengths, redirects, and changed response URLs. One deadline covers headers
and body. HTTP absence and errors propagate; no empty evidence or settled state is
invented.

The return value preserves selection, caller identity, NetworkId, and original bytes.
These are **unverified originals**. HTTP success does not prove issuance, offline balance,
admission, or settlement. Independent native verification remains necessary before use.

The wallet's `getOfflineWalletOriginal` resolves Ed25519 authentication from the secure
vault and clears the private-key buffer after each operation. The Node transport bounds
bytes during download. The UI retrieves only on explicit request, discards replies after
context/selector changes, and can save the unchanged `.norito` bytes. Neither selectors
nor evidence are persisted in renderer storage. No readiness fallback, device lifecycle,
proof synthesis, or payment mutation is introduced.

## Verification

Completed against clean Iroha revision `9f360917981968ddbfbabb4b53ad97ec0596d2a4`.
The SDK additions were committed externally as `7664837bdb` and included in that
merge. The native binding was rebuilt from the exact merged source, then passed
v4 provenance, source, checksum, ABI, and SDK-loader verification. Its source-tree
SHA-256 is `27fc810b105e034c76110a31fdef34153618c0c903cab5ba0eb4c84f25eda0af`.

- [Complete wallet verification](../output/sccp-offline-complete-verify.log):
  repository lint, both typechecks, and **1,035 tests in 109 files passed**.
- [SDK transport tests](../output/sccp-offline-sdk-native-merged-tests.log):
  **21 passed**, including exact-network canonical signatures, strict schemas,
  lossless integers, bounded bodies, malformed originals, cancellation, and
  credential-free SCCP requests. SDK declarations and scoped lint also passed.
- [Production build](../output/sccp-offline-complete-build.log): passed, including
  compiled revision binding and current native verification.
- [Written backup flow](../output/wallet-ux-verification/production-wallet-written-flow.json):
  **15 checks passed**; [encrypted backup flow](../output/wallet-ux-verification/production-wallet-encrypted-flow.json):
  **19 checks passed**. Both use the real compiled Electron application, native
  signing, OS vault, file handlers, and restart. Each also performs all eight
  API reads over a local HTTPS fixture with certificate verification enabled:
  three public SCCP reads without credentials and five vault-authenticated
  offline reads preserving original typed bytes across preload. No page errors.
- [Offline visuals](../output/offline-visual-results.json) and
  [SCCP visuals](../output/sccp-visual-results.json): all eight 375px/1280px,
  light/dark cases passed with zero axe violations, page errors, or horizontal
  overflow. The offline export retained the exact fixture bytes.

The live read-only gate was updated to cover SCCP, but no live-network gate or
mutating live transaction was run. Offline originals remain unverified evidence;
these checks do not assert proof validity, settlement, or payment readiness.
