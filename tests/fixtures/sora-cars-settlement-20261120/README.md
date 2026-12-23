# SORA Cars settlement signing request (November 20, 2026 capture)

This directory is the committed form of the IrohaConnect capture in which the SORA Cars game asks a wallet to sign its race settlement. `tests/soraCarsSettlementFixture.spec.ts` and `npm run verify:sora-cars-settlement` use it as a saved-capture regression for the wallet's frame codec and settlement review.

The request is a single `SettleGameSessionV1` transaction of 2,719,809 bytes. Torii relays it to the wallet in one 2,720,281-byte encrypted frame, about five times the wallet's ordinary 512 KiB frame ceiling.

**Status, December 23, 2026: historical.** IrohaConnect v1 now agrees session keys with ML-KEM-768. This capture's Open frame carries a 32-byte X25519 key, so the current codec refuses it and the session below can no longer be reproduced. The spec checks that refusal and runs its frame checks on a synthetic session. Its account IDs also use the retired form. `npm run verify:sora-cars-settlement` therefore fails until a new capture is recorded. The committed files and digests are unchanged.

## Files

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `capture.json` | 5,662 | `56ad610143d9bc2924d067caf1aef4eb77e5df8244df4d0c8065b62925cf79fb` |
| `torii-relayed-game-connect-open.nrt` | 718 | `c2b8948b20a594cf8a08249c5d8d64c80d4e97e04dd4cad94adce6045f7e51c9` |
| `unsigned-settlement.nrt.br` | 252,115 | `4a88a3726d91b600529a632c217cf9455af8265983a39b60487a1dc6609ed55e` |
| `torii-wire.json` | 1,008 | `dc908cfb78ce5b5b514ec6a0c4635e89901e0479eb0ce5adb7f083dfb02b93c7` |

- `capture.json` is the manifest (schema `iroha.wallet.game-settlement-fixture.v1`). It pins every file here, the decompressed payload, the relayed request frame, the expected review terms and the provenance of the capture.
- `torii-relayed-game-connect-open.nrt` is the game's Open frame as Torii's wallet egress re-encoded it, copied verbatim.
- `unsigned-settlement.nrt.br` is the unsigned transaction, Brotli-compressed. It decompresses to 2,719,809 bytes with SHA-256 `d1f381b733c6cbf8e743765d532783e90fc9b124640dcc545a89c2b9191cbbb2`. Its Iroha payload hash, the value a wallet would sign, is `c73e3eba38f75f7d6459443a7a7689a5a42d863e73fe7377816cbc8c5d6ad909`.
- `torii-wire.json` is the relay receipt, copied verbatim. It records the digests of both frames Torii's codec emitted toward the wallet.

## The request frame is derived, not committed

The relayed request frame is ciphertext and does not compress, so the repository holds only its length and digest: 2,720,281 bytes, SHA-256 `f871d5d658f4d94c84cea3111b9f17a911db43bf44d2a67a8880608c03f2884f`. The same digest appears in `torii-wire.json`.

The frame is reproducible byte for byte from the two committed inputs with the wallet's own codec (`src/utils/soraswapConnectWire.ts`):

1. Decode the Open frame to obtain the session ID and the app's X25519 public key.
2. Derive the direction keys with the public wallet transport key below.
3. Encrypt a `sign_request_tx` envelope carrying the decompressed payload, direction app to wallet, sequence 2.
4. Encode the ciphertext frame and hash it.

Both the spec and the checker do this and require the recorded digest. They then decrypt the frame and require the exact payload back.

## Why this is public test material

Nothing here is secret or spendable.

- **Network.** The transaction is bound to the fixture network of the native game corpus, NetworkId `hash:97104D6D…B595#D2D3`. The signed game pins a different identity, recorded here as `wrongNetworkId`. The account literals are rendered with I105 prefix 753, which Minamoto also uses; the NetworkId inside the transaction, not that prefix, is what binds it to a network.
- **Transaction.** It is unsigned and was never submitted. No wallet returned a signature for it.
- **Transport key.** `55` repeated 32 times is the fixed X25519 key of the game's test wallet counterpart (`scripts/fixtures/connect-wallet.mjs` in SORA Cars). It only decrypts this fixture session.
- **Accounts.** The authority is the Ed25519 key whose seed is `0b` repeated 32 times, and the deliberately wrong authority uses `0c`. Both are test seeds 11 and 12 of the native game corpus (`crates/iroha_data_model/tests/game_v1_codec/semantic.rs`). The spec checks that they produce the two account literals in the manifest.

## Regenerating

The sources live in the SORA Cars qualification workspace, which is not part of this repository:

```sh
node scripts/build-sora-cars-settlement-fixture.mjs \
  /path/to/sora-cars/output/reviews/live-staking-qualification-20261120/wallet
```

The script verifies the SHA-256 of every source before writing: the source manifest `wallet-capture.json` (`73393be4c2ae38ea6d82896ae5673febcf2b6e807fcb1cd8bd2500b176d450c3`), the four captures it names, and the evidence document `docs/live-staking-qualification-20261120.md` as committed in SORA Cars `5f11960d` (`66a0e618516156968b39592219f14bdc5bcde44639648fafe83420c16f30427b`). The signed revisions under `provenance.revisions` are read from that document. Pass `--evidence-doc <path>` if the document is stored elsewhere.

The output depends only on those sources, so a second run writes identical files. `--check` compares against the committed files and writes nothing. Setting `SORA_CARS_SETTLEMENT_EVIDENCE_DIR` to the same directory makes the spec run that comparison.

Brotli parameters are fixed: generic mode, quality 11, window 22, size hint equal to the payload length. The committed file was produced by the Brotli 1.2.1 encoder bundled with Node 26.13.1. A different encoder version may emit different compressed bytes for the same payload; the decompressed digest above is the invariant.

After regenerating, run both checks:

```sh
npx vitest run tests/soraCarsSettlementFixture.spec.ts
npm run verify:sora-cars-settlement
```

The checker also accepts the original evidence manifest, which carries the captured request frame itself:

```sh
node scripts/qualify-game-settlement-review.mjs /path/to/wallet/wallet-capture.json
```

## Provenance

The capture comes from the SORA Cars live staking qualification of November 20, 2026. `capture.json` records the source manifest and evidence document digests, the signed revisions the evidence document lists, and the relay receipt's validator source (`371f95f6e68fbde48bf63726194e91f2838ec9f4`), library digest and harness digest. The source manifest does not itself name the game revision that emitted the frames; the revisions are those the evidence document states for the qualification as a whole.
