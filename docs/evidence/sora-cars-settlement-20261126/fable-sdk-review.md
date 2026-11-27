# Review of 70726d9bbe: `inspectGameSettlementTransactionPayloadV1`

Reviewer: Claude Fable 5.2 (xhigh effort), read-only, November 26, 2026. Paths are shortened to `~/dev`.

**Verdict: nothing blocking found.** I found no payload the inspector accepts whose reviewed terms differ from what the ledger would execute. There are non-blocking findings on cost, on how much the settlement fields mean, and on tests.

Paths: `SDK/` = `~/dev/.iroha-port-worktrees/game-settlement-review-sdk-20261125/javascript/iroha_js/`, `RS/` = `~/dev/.iroha-port-worktrees/game-settlement-review-sdk-20261125/crates/`.

## Confirmed findings, by severity

**1. Medium — one review costs seconds of synchronous CPU and hundreds of MB (ran).**
- **Measured (CPU time, Node 26.13.1, host load 300–500):**

  | Input | CPU |
  | --- | --- |
  | Pinned 2,719,809-byte capture, accepted | 7.8 s |
  | 563 KB fixture | 1.3–1.4 s |
  | Hostile 1.56 MB payload (1,000,000-byte removal-slot vector in `history_evidence`) | 5.2 s |
  | Wrong authority or network on the capture | 7 ms |

- **Worst case:** about 15 s at 4 MiB, extrapolated linearly; I stopped the 3.4M-slot run before it finished.
- **Memory:** peak RSS of the test process was 813 MB.
- **Shape:** linear. I found no super-linear path, no count-based preallocation (`SDK/src/norito.js:8922-8935`) and no recursion beyond schema depth.
- **Where the constant comes from:**
  - proof bytes held as JS arrays (`SDK/src/noritoGameCodecs.js:506`)
  - per-byte descriptor checks and `Reflect.ownKeys` (`:218-223`, `:378-382`)
  - per-byte decode of u8 vectors (`:440`)
  - `structuredClone` of the decoded instruction (`SDK/src/norito.js:671`)
  - BigInt CRC64 per byte over several passes (`SDK/src/crc64Xz.js:20-27`)
  - the race payload encoded twice (`SDK/src/race.js:61-63`, `norito.js:8583`)
  - a third envelope encode only to report a length (`SDK/src/gameSettlementReview.js:60`)
- **Wallet impact:** the wallet runs the inspector twice per approval.

**2. Low–Medium — settlement fields are the payload's own claims (ran).**
- A 2,429-byte payload with winners `[1]` and a one-byte STARK is accepted and reviewed as `winnerSlots: [1]`.
- `manifestCommitment` and `admissionCommitment` come from the statement only (`SDK/src/gameSettlementReview.js:16`). They are not recomputed from the embedded manifest and admission bodies, as native does (`RS/iroha_core/src/execution_proofs/proof.rs:852-861`). Payloads with unrelated values in either field are accepted and the unrelated value is returned.
- The ledger rejects all of these (`RS/iroha_core/src/execution_proofs/session_context.rs:209-221` plus proof verification), so this is not a display/execute divergence.
- The remaining risk is a user approving, and possibly paying the fee for, a settlement that cannot succeed.

**3. Low — test gaps (read and ran).**
- The default suite uses a 563,276-byte payload, so the over-1-MiB branch real settlements take is never run (`SDK/src/transactionCodec.js:1313-1332`, `:2540-2541`).
- The capture test is opt-in through `IROHA_JS_GAME_SETTLEMENT_PAYLOAD` (`SDK/test/gameSettlementTransactionReview.test.js:202-203`); nothing in the repository sets it.
- Most refusals assert no error code (`:63-69`, `:153-188`), so a refusal for the wrong reason would pass.
- Untested paths, all of which behaved correctly in my probes: non-minimal length prefixes; fee canonicality (trailing fractional zero, padded, negative or zero mantissa, duplicate or reversed kinds, kind tag 2, zero gas); trailing bytes inside the fee or executable; Genesis domain; statement versus race `transcript_root` and `dispute_commitment`; race outcome differing while the commitment matches; empty STARK; a lone `VerifyExecutionProofV1`; `networkPrefix` bounds.

**4. Low — no lifetime policy (ran).** `ttlMs` and `creationTimeMs` of `u64::MAX` are accepted (`SDK/src/transactionCodec.js:2461-2469`). The caller has to bound or show them.

**5. Low — error codes depend on size, and one refusal is late (ran).**
- A corrupted settlement over 1 MiB reports `bounds_exceeded` (`:1320-1331`); under 1 MiB it reports `malformed_instruction`.
- The settlement wire ID is compared only after the full canonical decode (`:1299-1302`, then `:2542`). Refusing `VerifyExecutionProofV1` took 1.5 s.

**6. Info — prefix is not tied to the expected account.** `networkPrefix` is not compared with the prefix of `expectedAuthority` (`:2524-2535`). A 753 literal with prefix 42 returns `n42u…`; the existing test treats this as intended. The wallet must keep comparing `review.authority`.

**7. Info — the 4 MiB cap is slightly stricter than native.** It applies to the whole transaction (`:81`, `:1305-1309`), while native caps the envelope (`RS/iroha_data_model/src/execution_proofs.rs:20`). A settlement within a few hundred bytes of the cap is refused. Fails closed.

## Answers to the seven questions

1. **Divergence between review and execution: none found.** Bound and checked: authority, network, `QueuePlanSynced`, required non-zero TTL, absent nonce, exactly-empty metadata, absent attachments, `Executable::Instructions`, exactly one instruction, the wire ID, and trailing bytes at every level. Winners, session and profile are the instruction's own fields, which are what `Execute` uses (`RS/iroha_core/src/smartcontracts/isi/game.rs:1663-1726`). Every fee charge needs a signed limit with the same asset and at least the amount (`RS/iroha_core/src/executor.rs:2439-2477`). Empty limits mean no fee can be charged. Payout recipients and amounts are not in the payload, and the settlement ignores its authority.
2. **Canonical bytes: yes, everywhere.** Outer length prefixes must be minimal. The domain and fee are re-encoded and compared; the authority is compared byte for byte with the expected account's encoding. The instruction archive and the race frame are each decoded, re-encoded and compared.
3. **Order of checks: safe.** Authority match, then network match, then everything derived from them; expensive decoding comes last. There is a single return, and every failure I triggered was a `BrowserTransactionCodecError`. One wrinkle: a non-single-key payload authority reports `unsupported_authority` rather than `authority_mismatch`.
4. **Layouts versus Rust: no difference found.** Compared by reading: `TransactionPayload` field order; `TransactionDomain`, `TransactionAdmissionIntent`, `FeePaymentIntent`, `FeeChargeKind` and `Executable` discriminants; `FeeChargeLimit`, `FeeSponsorProgramId`, `SettleGameSessionV1`, `ExecutionProofEnvelopeV1`, `ExecutionPublicInputsV1`, `GameOutcomeV1`, `RaceProofPayloadV1` and `RacePublicInputsV1`. Byte-level evidence: the native fixture and the pinned capture both re-encode byte for byte, and both outcome commitments recompute to the native value. The instruction codec's looser bounds (255 winners, 512 KiB result) are narrowed to native (32, 65,536) by the commitment codec (`SDK/src/gameCertificateLifecycle.js:40-41`, `:160-166`).
5. **Resource use:** see finding 1.
6. **Immutability and aliasing: yes.** The review is deep-frozen and holds only strings, numbers and fresh arrays. The input is copied once (`SDK/src/transactionCodec.js:1548-1576`); a SharedArrayBuffer-backed view is snapshotted. Constraints are snapshotted and getters are refused.
7. **Tests:** see finding 3.

## Not settled

- **Fee on a rejected settlement.** Rejected-transaction fee paths exist (`RS/iroha_core/src/executor.rs:4703`, `RS/iroha_core/src/block.rs:4376`); I did not trace whether a settlement failing proof verification reaches them.
- **Sponsor, `pipelineGas` and present-`gasLimit` encodings.** The structure matches Rust (`RS/iroha_data_model/src/transaction/signed.rs:97-207`), but tests only round-trip them in JS. Neither native vector contains them.
- **Native TTL and creation-time policy.** Not examined.
- **Timing in Electron on an idle machine.** My figures are CPU time under heavy contention.
- **Commit signature.** Not checked, as instructed.

## What I ran

- The existing test file with the capture enabled: 10 of 10 pass, payload hash `c73e3eba…d909`.
- About 50 probe cases importing `SDK/src` read-only.
- `dist/` is byte-identical to `src/` for the ten files involved.
- The checkout is unchanged: `git status` clean, HEAD `70726d9bbe`.

## Note added by the coordinating session

This review did not report the `decodeConstVecU8Value` allocation (`SDK/src/norito.js:7333`): its count-based preallocation check covered `decodeNoritoVec` only. The Codex review reported it, and it was confirmed and fixed separately.
