# SORA Cars settlement signing: wallet acceptance, November 25–26, 2026

**Historical experiment.** The commands, fixture paths and results below apply to
wallet commit `622e183d309f2dee0c8079910f002d3c10207f32`. The first-release
wallet uses the current sibling SDK and refuses SORA Cars settlement signing.

**The wallet reviews, approves and refuses the SORA Cars game's 2,720,281-byte settlement request correctly with the reviewed SDK `387dcd29`, but that SDK cannot yet be installed through the wallet's normal path.** On the final pair (wallet `622e183`, SDK `387dcd29`) the saved capture passes all 15 checks, the retained SORA Cars capture passes all 15, and all eight end-to-end cases against the game's own client reach their expected outcomes. Two independent reviews found no payload whose reviewed terms differ from what the ledger would execute; one SDK defect and four wallet wording errors they found are fixed. The reviewed SDK fails the wallet's native-binding gates, so it runs only in the Node-side checker and harness, never in a wallet build. With the maintained SDK the wallet refuses every settlement before consent. Each full inspection takes 9–11 s of synchronous CPU, during which the window does not respond.

All runs were local, on the fixture network `hash:97104D6D…B595#D2D3`. No release endpoint, funded account or ledger submission was involved, and the packaged app still write-authorizes only the TAIRA and Minamoto release origins.

## Builds

| Component | Revision | Notes |
| --- | --- | --- |
| Wallet, final code | `622e183d309f2dee0c8079910f002d3c10207f32` (signed) | Adds `7bc6a9d`, `042a78c` and `622e183` to the November 25 candidates. The product change is in `electron/connectTransactionReview.ts` only; the rest is tests and the acceptance harness. |
| Wallet, November 25 product code | `c60bd1218a40205244181c707914ef7b2bf4c0ec` (signed) | Used by the earlier saved-capture runs. |
| Wallet, preserved-run head | `5e95785c712c14a90ccb2dc365b39dbdbf0d1962` (signed) | Produced the preserved November 26 report. |
| Reviewed SDK | `387dcd291c369359c80bda2d93804ea9d9c73d51` on `claude/game-settlement-review-sdk-20261125` (signed, local, unpublished) | Bounds `ConstVec<u8>` counts on top of `70726d9b`, which added `inspectGameSettlementTransactionPayloadV1` on signed `7667e62b`. Clean `npm ci` and `build:dist`; `dist` matches `src`. Native addon SHA-256 `3a58caf0…4be5`, a clean debug build of `c076bbd3`; native sources are identical at `387dcd29`. |
| Maintained SDK | `a348b41b1e8e6bf6ce0af63d4f6c2eb0059a2948` (`iroha-sdk-poc`, on `optimizations`) | The wallet's normal development SDK, selected by `.env.local`. No admission intent and no settlement inspector. |
| Game | `04e0ff727bb4b3db17cc58badb671b5017965f7e` (signed), SDK `7667e62b` | Equivalent for settlement to shared master `be031bc6`: all 229 vendored SDK files there are blob-identical to `7667e62b`, and `src/` differs only in rendering (`src/game/three/*`, `src/poc/painted-sky.ts`). |
| Runtime | Node 26.13.1, npm 11.20.0, Playwright 1.58.2 with the cached Chrome for Testing headless shell build 1243 (Chromium 153.0.8010.12) | Host load average 300–950 throughout, so wall times are not representative. |

## Preserved November 26 report

The eight-case report at `.iroha-port-worktrees/wallet-candidate-c60bd12-b-successor/output/e2e/sora-cars-connect/2026-11-26T08-56-34-481Z/report.json` is unchanged (151,109 bytes, SHA-256 `7508fde2cf8db316f4b52cb55dc98e5939e6bb22b7be137bd0a87f6670ac958b`). All 35 recorded hashes verify:

- The 13 wallet source digests equal the blobs at `5e95785`, and the producing worktree is still at `5e95785` and clean.
- The fixture manifest (`56ad6101…79fb`) and decompressed payload (`d1f381b7…bbb2`) equal the committed fixture, and the game rebuilt the payload byte for byte.
- The wallet SDK (`70726d9b`), game (`04e0ff72`) and game SDK (`7667e62b`) checkouts are still at those commits and clean. The game's native binding still hashes to `3a58caf0…4be5`.
- The `c60bd121` build artifacts this draft cited still hash to `cf61b932…23aa`, `bb520aa2…ccadb` and `f3224c3a…16bf`.

Seven of its eight cases reached their expected outcomes, including a signature the game verified (transaction `d96ec20f…cd75`). **Its wrong-network case did not test the wallet.** The harness checked the game's transport against the foreign NetworkId, so the game's own `checkWalletTransactionTransport` refused the request ("Endpoint network identity differs from this release") before the wallet saw it. `RaceChainClient` checks transport against its own pinned network; `042a78c` makes the harness do the same, and the final run below sends that request to the wallet. The verification and a path-free summary are in `docs/evidence/sora-cars-settlement-20261126/preserved-report-*.json`.

## Independent review of the SDK inspector

Two reviewers read the inspector at `70726d9b` independently and read-only, against the Rust data model and executor at its parent `7667e62b`: Codex Astra 6.2 (ultra reasoning) and Claude Fable 5.2 (xhigh effort). Neither found a payload the inspector accepts whose reviewed terms differ from what the ledger would execute. Both found the layouts, the order of checks, the canonical re-encoding and the frozen output correct. Codex then re-reviewed the fixes, which led to `622e183` and the final SDK bound. The reports and briefs are in `docs/evidence/sora-cars-settlement-20261126/`.

| Finding | Source | Disposition |
| --- | --- | --- |
| `decodeConstVecU8Value` passed a wire-supplied count, up to 2^53−1, to `Buffer.allocUnsafe` before checking that the field could hold it. Game input keys and replay-evidence signatures reach it. | Codex; confirmed by reading and by a test that fails on `70726d9b` | **Fixed in SDK `387dcd29`.** The count is bounded by the remaining bytes (two per element compact, nine fixed) before allocation. 464 related SDK tests pass, including the full-size capture. |
| "Payout recipients" always named the winning slots. The executor refunds every participant when no slot wins, gives a sole winner every staked item, returns staked items to their stakers on a tie, pays nothing from a session without a pool, and leaves an award it cannot pay as a claim. | Codex; confirmed in `game.rs` and `game_items.rs` | **Fixed in wallet `7bc6a9d` and `622e183`.** |
| An empty charge-limit list read "No maximum bound". Admission requires a signed limit for every fee it computes. | Codex; confirmed in `executor.rs` `validate_signed_charge_limits` | **Fixed in `7bc6a9d`.** Reads "None signed"; the execution corridor stays closed. |
| The wallet refused the SDK's `pipelineGas` kind and fees above 77 integer digits; with two limits, "Maximum fee" showed only the first cap. | Codex | **Fixed in `7bc6a9d` and `622e183`.** One limit per kind, `nexus` first, mantissa below 2^511; each cap names its charge. |
| The dialog showed the TTL but not its start, and the SDK accepts `u64::MAX` times. | Codex, Fable | **Fixed in `7bc6a9d` and `622e183`.** "Created" and an inclusive "Admission deadline", or raw milliseconds beyond the Date range. |
| One inspection costs about 9–11 s of CPU and peaks near 500–800 MB; the wallet inspects twice. Linear; no super-linear path. | Both; measured | Recorded under [UI responsiveness](#ui-responsiveness). Not changed. |
| The manifest and admission commitments, the profile and the nested race result are the payload's own claims. They are not recomputed from the embedded bodies as the native verifier does. | Both | **Open, SDK follow-up.** The ledger rejects every such contradiction, so nothing executes with terms other than those shown. A user could still approve, and pay the rejection fee for, a settlement that cannot succeed. |
| A zero fee asset id passes JS but not Rust's UUIDv4 check; a bidirectional control character passes the SDK's sponsor name check. | Codex | Open. The ledger rejects both, and the wallet's display check already refuses bidirectional and control characters. |
| The full-size capture test is opt-in, the default SDK suite never takes the over-1 MiB branch, and most SDK refusal tests assert no error code. | Fable | Open, SDK follow-up. The wallet's gates and acceptance matrix exercise the full-size path and assert refusal reasons. |

## Saved-capture and retained-capture gates

`npm run verify:sora-cars-settlement` drives the captured unsigned settlement (2,719,809 bytes, payload hash `c73e3eba…d909`) through the production renderer admission, codec, review and `IrohaConnectBoundary`, with the public test seed `0x0b` as the paired identity. With the committed fixture it first re-derives the 2,720,281-byte relayed frame and requires Torii's recorded egress SHA-256 `f871d5d6…884f`. Given the SORA Cars evidence manifest (`wallet-capture.json`, SHA-256 `73393be4…50c3`) it uses the captured frame itself.

Final pair, wallet `622e183` with SDK `387dcd29`:

| Check | Committed fixture | Retained SORA Cars capture |
| --- | --- | --- |
| openingFrame, request frame derivation, requestFrame, envelope decryption | Passed | Passed (captured frame) |
| genericFrameCeiling (refused at 512 KiB), execution-corridor renderer admission | Passed | Passed |
| typedSettlementReview: all seven terms displayed | Passed | Passed |
| mismatchedAuthority, mismatchedNetwork | Passed | Passed |
| Approved: signs `c73e3eba…d909`, signature verifies under the `0x0b` key | Passed | Passed |
| Rejected: `USER_REJECTED`, no signature | Passed | Passed |
| One byte changed: `INVALID_TRANSACTION` before consent | Passed | Passed |
| Session on another network (`0466DA18…`): refused, "NetworkId is not this session's" | Passed | Passed |
| Session paired to another account (seed `0x0c`): refused, "authority is not the paired account" | Passed | Passed |
| 4,194,777-byte frame, one byte over the corridor: refused before decoding | Passed | Passed |

All 15 checks passed in both. Results: `qualify-fixture-622e183-387dcd29.json` and `qualify-retained-capture-622e183-387dcd29.json`. With the maintained SDK the codec, corridor, changed-payload and oversize checks pass and every typed review check fails by refusal, as intended (November 25 run, result SHA-256 `99fc94a1…0baf`).

## Local end-to-end acceptance with the game

`scripts/e2e/sora-cars-connect-acceptance.mjs` pairs the game's own Connect client (game `04e0ff72`, SDK `7667e62b`) with the wallet's production renderer in Chromium through a loopback relay, then sends real requests built by the game. Final run `2026-11-27T00-28-08-561Z`, 00:28–01:17 UTC on November 27 (13:28–14:17 November 26 in Niue). Wallet `622e183` and SDK `387dcd29`, both clean. Report: 172,170 bytes, SHA-256 `071efc9a1537b99bab3420b96ec43dbeadcb02c2d5fa371740d1e54066856859`, kept git-ignored under `output/e2e/sora-cars-connect/` with a path-free summary in `acceptance-622e183-387dcd29-summary.json`. No renderer console errors and no unavailable bridge calls.

| Case | Request the wallet received | Outcome |
| --- | --- | --- |
| Pairing | The game's `RaceChainClient` | Connection dialog approved; the game accepted the approval. |
| Ordinary game transaction | 844-byte frame (`StartGameSessionV1`, `QueuePlanSynced`) | Refused before consent: `INVALID_TRANSACTION`, "admissionIntent must be TransactionAdmissionIntent::Ordinary". The wallet has no typed review for ordinary game transactions. |
| Settlement, approved | 2,720,281-byte frame | Shown in the normal modal with all seven terms, approved in the renderer and in the recorded native confirmation. The game verified the Ed25519 signature over payload hash `bbea7760…b995` and finalized transaction `264e60dc…2855`. |
| Settlement, rejected | 2,720,281-byte frame | Shown, then rejected: `USER_REJECTED`, no signature. |
| Changed outcome | 2,720,280-byte frame, one winning slot removed | Refused before consent: "settlement outcome differs from its statement commitment". |
| Wrong network | 2,720,281-byte frame for `hash:0466DA18…` | **Reached the wallet** and was refused before consent: "NetworkId is not this session's". |
| Wrong account | 2,720,281-byte frame with authority seed `0x0c` | Refused before consent: "authority is not the paired account". |
| Oversize | 4,194,777-byte ciphertext frame | Refused by the renderer before any bridge call ("relay frames must contain 1..4194776 bytes"); the socket closed. |

Each refusal case now asserts `INVALID_TRANSACTION` with the reason for the check it targets, so a refusal for some other reason would fail it. The approved and rejected settlements displayed these terms, matching the capture manifest:

| Term | Displayed |
| --- | --- |
| Game session | `hash:CF969B09…0597#68BC` |
| Execution profile | `hash:D0061F99…3B87#A48A` |
| Outcome commitment | `game384:B5809037…D2EC` |
| Winning slots | 0, 1 |
| Fee payer | The paired disposable account |
| Fee asset | `744SHRoY9Z4T8PBbqLay2nJwVv5K` |
| Maximum fee | 0.25 |

The native confirmation also carried the review digest, the award rule ("Slots 0, 1 split the pool, if the session holds one…"), the fee charge kind, the creation time, the inclusive admission deadline, the admission intent, both commitments and the 2,718,775-byte proof size.

## UI responsiveness

`processIrohaConnectFrame` and the review inside `approveIrohaConnectRequest` are synchronous in preload, which runs on the renderer's main thread. While a full settlement inspection runs, the wallet window cannot repaint or take input. The harness measured each inspection in process CPU time, which is close to idle-machine wall time. Wall time on this host was 20–25 times longer.

| Inspection, final pair | Process CPU | Wall, load 300–950 |
| --- | --- | --- |
| Settlement admission (approved case) | 10.8 s | 251.5 s |
| Settlement re-inspection at approval | 9.5 s | 197.1 s |
| Settlement admission (rejected case) | 8.8 s | 104.2 s |
| Changed outcome, refused mid-inspection | 2.6 s | 31.9 s |
| Wrong network or account, refused at the identity check | under 0.01 s | under 0.3 s |
| Standalone SDK inspection, three runs (`inspection-timing-387dcd29.json`) | 8.6–9.7 s, peak RSS 485 MB | 202–234 s |

The harness renderer recorded one main-thread long task for each admission: 255.9 s, 106.9 s and 34.4 s, while the synchronous bridge call held the thread. In the harness the approval call is asynchronous and the review runs in a separate Node process, so the harness renderer did not freeze at approval. In the app it does, for about the re-inspection's CPU time. Even the identity refusals stalled the harness renderer for about 3 s, because decrypting and passing a 2.7 MB frame is itself synchronous.

On an idle machine, expect the window to stop responding for roughly 9–11 s when a settlement arrives and again for roughly 9–10 s after approval. That is about 20 s of the request's 120 s TTL before counting the game's own build time and the user's reading time. On this loaded host the game built the payload at 00:34:34Z and the wallet returned its signature at 00:49:41Z, after the inclusive admission deadline of 00:36:34Z. The ledger would have refused that transaction as expired. Moving the inspection off the renderer thread, and making the SDK cheaper (Fable's report names the per-byte costs), are follow-ups.

## What the evidence does and does not cover

These are separate questions. Passing the acceptance matrix answers only the first.

**Harness seams.** The end-to-end run replaces two production pieces and nothing else:

- *Fixture endpoint.* `window.iroha.inspectEndpoint` and the boundary's `assertContext` accept exactly the loopback relay and the fixture network. In the app, endpoint inspection derives the NetworkId from two public sources on a release origin, and preload's write gate refuses any other origin. The loopback relay passes Torii-layout frames through unchanged. It does not reproduce Torii's decode and re-encode, its approval verification or its buffering limits.
- *Native dialog.* `authorize` records the exact confirmation object the main process would turn into its native dialog, checks it with the main process's own guard (`isIrohaConnectConfirmation`), and answers from the case plan. The report keeps the dialog lines. No native dialog was opened, and signing used a disposable in-memory Ed25519 key instead of the OS vault.

The renderer (`src/`) clicked through its normal buttons, preload's IPC validation, `IrohaConnectBoundary`, the transaction review and the SDK are production code.

**Packaged origin policy.** Unchanged. The packaged app write-authorizes only the exact TAIRA and Minamoto release origins and cannot pair with the fixture network. None of these results came from a packaged build. Nothing here shows that a release endpoint relays a 2.7 MB frame to a packaged wallet.

**Node tariff dependency.** Signing is not settling. At the game SDK's Rust parent `7667e62b` the calibrated tariff catalog is empty. `compiled_execution_proof_tariff_v1` returns `MissingTariff` for every profile (`crates/iroha_core/src/execution_proofs/metering.rs`), and `SettleGameSessionV1::execute` requires that tariff before verification or payout (`crates/iroha_core/src/smartcontracts/isi/game.rs`). Gas metering charges only a bounded rejection cost for the instruction (`crates/iroha_core/src/gas.rs`). Core charges fees for transactions rejected during execution unless the rejection is an internal error (`charge_rejected_overlay_fees` in `crates/iroha_core/src/block.rs`). On such a node, a settlement this wallet signs can cost up to its signed maximum fee and settle nothing. The SORA Cars evidence reports the same refusal on the signed validator `371f95f6`; it was not re-tested here.

**SDK lineage and installation.** The inspector exists only on the game SDK lineage, forked from `optimizations` on September 8. Current `optimizations` rejects `admission_intent` as a retired payload key (`crates/iroha_data_model/src/transaction/signed_model_tests.rs`), so the `QueuePlanSynced` layout this inspector reviews cannot land there unchanged. That lineage also predates two wallet install gates, so the reviewed SDK cannot be pinned through the wallet's normal clean-install path:

- `npm ci` with `IROHA_JS_SDK_ROOT` selecting `387dcd29` fails in postinstall. The SDK's native manifest has no `macos_build` provenance, which the wallet has required since `0829829` (October 13).
- The rebuild postinstall then attempts fails, because the game-lineage `build-native.mjs` requires `RUSTC_BOOTSTRAP=1` and the wallet's `scripts/build-iroha-native.mjs` deliberately forbids it.
- The Electron loader applies the same provenance (`electron/irohaJsNativeProvenance.ts`), so no wallet build, development or packaged, can load this SDK.

The checker and harness select it with `IROHA_JS_SDK_ROOT` and use only its JavaScript paths in Node. The wallet's own normal install, with the maintained SDK, is unaffected. Choosing one protocol lineage for the game, the validator, the SDK and the wallet is an open decision for SORA Cars and Iroha.

## Clean install and checks

The normal suite, typecheck, lint and build ran against wallet `622e183` with the maintained SDK `a348b41b`, the wallet's normal development pair. The settlement-specific specs also ran with the reviewed SDK.

| Check | Where | Result |
| --- | --- | --- |
| `npm ci`, maintained SDK | This checkout, and a fresh sibling worktree at `622e183` | Passed: 903 packages, postinstall verified the native pair |
| `npm ci`, reviewed SDK `387dcd29` | This checkout | **Failed in postinstall**, for the provenance and `RUSTC_BOOTSTRAP` reasons above |
| The two November 25 failures | This checkout, beside `../iroha` | `endpointInspector` passed; its fixture exists here. The `walletView` faucet-modal test is timing-dependent: it failed one of two isolated runs here and one of two on untouched `master` `dde2629`, and passed in the full run. |
| Unit suite | Sibling worktree at `622e183` | 2,073 passed, 12 failed, 6 opt-in skipped, in 51 minutes. All 12 failures were timeouts: 11 at Vitest's 5 s default and one at its own 15 s. Those 12 files then passed 173 of 173 with `--testTimeout=120000`. |
| Settlement specs with the reviewed SDK | This checkout | 138 passed and 1 skipped; one 5 s timeout (the frame-corridor test took 12–17 s), which passed 15 of 15 with a raised timeout |
| Typecheck, renderer and Electron | Sibling worktree | Passed |
| Lint | This checkout at `042a78c`; sibling worktree at `622e183` | Passed |
| Production build | Sibling worktree | Passed and verified 17 first-release runtime files. `dist/main/index.cjs` `cf61b932…23aa` and `dist/renderer/index.html` `f3224c3a…16bf` are unchanged from `c60bd121`; `dist/preload/preload.mjs` is now `3aeb1233…fc48`. |

The host's load average was 300–950 during these runs, which explains the timeouts.

## Open items

1. **SDK pin.** Decide how the reviewed inspector reaches a wallet build: bring the game SDK lineage up to the wallet's native provenance and stock-toolchain contract, or move the game protocol and the inspector onto `optimizations`. Loosening the wallet's gates to load the current lineage is not recommended.
2. **SDK follow-ups.** Recompute the manifest and admission commitments, the profile and the nested race result in the inspector. Make the full-size capture test part of the default suite and assert refusal codes. Reduce the per-byte cost. Publish and review `387dcd29` with the Iroha project.
3. **Wallet follow-up.** Move settlement inspection off the renderer thread so the window stays responsive.
4. **Network.** A calibrated proof tariff on the target validators, then an actual settlement submission on a disposable network. Both belong to SORA Cars and Iroha.
5. **Ordinary game transactions.** They use `QueuePlanSynced` admission; this wallet has no typed review for them and refuses them before consent.
