# Torii draft fixtures

`drafts.json` holds unsigned drafts in the form Torii returns them: two subscription creations, seven subscription actions and one SoraCloud lease join. `tests/subscriptionMutationDraft.spec.ts` and `tests/soraCloudLeaseJoinBoundary.spec.ts` decode them with the wallet's native binding.

They were built on December 23, 2026 against Iroha `cf0ee26667fbf9a2fd8214e4104f4fee0846b923`. `generate.rs` uses Iroha's own types, owner guard, billing program and instruction framing. It repeats the instruction order from `crates/iroha_torii`, because those handlers are private; no Torii server produced this file. The accounts come from the test seeds `29` and `2A` repeated 32 times, and nothing here was submitted.

To regenerate after an Iroha update:

1. Compare the instruction order in `generate.rs` with the subscription and SoraCloud handlers in `crates/iroha_torii/src`.
2. Outside both repositories, create a Cargo project with `generate.rs` as `src/main.rs`. Add path dependencies on `iroha_torii_shared`, `iroha_data_model` (feature `transparent_api`), `iroha_executor_data_model`, `iroha_crypto`, `iroha_primitives`, `iroha_model_base` and `norito`, plus `hex`. Copy Iroha's complete `[patch.crates-io]` table with absolute paths, and its `Cargo.lock`.
3. Run `cargo run --offline > drafts.json` and format the result with Prettier.
