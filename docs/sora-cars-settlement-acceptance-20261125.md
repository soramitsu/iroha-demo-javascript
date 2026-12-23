# SORA Cars settlement signing: wallet acceptance, November 25–26, 2026

**The wallet reviews, approves and refuses the SORA Cars game's 2,720,281-byte settlement request correctly with the reviewed SDK `387dcd29`, but that SDK cannot yet be installed through the wallet's normal path.** On the final pair (wallet `622e183`, SDK `387dcd29`) the saved capture passes all 15 checks, the retained SORA Cars capture passes all 15, and all eight end-to-end cases against the game's own client reach their expected outcomes. Two independent reviews found no payload whose reviewed terms differ from what the ledger would execute; one SDK defect and four wallet wording errors they found are fixed. The reviewed SDK fails the wallet's native-binding gates, so it runs only in the Node-side checker and harness, never in a wallet build. With the maintained SDK the wallet refuses every settlement before consent. Each full inspection takes 9–11 s of CPU. Up to wallet `622e183` that CPU ran on the renderer and the window stopped responding; since `7b3f3aa` it runs in a main-process worker thread and the window keeps responding (see [Off-thread review](#off-thread-review-wallet-7b3f3aa)).

All runs were local, on the fixture network `hash:97104D6D…B595#D2D3`. No release endpoint, funded account or ledger submission was involved, and the packaged app still write-authorizes only the TAIRA and Minamoto release origins.

## Current Iroha, December 23

**The wallet still refuses every settlement, and the November 20 capture can no longer be replayed.** Against Iroha `cf0ee26667`, `reviewTransactionPayload` has no game settlement review, so the wallet answers `INVALID_TRANSACTION`. Connect sessions now use ML-KEM-768, and account IDs have a new form, so `npm run verify:sora-cars-settlement` fails: the captured Open frame is refused with "open.app_pk must be 1184 bytes", and the captured account IDs no longer parse. Accepting a settlement needs a typed SDK review and a new capture from a game client on the current protocol.

## Combined tip with the takeover, November 27

**Since the takeover, the wallet reviews a settlement only through the sibling SDK. With the I4 SDK it refuses the fork capture before consent.** The takeover (`623a728`, in shared master `8e401f8`) loads only the real sibling `../iroha` SDK, whose native addon must be built at that exact commit. So `387dcd29`, `IROHA_JS_SDK_ROOT` and the game SDK lineage can no longer reach any wallet build, and the sections after this one are historical.

| Component | Revision | Notes |
| --- | --- | --- |
| Wallet | `d9fd19196e257f42146624823223efb6fd88c0f1` on `claude/settlement-takeover-integration-20261127` (signed, local) | `a789b7f` merges `39489b2` into `8e401f8` by behavior; `b0d09ae` ports the gate and harness to the SDK review; `d9fd191` re-derives a settlement's payload hash with the SDK's JavaScript hash. |
| SDK | `9117b4de65ef1af03ef13138ec8dca4cc861f853` (I4 layer 1, signed) on the Iroha I3c landing tip `5ca71d9740c8` | A JavaScript typed review of the frozen V1 `SettleGameSessionV1`, which `reviewTransactionPayload` uses up to 4 MiB. No native change: the base already builds with stock Rust 1.99.1 and records `macos_build`. Reviewed by Codex Astra 6.2 (ultra), fixed by Fable 5.2 (xhigh), and re-reviewed by Claude Opus 5.5 because Codex had reached its usage limit. |
| Game | `04e0ff72` / `be031bc6`, SDK `7667e62b` | Unchanged; it still builds fork-layout settlements. |
| Node | none | The fork validators cannot accept base transactions, and no base node has the game protocol the user chose. |

The user decided the protocol on November 27: a V2 family of all 14 game operations (`iroha.game.session.<verb>.v2`), ordinary nine-field admission with no `admission_intent` successor, and a new certified Stock Race adapter in `iroha_core_privacy::execution_proofs` with its tariff fail-closed. The proposal and both independent reviews live with the Iroha I4 export.

| Check on the combined tip | Result |
| --- | --- |
| Wallet typecheck (renderer and Electron), lint, SDK gate | Passed against the I4 SDK |
| Off-thread review spec | 32 of 32 passed |
| Connect and settlement specs without a native addon | 79 passed; 7 files fail only because the addon is absent, including the boundary, header and corridor specs |
| SDK settlement and race-outcome tests | 33 of 33 passed |
| Native addon at the SDK commit, then the unit suite, production build and fixture gate | Not run yet. Queued as a host heavy stage behind 65 GiB of free disk. |
| Eight acceptance cases, packaged build | Not run |
| Submission within the signed deadline with a ledger receipt | Not possible: it needs the V2 node port, the game moved to V2 and a calibrated tariff |

Fixture seams: the committed fixture is a ten-field fork transaction with the retired `admission_intent`, so the I4 SDK refuses it before consent; the gate and harness are expected to report that refusal. The harness's fixture-endpoint and native-dialog seams are unchanged.

## Builds

| Component | Revision | Notes |
| --- | --- | --- |
| Wallet, off-thread review | `7b3f3aa3d86dc2a3b2f8c82788c7b7f3f27d798b` (signed) | Runs every IrohaConnect transaction review in a main-process worker thread; see [Off-thread review](#off-thread-review-wallet-7b3f3aa). Review logic and wording unchanged. |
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

Measured on wallet `622e183`, before the off-thread review below. `processIrohaConnectFrame` and the review inside `approveIrohaConnectRequest` are synchronous in preload, which runs on the renderer's main thread. While a full settlement inspection runs, the wallet window cannot repaint or take input. The harness measured each inspection in process CPU time, which is close to idle-machine wall time. Wall time on this host was 20–25 times longer.

| Inspection, final pair | Process CPU | Wall, load 300–950 |
| --- | --- | --- |
| Settlement admission (approved case) | 10.8 s | 251.5 s |
| Settlement re-inspection at approval | 9.5 s | 197.1 s |
| Settlement admission (rejected case) | 8.8 s | 104.2 s |
| Changed outcome, refused mid-inspection | 2.6 s | 31.9 s |
| Wrong network or account, refused at the identity check | under 0.01 s | under 0.3 s |
| Standalone SDK inspection, three runs (`inspection-timing-387dcd29.json`) | 8.6–9.7 s, peak RSS 485 MB | 202–234 s |

The harness renderer recorded one main-thread long task for each admission: 255.9 s, 106.9 s and 34.4 s, while the synchronous bridge call held the thread. In the harness the approval call is asynchronous and the review runs in a separate Node process, so the harness renderer did not freeze at approval. In the app it does, for about the re-inspection's CPU time. Even the identity refusals stalled the harness renderer for about 3 s, because decrypting and passing a 2.7 MB frame is itself synchronous.

On an idle machine, expect the window to stop responding for roughly 9–11 s when a settlement arrives and again for roughly 9–10 s after approval. That is about 20 s of the request's 120 s TTL before counting the game's own build time and the user's reading time. On this loaded host the game built the payload at 00:34:34Z and the wallet returned its signature at 00:49:41Z, after the inclusive admission deadline of 00:36:34Z. The ledger would have refused that transaction as expired. Moving the inspection off the renderer thread, and making the SDK cheaper (Fable's report names the per-byte costs), are follow-ups. The first is done in `7b3f3aa`; the second is not.

## Off-thread review (wallet `7b3f3aa`)

**Since `7b3f3aa` no IrohaConnect transaction review runs on the renderer, and the boundary's guarantees are unchanged.** Electron renderers, preload included, cannot start Node workers: on Electron 44 `new Worker()` in a preload throws "The V8 platform used by this instance of Node does not support creating Workers", while a main-process worker loads the native addon and, packaged, its own script from inside `app.asar`. So preload sends a copy of the unsigned payload bytes and the session's account, NetworkId and prefix to the main process over `iroha-connect:review-transaction-v1` (trusted top-level frame only). Main reviews them with the unchanged `reviewConnectTransactionPayload` in a `worker_threads` worker built as `dist/main/connectTransactionReviewWorker.cjs`, one review at a time.

| Guarantee | How it holds now |
| --- | --- |
| No session state changes until the AEAD authenticates | Unchanged. Frame decoding, session, direction, sequence, slot and permission checks and decryption still run synchronously, in call order, before anything is awaited. |
| Exactly one pending request | The request slot is reserved synchronously, before the review is awaited, in a `reviewing` phase that has no request token. Another request gets `REQUEST_IN_FLIGHT`; another execution-size frame is refused; approve and reject calls fail. A session closed, reset or switched to another wallet context while its review runs admits nothing and answers nothing. |
| Review re-derived at approval | The re-review from the exact stored bytes is awaited the same way, with the slot `executing`. The session must still match afterwards, and the digest (`connectTransactionReviewDigestHex`), paired account, network and payload hash must be unchanged before signing. |
| Payload hash | Preload derives `HashOf<TransactionPayload>` from its own copy of the bytes and refuses a review that does not carry exactly that hash; the boundary signs the local hash. |
| No key in the worker | The worker receives payload bytes and public constraints only. Session keys, tokens and the vault-backed signing key stay in preload and main. |
| Worker failure | 2 GiB old-generation heap bound, a 300 s hang guard, an idle stop after 60 s and at most two queued reviews. A failure, timeout or out-of-protocol reply becomes an `INVALID_TRANSACTION` refusal. The worker installs the same provenance-checked native binding as preload. |

`processIrohaConnectFrame` is now asynchronous. The header and Account Setup Connect surfaces await it, count a review in flight as a pending request when reading relay frames, and show a "Reviewing request..." dialog when a review takes longer than 200 ms. The review wording, display bounds, frame ceilings and native gates are unchanged. The built worker, started inside Electron's main process with the maintained SDK, refuses a three-byte payload as non-canonical and refuses the fixture settlement with the same reason as before ("cannot review native game settlements").

The settlement gate now routes every request through the production off-thread path (preload client, main-process runner, worker thread). With SDK `387dcd29` and the committed fixture it passes all 15 checks; the approval again signs payload hash `c73e3eba…d909` and the signature verifies. Result: `qualify-fixture-7b3f3aa-387dcd29-offthread.json`.

| Inspection in the worker thread, gate on `7b3f3aa` | Worker-thread CPU | Wall, load 500–950 |
| --- | --- | --- |
| Settlement admission (approved case) | 11.2 s | 409.4 s |
| Settlement re-inspection at approval | 10.7 s | 433.6 s |
| Settlement admission (rejected case) | 10.2 s | 384.1 s |
| Changed payload, refused | 0.2 s | 8.3 s |
| Wrong network, refused at the identity check | under 0.01 s | under 0.01 s |
| Wrong account, refused at the identity check | 0.01 s | 0.1 s |

The end-to-end harness now mirrors the asynchronous bridge (`processIrohaConnectFrame` over `fetch` instead of synchronous XHR) and reviews through the same client, runner and a worker thread. Run `2026-11-27T06-19-12-312Z`, 06:19–11:13 UTC on November 27, on wallet `7b3f3aa` and SDK `387dcd29`, both clean, with game `04e0ff72` (SDK `7667e62b`, native `3a58caf0…4be5`) and Chromium 153.0.8010.12, passed all eight cases with the same outcomes and refusal reasons as the run above. The game verified the approved signature over payload hash `57394e11…0463` and finalized transaction `9fddc2f1…f5e1`; the seven displayed terms match the capture manifest. No renderer console errors and no unavailable bridge calls. Report: 175,801 bytes, SHA-256 `62bae67581b8814fd3e2a367bc041506955ae43374630145ddc858a1db79b636`, git-ignored, with a path-free summary in `acceptance-7b3f3aa-387dcd29-offthread-summary.json`. The host's load average was 500–950 throughout, so wall times are 20–40 times idle.

| Case | Reviewing dialog | Inspection in the worker (thread CPU / wall) | Longest renderer long task, `622e183` → `7b3f3aa` |
| --- | --- | --- | --- |
| Ordinary game transaction | Shown | 0.6 s / 11.9 s, refused | 0 → 0 ms |
| Settlement, approved | Shown | 11.3 s / 347.1 s, then 10.1 s / 327.8 s at approval | 255,898 → 61 ms |
| Settlement, rejected | Shown | 12.8 s / 918.7 s | 106,923 → 1,769 ms |
| Changed outcome | Shown | 4.2 s / 361.5 s, refused | 34,445 → 868 ms |
| Wrong network | Shown | 0.03 s / 4.8 s, refused | 3,618 → 3,652 ms |
| Wrong account | Not needed | 0.03 s / 1.6 s, refused | 2,956 → 436 ms |
| Oversize | Not needed (no bridge call) | none | 0 → 366 ms |

No renderer long task came near an inspection's length. The settlement cases' remaining long tasks, 0.9–1.8 s at this load (tens of milliseconds idle), and the 3.7 s in the wrong-network case are the renderer's own synchronous handling of the 2.7 MB frame (relay read, routing decode and base64 for the bridge), which this change does not move. Pairing recorded one 14.1 s task: the harness's synchronous `setIrohaConnectContext` XHR waited for the busy harness process; preload answers that call locally. The harness does not exercise Electron's IPC or the packaged worker entry; the built worker was checked separately inside Electron's main process (above).

The off-thread review keeps the window responsive; it does not make the review faster. On an idle machine a settlement still needs roughly 10 s of review before the dialog and again after approval, about 20 s of the 120 s TTL. On this host the approved case returned its signature after the transaction's admission deadline, as in the earlier run.

### Checks on `7b3f3aa`, maintained SDK `a348b41b`

| Check | Result |
| --- | --- |
| `npm run typecheck` (renderer and Electron, opt-in live specs included) | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed; verified 19 first-release runtime files (the worker entry and one shared chunk are new). The main and worker bundles require only Node built-ins. |
| Affected specs: boundary, execution corridor, off-thread review, reviewing-state composable, header and Account Setup Connect, settlement review and fixture, acceptance harness, IPC input coverage | Passed: 366 tests in 13 files; the files adjusted afterwards passed again (171 tests in 6 files, then 154 in 3) |
| `npm test` at load 500–950 | See [Unit suite under load](#unit-suite-under-load) |

### Unit suite under load

At load 500–950 the stock `npm test` cannot finish cleanly on this host. A first run was invalid: the acceptance harness, started meanwhile, re-pointed the shared active-SDK link (`node_modules/.cache/iroha-sdk-compat/active`) to `387dcd29`, so tests that load the native binding through it failed. Do not run SDK-switching harnesses beside the unit suite. A second `npm test`, with the link on the maintained SDK, ended with 129 failures in 19 files: 115 were Vitest's 5 s (or a file's own 15 s and 30 s) test timeouts, 89 files never started because Vitest's fixed 60 s worker-start timeout expired, and the rest were assertions in files that had already timed out. One was a 1 s `vi.waitFor` in a new boundary test, since lengthened.

`npx vitest run --pool=threads --testTimeout=180000` (the threads pool the repository's `test:coverage` script uses, so a worker needs no new Node process) then ran all 165 files: 2,129 passed, 6 opt-in skipped, 3 failed, none in a file this change touches:

- `endpointInspector`: reads `../iroha/artifacts/openapi/…` relative to the checkout, which this worktree does not have.
- `vpnController`: calls `process.chdir()`, which the threads pool does not allow.
- `walletView` faucet polling: the timing-dependent test the November 25 run already saw fail on untouched `master`.

With the default forks pool and a 180 s timeout, `vpnController` then passed, and so did the boundary, header and Account Setup specs as finally committed (154 tests). `walletView`'s faucet polling test failed again ("called 8 times", expected 4), and it fails identically on the pre-change commit `641703e` under the same load, so it predates this change.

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
3. **Wallet follow-up.** Done in `7b3f3aa`: settlement inspection runs in a main-process worker thread (see [Off-thread review](#off-thread-review-wallet-7b3f3aa)). The inspection still costs about 10 s of CPU twice per approval, and on a loaded machine its wall time can still exceed the request's TTL; only a cheaper SDK inspection fixes that.
4. **Network.** A calibrated proof tariff on the target validators, then an actual settlement submission on a disposable network. Both belong to SORA Cars and Iroha.
5. **Ordinary game transactions.** They use `QueuePlanSynced` admission; this wallet has no typed review for them and refuses them before consent.
