# Iroha Desktop Wallet

Electron + Vue 3 wallet for the current Iroha API in the sibling `../iroha`
checkout. This is a first-release codebase: current Torii, Norito, and
`@iroha/iroha-js` contracts are the only supported contracts. Historical route
adapters, transaction encodings, proof formats, and migration paths are not
shipped. The one exception is saved Minamoto accounts whose IDs predate key
commitments: the wallet moves them to their current IDs when it starts.

## Requirements

- Node.js 24 or newer
- the current Iroha checkout at `../iroha`
- Rust and the native build prerequisites required by
  `../iroha/javascript/iroha_js`

The SDK dependency is intentionally direct:

```text
@iroha/iroha-js -> ../iroha/javascript/iroha_js
```

Prepare the sibling SDK with its own `npm ci` and `npm run build:dist` before installing the wallet. Run `npm run prepare:sdk` here to verify that the SDK distribution matches its source and exports the APIs the wallet uses. Wallet builds stage the native binding outside the sibling checkout.

## Development

```bash
npm install
npm run dev
```

Verification:

```bash
npm run lint
npm run prepare:sdk
npm run typecheck
npm test
npm run build
```

`npm run verify` runs lint, both typecheck targets, and Vitest.

## Current protocol boundaries

- Network identity and every signature use the exact Iroha `NetworkId` from
  the selected profile. A hostname, chain label, account prefix, or advertised
  route is not identity proof.
- Account assets, account history, governance capabilities, alias resolution,
  Kaigi signals, and other permission-aware reads use canonical request
  authentication. Keys are resolved in Electron from the OS-backed vault.
- Writes first verify endpoint identity and required OpenAPI operations, obtain
  a typed fee intent from `POST /v1/fees/quote`, sign that exact transaction,
  submit it, and wait for finalized block evidence.
- Retired transaction metadata such as `gas_asset_id`, `gas_limit`, and
  `fee_sponsor` is rejected. Fee choice is carried only by the typed
  `fee_payment` intent.
- Canonical I105 account literals and canonical Base58 asset-definition IDs are
  used on the wire. Renderer code does not invent aliases or normalize around
  a mismatched deployment.
- Wallet keys and Kaigi signal secrets remain in Electron secure storage.
  Renderer session persistence contains only non-secret state.

See [SCCP and offline read APIs](docs/sccp-offline-apis.md) for the current method,
selector, authentication, and response-bound contracts.

## Product surfaces

- **Wallet / Send / Receive** — authenticated balances and history,
  transparent asset transfers, signed alias resolution, and the explorer's
  canonical account QR contract.
- **IrohaConnect** — pair from a wallet-role link or QR. The wallet shows the SDK review before approval and checks it again before signing the payload hash. Signing requires the SDK to recognize and decode every instruction. A single game settlement the SDK reviews as `game_settlement` may use the larger execution-request frame; the SORA Cars game's current settlement layout is refused before consent. Raw-message requests use the account’s registered off-chain signing key and approved domain.
- **Staking** — exact Nexus lifecycle v1 and public-lane validator, stake,
  reward, bond, finalize, claim, and registration contracts. New unbond
  scheduling stays disabled until Torii publishes a wallet-safe public policy
  field; the wallet does not query operator configuration.
- **Governance** — authenticated governance-capability inspection for the
  current attempt-and-transition protocol. Removed proposal-era write flows are
  not emulated.
- **Kaigi** — transparent on-chain create/join/end instructions and
  authenticated, bounded signal polling. Every call starts with the microphone
  muted and the camera off, whether created, joined or resumed. Operator relay
  inventory and private proof compatibility paths are absent.
- **Subscriptions** — current plan/list/detail and authenticated mutation
  routes, with finalized transaction reconciliation.
- **SoraCloud** — exact Hugging Face shared-lease status and join contracts.
  Leave/renew remain unavailable until the current SDK exposes their typed
  provenance and instruction codecs.
- **VPN** — current Torii profile, quote, session, receipt, and finalized
  reconciliation contracts. macOS and Linux ship native tunnel controllers;
  Windows can inspect Torii VPN state, but Connect remains unavailable and
  fails closed because no native Windows controller ships in this release.
- **SCCP** — typed public capabilities, registry, and bounded recent-message
  pages, with exact NetworkId matching, filters, and cursor navigation. Public
  metadata does not grant bridge authority or verify proofs.
- **Offline** — authenticated load issuance/finality/epoch and ledger
  finality/epoch evidence reads. Original Norito bytes can be saved for independent
  verification; HTTP success does not establish an offline balance or settlement.
  Retired readiness routes and device/payment actions remain absent.
- **Explorer / Stats** — canonically authenticated explorer metrics plus public
  explorer projections and Nexus lifecycle data. Wallet screens do not request
  operator-only Sumeragi or configuration endpoints.

Removed pre-release surfaces include faucet adapters, confidential v1/v2
wallet formats, proposal-era Parliament workflows, old SCCP chain-specific
provers, raw Solana/TRON/BSC/TON signing, unauthenticated Kaigi event streams,
and plaintext secret migration.

## Network profiles

TAIRA is the default profile:

```text
Torii:        https://taira.sora.org
chainId:      fc56984b-2be7-431d-840e-21514d1883f0
NetworkId:    discovered from account capabilities and the genesis block
I105 prefix:  369
```

Electron verifies both identity sources and stores a per-endpoint pin. The official TAIRA profile follows verified testnet resets automatically. Other endpoints keep their first verified identity until you confirm a change in Settings. Writes require the exact TAIRA or Minamoto release profile and its advertised operations. Custom endpoints support reads.

## Read-only live contract gate

Start with `npm run verify:testnet:public` for credential-free health, readiness,
exact NetworkId, SCCP reads, and the advertised Kaigi/offline operation inventory.
This does not authorize writes or establish monetary readiness. See
[testnet testing](docs/testnet-testing.md) for the current target and limits.

The live gate validates the current OpenAPI inventory and governance contract.
Governance reads are canonically authenticated, so provide a test wallet whose
secret is authorized for this read-only check:

```bash
E2E_ACCOUNT_ID='<canonical-I105-account>' \
E2E_PRIVATE_KEY_HEX='<ed25519-private-key-hex>' \
npm run verify:live:taira
```

`E2E_TORII_URL` may select another reviewed deployment of the same exact
network. The first-release live gate uses Ed25519 canonical authentication.

The gate does not submit a transaction. Never place credentials in committed
files or command output.

## Packaging

```bash
npm run dist:mac
npm run dist:win
npm run dist:linux
```

macOS VPN packaging requires the current `SoraVpnController.app` and packet
tunnel artifacts produced by `npm run build:vpn:macos-controller`; no legacy
bundle layout is accepted. See [RELEASE.md](./RELEASE.md) for release-source and
platform-signing requirements. Linux packages ship their native VPN controller.
Windows packaging remains supported for wallet use and Torii VPN-state
inspection, but it does not include a native tunnel controller, so Connect is
disabled and fails closed on Windows.

## Architecture

- `electron/main.ts` — window, permissions, secure-vault IPC, and VPN runtime
- `electron/preload.ts` — typed current Torii/SDK boundary and signing flows
- `electron/endpointInspector.ts` — network evidence and operation inventory
- `src/services/iroha.ts` — renderer-facing typed bridge calls
- `src/stores` — non-secret session and feature state
- `src/views` — wallet feature surfaces
- `scripts/iroha-sdk-current.mjs` — direct sibling-SDK contract verification
- `scripts/e2e/taira-api-smoke.mjs` — authenticated read-only live API gate
