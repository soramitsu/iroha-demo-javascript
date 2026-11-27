# SCCP external testnet deployment audit

Reviewed on 2026-11-08 against sibling Iroha commit
`a0029f1b3fc69b47caae7bdcba2d94b81e1fee43`. Sepolia and BSC testnet transfers
are **not deployment ready**. The isolated local API validation build is separately
pinned to `9f360917981968ddbfbabb4b53ad97ec0596d2a4`; its results alone do not
enable external transfers or qualify a public Taira upgrade.

A separately qualified public Taira API maintenance rollout completed on
2026-11-08 at 21:47:51 UTC. The ingress validator now runs the retained
`59db2e29177c68f59da81d2cc228e2eb7dcc882e` source and operator transforms plus the
reviewed OpenAPI and Strict-startup Kaigi index fixes. The public endpoint passed
health, readiness, unchanged exact NetworkId and all 15 required OpenAPI
operations, including the five authenticated offline-original reads and two
Kaigi reads. Current-history replay matched through block 12517; custody,
configuration, original ingress and the other three validators were preserved.
The [deployment receipt](../output/testnet-ovh-seat1-rollout-final-20261108.json)
records the exact binary, patches and checks. Both SCCP launch gates remain
`false`; no external contracts, route activation or public chain transactions
were performed. The external-transfer implementation and qualification blockers
below remain unchanged. See the [testing guide](testnet-testing.md) for the
available public and isolated local API tests.

Current native SCCP admits only `sora-taira`, `ethereum-mainnet`, `bsc-mainnet`,
and `ton-mainnet`. `crates/iroha_data_model/src/bridge/sccp.rs` explicitly tests
rejection of `ethereum-sepolia` and `bsc-testnet`; its existing codec identity is
captured by `bridge/sccp/captured_sccp_schema_tests.rs`. The closed external
network inventory contains three chains; this does not mean routes are active.
Retired tag `0x43` and domain `5` must remain unassigned.
Adding endpoint URLs cannot extend these protocol identities.

The other required changes cross these current owners:

- `iroha_sccp/src/light_client/profile.rs` has three append-only mainnet
  catalogs and corresponding active-profile state. Existing versions cannot be
  replaced with testnet parameters.
- `iroha_sccp_wallet/src/pure/evm.rs` signs EVM chain IDs `1` and `56`;
  `iroha_cli/src/sccp/evm.rs` checks RPC identity against them. RPC proof builders,
  native proof dispatch, registry/governance, and SDK decoders share the closed
  network inventory.
- `contracts/evm/sccp/SccpTairaXor.sol` rejects other chain IDs in its constructor.
  Creation code, runtime template, immutable locations, and CREATE2 addresses are
  bound through `scripts/contract_tooling/artifact-lock.json` and native
  `iroha_sccp/src/v1/evm_abi/deployment.rs`.

Current fork support also needs work. Sepolia is chain `11155111`; its official
configuration lists Gloas at epoch `353024`, activated on 2026-10-06. The native
Ethereum verifier currently supports only Altair through Fulu with a six-fork
schedule. [Sepolia network configuration](https://raw.githubusercontent.com/eth-clients/sepolia/main/metadata/config.yaml),
[Sepolia activation and genesis metadata](https://raw.githubusercontent.com/eth-clients/sepolia/main/README.md).

Gloas changes the light-client header to carry an execution block hash and changes
the committee, finality, and execution Merkle branches. Supporting current Sepolia
therefore requires native verifier, codec, and RPC evidence changes, with genuine
fork-boundary fixtures. [Official Gloas light-client specification](https://raw.githubusercontent.com/ethereum/consensus-specs/master/specs/gloas/light-client/sync-protocol.md).

BSC Chapel is chain `97`, with its own genesis and activation schedule. Its
configuration lists Jenner activation on 2026-10-29, while the current native
profile documents qualification through Mendel/Pasteur. Jenner needs a pinned
upstream rules audit and current evidence fixtures; this audit does not establish
that its header or finality rules are incompatible. [Official BSC chain configuration](https://raw.githubusercontent.com/bnb-chain/bsc/master/params/config.go).

Two independent production launch gates are still literal `false`:

- `iroha_core/src/smartcontracts/isi/sccp/parliament_iface.rs`:
  `parliament_binding_ballot_available()` requires the qualified binding ballot
  and original Parliament authority.
- `iroha_core/src/smartcontracts/isi/sccp/governance.rs`:
  `sccp_reconciliation_available()` requires the authenticated shared-pass
  positions and remaining work budget.

Consequently, a new binary and destination contract alone cannot register or
activate a route. Neither gate may be replaced with a test switch, assumed-empty
governance state, or synthetic certificate.

The smallest coherent implementation sequence is:

1. Define distinct testnet tags, domains, route IDs, source identities, and fork
   profiles across the native owners. Preserve existing selected definitions;
   publish changed semantics under new immutable definition identities as required
   by `specs/live_runtime_upgrades.md`. Do not regenerate old captured codec
   identities to make an incompatible change pass.
2. Implement the full proof, RPC, registry, governance, wallet/CLI, and SDK path;
   rebuild the locked Solidity artifacts. Verify genuine source evidence and
   cross-network replay rejection, alongside the existing network fixtures.
3. Complete and qualify the Parliament integration and reconciliation pass that
   open both gates. Qualify any public Taira candidate against its retained ledger
   history independently of the fresh local network.
4. Verify the selected external endpoints and current profiles, obtain runtime-only
   test signers and test gas, deploy the locked destinations, and enact matching
   route revisions through genuine governance. Bind all records to the exact Taira
   NetworkId and independently verified deployment identities.
5. Exercise both transfer directions, finality, accounting, and expiry/refund paths.
   Public metadata reads and HTTP success do not establish monetary correctness.

This was a read-only audit. No external contracts, routes, gate changes, or
protocol edits were deployed by this audit.

Read-only RPC access was verified separately: BSC testnet returned chain ID
`0x61`, and Sepolia returned `0xaa36a7` through
`https://public.1rpc.io/sepolia`. The provider's documented endpoint rejects
batched requests in this observation; individual `eth_chainId` and
`eth_getBlockByNumber` calls succeeded. [1RPC network documentation](https://docs.1rpc.io/using-the-web3-api/networks).
The local observations are `output/testnet-external-rpc-probe.json` and
`output/testnet-sepolia-single-probe.json`. These are connectivity observations,
not independent chain authentication or transfer qualification. No transaction
was submitted.

The launch-gate boundary was traced further at the same `a0029f1b` source pin.
It requires missing production owners, not merely calls to completed APIs.
The ballot crate's overview is stale about dependency wiring: Core already
depends on it for private E2 registration preparation. In
`state/parliament_registration.rs`, `arm_direct_parliament_registration` captures
an exact direct signed original, and `prepare_candidate_parliament_registration`
uses the genuine registration verifier while borrowing its original State cut.
The result has no codec or commit/enactment operation. This module explicitly
does not dispatch registration, persist credentials, accept invitations or seal
a roster; successor purpose-bound storage, funded verifier service and
cross-roster commitment uniqueness are still TODO(E2).

`state/parliament_candidate_testing.rs` also authenticates an immutable selection
from its original genesis instruction. That selection explicitly grants no
production qualification, SCCP or enactment authority. Core's `tx.rs` still
defers `AnonymousBallot` admission and execution because the authenticated
State/context adapter is unavailable. Executable registration, sealing, casting
and closure remain integration work. The existing timed-OVN reducer's
`construct_certificate` cannot supply the replacement ballot's authority:
`smartcontracts/isi/world.rs` refuses SCCP enactment because current
certificate/attempt records lack the genuine casting-open shared-pass anchor
`s0`. Certification or enactment time cannot substitute for that anchor.

Concrete candidate protocol entrypoints already exist:

- `registration::verify_registration_v1` and `context::ScopedBallotContextV1`;
- `ballot::AdmissionStateV1` and `precheck_admission_v1` for admission;
- `ballot::BlockBallotStateV1` and `decide_block_ballot_v1` for execution;
- `corpus::CorpusAccumulatorV1` and `build_closure_record_v1` for closure;
- `replay::verify_full_v1` for independent replay. Its authenticated reader of
  finalized blocks, complete input commitments, result commitments and
  seal/clock/closure outputs is separately still missing.

The smallest coherent engineering slice is to complete the existing E2 original
registration preparation with its purpose-bound storage and funded verifier
owner, then connect the other real entrypoints to authenticated Core state and
persistent outputs, with rollback, replay,
nullifier, ordering and adversarial tests. The original Parliament owner must
also implement the bounded G1–G3 due iterator and one carried work budget and
position cursor, process closures before openings, record `s0` at the actual
opening, and supply source-bound citizen eligibility and draws. The named
`governance::parliament::sccp_interface` module does not exist. Its current SCCP
seams return unavailability even when external state appears empty.

SCCP's R1–R6 accounting consumers are implemented. The existing
`governance_clock::advance_reconciliation` and `PauseEnactments::enact` require
the missing original shared-pass producer; an independent SCCP budget cannot
replace it. `specs/sccp.md` §10.1 also records outstanding owner agreement on
G2 closure/opening segments, capacity and positions. Any changed immutable
definitions must follow the repository's definition-identity policy.

Engineering completion is distinct from production qualification. The native
`PARLIAMENT_BALLOT_QUALIFICATION_V1` remains `None`; its owner-signed qualification
record, independent review, complete security ledger and attack assessment,
hardware/resource qualification, and finite full-attempt latency service
contract are not supplied by deploying a binary. The ballot design §12.2 permits
development of the genuine candidate protocol while qualification is pending,
but explicitly says changing availability constants cannot supply the missing
Core integration. External testnet profiles and destination contracts therefore
cannot, by themselves, unblock governed SCCP transfers.
