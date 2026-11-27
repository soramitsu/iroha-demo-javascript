# Targeted re-review of fixes made after an SDK and wallet review

Work read-only: do not edit, build, install, commit or write in the checkouts below.
Read files and run read-only commands only (git show/diff/log, grep, `node --test` on
an existing test file if it runs without writing).

An earlier independent review of the typed SORA Cars settlement inspector (SDK commit
70726d9bbe) and of the wallet that consumes it reported, among other things:

- `decodeConstVecU8Value` in `javascript/iroha_js/src/norito.js` passed a wire-supplied
  u64 count to `Buffer.allocUnsafe` before checking the field could hold that many
  elements (reachable from game input keys and replay-evidence signatures).
- The wallet's settlement review said "Payout recipients: the accounts admitted to the
  winning slots" for every outcome; the native executor refunds all participants when
  no slot wins and returns staked items to their stakers on a tie.
- The wallet showed "No maximum bound" for an empty fee charge-limit list, although
  admission requires a signed limit for every computed fee.
- The wallet rejected the SDK's `pipelineGas` fee kind spelling and capped fee digits
  below the SDK's 154-digit bound; the dialog omitted the creation time.

## Changes to check

1. SDK fix, uncommitted or newest commit on branch
   `claude/game-settlement-review-sdk-20261125` in
   `~/dev/.iroha-port-worktrees/game-settlement-review-sdk-20261125`
   (compare against 70726d9bbe): `javascript/iroha_js/src/norito.js`,
   `javascript/iroha_js/test/noritoConstVecBound.test.js`, `CHANGELOG.md`.
2. Wallet commits 7bc6a9d and 042a78c in `~/dev/iroha-demo-javascript`
   (`git show 7bc6a9d 042a78c`): `electron/connectTransactionReview.ts`,
   `tests/connectTransactionReviewSettlement.spec.ts`,
   `scripts/e2e/sora-cars-connect-acceptance.mjs`, `tests/soraCarsConnectAcceptance.spec.js`.

The Rust source of truth is in the SDK checkout under `crates/` (for example
`crates/iroha_core/src/smartcontracts/isi/game.rs` `SettleGameSessionV1::execute` and
`payout`, `crates/iroha_core/src/smartcontracts/isi/game_items.rs` `item_recipient`,
`crates/iroha_core/src/executor.rs` `validate_signed_charge_limits` and its callers).

## Questions

1. Does the SDK change close the allocation issue without rejecting any valid encoding,
   in both compact and fixed length-prefix modes? Is the bound correct at its edge?
2. Are the new wallet sentences exactly true for zero, one and several winning slots,
   including zero-liability sessions and staked items? Is "the ledger admits it only if
   it charges no fee" exactly right for empty limits, including fee-exempt payloads and
   sponsored payers?
3. Do the new "Created" / "Valid until" rows match how the ledger interprets
   `creation_time_ms` and `ttl_ms` (inclusive or exclusive end, units)?
4. Any regression: anything the wallet now accepts that it should refuse, or a review
   digest that could differ between admission and approval for the same bytes?
5. In the acceptance harness: is passing the paired network to
   `checkWalletTransactionTransport` faithful to the game's own `RaceChainClient`
   (sora-cars `src/chain/client.ts` in
   `~/dev/.iroha-port-worktrees/race-proof-connect-pair-20261120/sora-cars`)?

## Output

Findings ranked by severity with file:line, a concrete failing input, and whether you
verified by reading or by running. Say plainly if the fixes are correct. Under about
800 words.
