# Independent review: typed game-settlement inspector in @iroha/iroha-js

You are reviewing one SDK change before a desktop wallet relies on it to decide what
a user is shown and what the wallet signs. Work read-only. Do not edit, build, commit,
install packages or write anywhere inside the checkouts named below. You may read any
file and may run read-only commands (git log/show/diff, grep, and `node --test` on an
existing test file if it runs without writing).

## What to review

Repository checkout (Hyperledger Iroha, JavaScript SDK under `javascript/iroha_js`):
`~/dev/.iroha-port-worktrees/game-settlement-review-sdk-20261125`

The change under review is `git diff 7667e62b72 70726d9bbe` (one commit, 70726d9bbe,
"Expose a typed review of one canonical game settlement transaction"). Its parent
7667e62b is the SDK the SORA Cars game uses. Main files:

- `javascript/iroha_js/src/transactionCodec.js` (`inspectGameSettlementTransactionPayloadV1`
  and the helpers it uses or changes)
- `javascript/iroha_js/src/gameSettlementReview.js`
- `javascript/iroha_js/src/norito.js` (`assetDefinitionIdLiteralFromBytes`)
- `javascript/iroha_js/transaction-codec.d.ts`, exports in `src/index.js`, `src/browser.js`,
  `src/public/transactionCodec.js`
- `javascript/iroha_js/test/gameSettlementTransactionReview.test.js`

The Rust data model at the parent revision is the source of truth for byte layouts:
`crates/iroha_data_model` (transaction payload, `TransactionAdmissionIntent`, fee payment,
`isi/game.rs` / `SettleGameSessionV1`, execution proof envelope) and the native
verification/admission code in `crates/iroha_core` (search for `SettleGameSessionV1`,
`QueuePlanSynced`, `outcome_commitment`).

## How the wallet uses it (context only)

The consumer is `~/dev/iroha-demo-javascript` at commit 5e95785:
`electron/connectTransactionReview.ts` calls the inspector on the exact unsigned payload
bytes received over IrohaConnect, re-validates the returned object, shows the terms in an
approval dialog, re-derives the review at approval time and signs `HashOf<TransactionPayload>`
of those exact bytes. A committed real capture lives in
`tests/fixtures/sora-cars-settlement-20261120/` (README there).

## Questions to answer

1. Can any payload that this inspector accepts be signed while the review shows terms that
   differ from what the ledger would execute? Consider authority, network, admission intent,
   TTL/creation time, metadata, executable kind, instruction count and wire id, the settlement
   session/profile/outcome, winning slots, payout recipients, fee payer, fee asset and maximum
   fee, and trailing or non-canonical bytes.
2. Does the inspector require canonical bytes (decode then re-encode equality, or equivalent)
   everywhere a second encoding could change the signed hash or the displayed values?
3. Is the order of checks safe (for example, authority and network bound before anything
   derived from them is trusted), and do failures throw rather than return partial reviews?
4. Do the JS layouts match the Rust layouts at the parent revision exactly? Name any field,
   tag, length prefix or enum discriminant that differs.
5. Resource use: the real payload is 2,719,809 bytes. Identify any super-linear work,
   unbounded allocation or recursion an attacker-controlled payload could trigger.
6. Is the returned review immutable and free of aliasing back into caller buffers?
7. Do the tests cover the refusal paths that matter? List important untested paths.

## Output

Report findings ranked by severity. For each: file and line, the defect, a concrete
failing input or scenario, and whether you verified it by reading code, by running a
test, or both. Separate confirmed defects from questions you could not settle. If you
find nothing blocking, say so plainly and list the residual risks. Keep it under about
1,500 words.
