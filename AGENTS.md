# AGENT NOTES — iroha-demo-javascript

Last updated: 2026-12-23

## Contract policy

This repository is a first-release Electron + Vue 3 wallet. The current
working tree in sibling `../iroha`, especially `javascript/iroha_js`, is the
only API source of truth. Do not add backward-compatibility adapters, retired
wire fields, old route fallbacks, cached SDK selection, or silent response
shape coercion.

Never modify `../iroha` as part of wallet work. It may be dirty and under
active development.

## Required invariants

- Bind signatures and canonical request authentication to the exact Iroha
  `NetworkId`; `chainId` is display/session metadata, not a signing domain.
- Use `LocalSigningContext` plus canonical authentication for permission-aware
  Torii reads. Resolve keys from the Electron secure vault.
- An account ID commits to its key instead of containing it, so Torii requires
  `X-Iroha-Public-Key` on every signed request. Requests the wallet signs itself
  go through `electron/signedToriiRequest.ts`; the SDK's Node client adds the
  header on its own.
- One exception to the no-compatibility policy, approved on December 23, 2026:
  a saved session on the official Minamoto profile whose Ed25519 account IDs
  predate key commitments is migrated once, when it is loaded.
  `src/utils/minamotoAccountMigration.ts` rewrites the IDs, and
  `SecureVault.migrateMinamotoAccountSecrets` copies each still-encrypted secret
  to its current vault name, retrying at the next start until it succeeds. Do
  not extend it to TAIRA or accept previous-form IDs anywhere else.
- SDK key and address helpers default to ML-DSA. Always pass the wallet's
  algorithm explicitly.
- Draft routes return `(wire_id, payload_hex)` pairs that frame the concrete
  instruction. Decode them only with `electron/draftInstruction.ts`.
- Before writes, verify endpoint identity and the exact required OpenAPI
  operations. A hostname, prefix, preset, or route alone never authorizes a
  write.
- Endpoint identity comes from public `/v1/accounts/capabilities` through the
  sibling SDK reader, cross-checked against the genesis block hash. Feature
  contracts such as `/v1/gov/capabilities` may add cross-checks but must never
  be the only identity source: a network upgrade that extends a feature
  inventory must not block every write.
- Electron main independently cross-checks both public sources before pinning the endpoint. The official TAIRA profile follows verified resets. Other identity changes require native Settings approval. Only the exact official TAIRA and Minamoto origin/profile pairs can authorize writes.
- Connect pairing binds the relay, network, app key and nonce. Use the SDK’s transaction review and sign its payload hash after approval. Raw requests require the registered off-chain signing key.
- Every `SignRequestTx` review runs the SDK's `reviewTransactionPayload` in a
  main-process worker thread, never on the renderer or preload thread. The
  worker receives a copy of the payload bytes plus the session's account and
  NetworkId only; no key, token or session secret. Preload re-derives the
  payload hash from its own bytes with the SDK's
  `transactionPayloadSigningHash` and refuses any review not bound to that hash,
  account, network and length. Signing requires the SDK to recognize and decode every
  instruction: a review with an `unknown` or `undecoded` instruction is refused
  before consent.
- A session holds one request slot. AEAD authentication, sequence checks and
  the slot reservation run synchronously in frame order; the slot stays in a
  `reviewing` (transaction) or `resolving_signing_key` (raw) phase until that
  await settles, and every other request is refused. A session closed, reset
  or switched meanwhile gets no request and no answer.
- Each request needs its own modal plus the native dialog. At approval the
  boundary re-derives the full review from the exact bytes under the
  re-verified context and signs only if the review digest
  (`connectTransactionReviewDigestHex`, shown in the modal and the native
  dialog), account, network and payload hash are unchanged.
- Quote the unsigned transaction through `POST /v1/fees/quote`, bind the
  returned typed `fee_payment` intent, sign, submit, and require finalized
  block evidence.
- Never put retired `gas_asset_id`, `gas_limit`, or `fee_sponsor` keys in
  transaction metadata.
- Use canonical I105 account literals and canonical Base58 asset-definition
  IDs. Do not accept `account@domain` wire identifiers.
- Do not send wallet private keys, recovery phrases, or Kaigi signal secrets to
  Torii or persist them in renderer storage.
- Do not query operator-only Torii configuration, Sumeragi telemetry, relay
  inventory, or admin routes from wallet flows.

## Current feature contracts

- Wallet: authenticated account assets/history, transparent transfers, signed
  alias resolution, canonical explorer account QR.
- Staking: Nexus lifecycle v1 and exact public-lane schemas. New unbond
  scheduling is disabled while no public policy contract exists; do not use
  `/v1/configuration`.
- Governance: authenticated `/v1/gov/capabilities` and the current
  attempt-and-transition contract. Proposal-era compatibility flows are absent.
- IrohaConnect execution-request corridor: relay frames above the 512 KiB
  ceiling are read only inside an approved session with a free request slot,
  only as app-to-wallet ciphertext, and are admitted only when the SDK reviews
  the payload as exactly one `game_settlement` instruction with no warning.
  An SDK without a typed settlement review refuses them with
  `INVALID_TRANSACTION`. The settlement protocol on the current sibling SDK and
  its evidence are in `docs/sora-cars-settlement-acceptance-20261125.md`.
- Kaigi: transparent current create/join/end instructions and authenticated
  bounded signal polling. Rooms use the `public` policy so a guest can sign its
  own join from the invite; `authenticated` rooms need a host invitation naming
  each guest account first. The ledger ends a call 24 hours after creation. No private proof or unauthenticated event fallback.
- Subscriptions: current typed plan/list/detail and authenticated mutations.
  Every action draft spends one NFT revision key and runs a one-shot owner guard;
  `electron/subscriptionMutationDraft.ts` checks the complete ordered list.
- SoraCloud: current HF shared-lease status and join. Leave/renew stay disabled
  until the sibling SDK provides typed provenance and instruction codecs.
- VPN: current profile/quote/session/receipt/finality contract and native
  platform controller.
- SCCP: typed public capabilities, registry and bounded recent-message reads
  from the current sibling SDK. Bind displayed metadata to the selected exact
  NetworkId; keep the route read-only. Metadata is not verified bridge evidence
  or write authority. No retired methods or chain-specific prover/signing stack.
- Offline: current authenticated Kagemusha load issuance/finality/epoch and
  ledger finality/epoch original-byte reads. Originals remain unverified until
  independently checked; never derive a balance or settlement verdict from HTTP
  success. No retired readiness routes, proof synthesis, or device/payment actions.
- Stats: canonically authenticated explorer metrics plus public explorer and
  Nexus lifecycle projections; never operator telemetry.

## Key files

- `electron/main.ts`: Electron bootstrap, media permissions, vault IPC, VPN
  runtime.
- `electron/preload.ts`: current SDK/Torii boundary, canonical authentication,
  writes, and finality.
- `electron/endpointInspector.ts`: endpoint evidence and operation inventory.
- `electron/preload-utils.ts`: strict current response decoders.
- `electron/connectTransactionReviewClient.ts` (preload side),
  `electron/connectTransactionReviewRunner.ts` (main) and
  `electron/connectTransactionReviewWorker.ts` (worker entry, built to
  `dist/main/connectTransactionReviewWorker.mjs`): off-thread Connect review.
- `src/services/iroha.ts`: renderer-facing typed bridge.
- `src/types/iroha.d.ts`: exposed current bridge schemas.
- `src/stores/session.ts`: persisted non-secret wallet/network state.
- `scripts/iroha-sdk-current.mjs`: direct sibling SDK export and byte-equivalence
  gate.
- `scripts/iroha-connect-widget-current.mjs`: sibling `@iroha/connect-widget`
  sakura layer, which `src/components/SakuraScene.vue` hosts; the animation
  itself is shared with every IrohaConnect app and lives in that package.
- `scripts/e2e/taira-api-smoke.mjs`: credentialed read-only live API gate.

## Commands

```bash
npm run dev
npm run lint
npm run prepare:sdk
npm run typecheck
npm test
npm run build
npm run verify
```

The live read-only gate requires `E2E_ACCOUNT_ID` and
`E2E_PRIVATE_KEY_HEX`:

```bash
npm run verify:live:taira
```

Do not run mutating live checks without explicit authorization.

## Packaging

- `npm run dist:mac`
- `npm run dist:win`
- `npm run dist:linux`
- `npm run build:vpn:macos-controller`
- `npm run build:vpn:linux-controller`

macOS accepts only the current `SoraVpnController.app` layout. Release builds
must use one explicitly pinned current Iroha commit checked out beside this
repository; they must not restore an older SDK or Cargo lock.
