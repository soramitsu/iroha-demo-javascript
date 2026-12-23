# Testnet testing

## Public testing paused during BOI recovery

As of 2026-11-08 22:09 UTC, this lane has stopped public Taira probes and
maintenance while Core completes BOI recovery. No rollout to seats 2–4 is
planned. Wait for Core's explicit all-clear and coordinate a window in the
[shared lane log](/Users/takemiyamakoto/dev/boi_poc_env/.codex-artifacts/claude-codex-boi-ready-20261104/claude-takeover-lanes-20261108.md)
before further public testing or host work. Endpoint Healthy/Ready checks do
not establish uninterrupted writes or BOI readiness. The public results below
are historical qualification evidence, not an all-clear. Local Kaigi testing
remains available independently.

## Ready now: local Kaigi testing

On this Mac, open these files in order:

1. `output/Start local wallet testnet.command` — starts the existing VM and waits
   for all four validators to report Ready.
2. `output/Launch local wallet testnet.command` — opens the funded host wallet.
3. `output/Launch local Kaigi guest.command` — opens the independent funded guest.

In the host window, open Kaigi and choose **New meeting**. Paste its invite into
the guest window and choose **Join now**. Both windows enter muted with the camera
off; use **Unmute** and **Start video** in each. Use **End meeting** in the host
window when finished. Close both wallet windows and use
`output/Stop local wallet testnet.command` when you no longer need the validators;
it preserves their genesis, configuration and history. The local network can
consume substantial CPU for background proof work. Both profiles are already
configured for the exact local network;
keys remain in their OS-backed vaults. The launchers use normal camera and
microphone permission handling. Automated qualification used synthetic media.

The full local API preflight, real finalized lifecycle, mid-call four-validator
restart, and visible two-window video checks passed. The last recorded call ended
at block 27. All eight native regressions also passed.

## Public API qualification and testing after the hold

The public Taira primary at `https://taira.sora.org` was upgraded successfully on
2026-11-08 at 21:47 UTC. It passed Healthy/Ready with the pinned NetworkId and all
15 required operations, including the five offline wallet-original GETs and both
Kaigi call/detail and signal GETs. The deployment also includes the Strict
startup signal-index repair. Authentication and protocol rules are unchanged.

After the hold is lifted and a window coordinated, open
`output/Check public Taira testnet.command` for a credential-free read check
using the verified wallet build. The final check passed all 15 operations and
all three typed SCCP reads at height 12,517; its report is
`output/testnet-public-check-20261108T214819Z-5983.json`.

The real Electron SCCP screen also passed in an independent vault-backed test
profile. It showed height 12,517, three catalogued networks and zero configured
route revisions, matching the live typed registry. Both activation gates were
false. The run recovered from explicit temporary HTTP 429/503 read failures
within bounded retry windows; use **Refresh** if the public screen reports a
busy state. No public transaction was submitted, and the funded local profiles
were untouched. The report is
`output/testnet-public-wallet-ui-2026-11-08T21-58-29.659Z.json`; its screenshot is
`output/testnet-public-sccp-wallet.png`. The sending-paused banner is expected
for this new account, which was not registered on public Taira; this verifies
public reads, not authenticated write readiness.

The wallet is an Electron client; its SDK and UI changes are delivered through
the local build. Public API testing does not register or fund the local accounts
on Taira, activate external SCCP transfers, or enable offline payments. The
public check does not test authenticated reads or transaction finality.

The other three public validators retain their existing binaries. The original
public ingress now points to the upgraded primary; re-run the preflight after
any future ingress change. The server's original history, configuration and
custody are preserved, and all four validators passed Healthy/Ready checks.
The final deployment receipt is
`output/testnet-ovh-seat1-rollout-final-20261108.json`.
The generic Kagemusha enrollment and Kaigi relay routes remain different
contracts and are not fallbacks.

## Deployment identity

The deployment verified on 2026-11-08 had the following identity.

```text
chainId:      fc56984b-2be7-431d-840e-21514d1883f0
NetworkId:    hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774
I105 prefix:  369
```

The pin was reconciled on 2026-11-08 with the independently retained deployment
identity in sibling `../boi_poc_scenarios/networks/taira-identity.json` and that
repository's October 22 reset record. The public SCCP capabilities response
agreed with its exact NetworkId bytes. The wallet discovers the current value from the two public identity sources. Electron main verifies the sources independently and refreshes the official TAIRA pin when a reset changes the genesis block.

Before wallet creation, the SDK reads the public account capabilities. The wallet
compares their NetworkId and I105 prefix with the selected profile and checks
the NetworkId against the hash of block 1. Missing or conflicting evidence
keeps writes disabled. The governance view reads its capabilities with canonical authentication. Governance upgrades can advertise additional routes and
proposal kinds. Each wallet operation still requires its own contract and
advertised OpenAPI dependencies. Settings also
discards a pending candidate check if the selected account changes before its
response arrives.

Existing saved profiles retain their selected NetworkId. In Settings, select
**TAIRA Testnet** to explicitly use the current profile. Accounts and balances
from a previous genesis do not become current-network accounts or balances.

## Public commands after the hold

```bash
npm run verify:testnet:public
npm run preview
```

`preview` runs the existing build. After source changes, run `npm run build`
first. For this validation, an isolated wallet checkout uses the clean sibling
Iroha commit `a0029f1b3fc69b47caae7bdcba2d94b81e1fee43`, which includes the
SDK correction for exact uppercase native SCCP hex fields. The local
`output/testnet-isolated-build.json` records the two checkout paths. The native
build must match that entire sibling tree; it cannot reuse an older source
fingerprint. Concurrent changes in the main development checkout do not alter
this pinned build.

The native OpenAPI and startup-index changes are retained separately in
`../iroha-testnet-openapi`, on `codex/testnet-openapi-20261108`. The canonical
`../iroha` working tree was not modified for this work. Exact patch identities
and qualification records are in `output/testnet-openapi-patch-20261108.json`
and `output/testnet-kaigi-index-patch-20261108.json`. The public maintenance
binary preserves the separately verified OVH source and retained transforms
described below.

The public preflight makes credential-free reads only. It checks liveness,
readiness, advertised operations, the independently cross-checked NetworkId, and all three typed
SCCP read APIs. It reports both SCCP launch gates separately from API success.
For another trusted test endpoint, explicitly supply `E2E_TORII_URL` and its
independently verified `E2E_NETWORK_ID`; a mismatch fails the check.

After `npm run build`, run `npm run e2e:wallet:local -- written --public-preset`
to check the public TAIRA preset in Create Wallet before using the local
onboarding fixture. `npm run e2e:wallet:local -- encrypted` exercises encrypted
backup and restart. `npm run e2e:kaigi:local` opens two disposable Electron
wallets with synthetic media and a loopback Torii fixture. Each smoke check
uses its own temporary profile and test vault key.

For public Kaigi create/join/end testing, use a dedicated funded Taira
test account. The normal UI uses the canonical
`kaigi.universal` domain. Native `CreateKaigi` additionally requires domain
ownership or its exact `CanModifyDomainMetadata` permission; registration and
funding alone do not confer this authority. Provision a missing domain through
the current `EnsureAlias` plan/apply workflow and delegate only the required
domain scope. Raw domain registration is reserved for genesis.
`npm run verify:live:taira` additionally checks authenticated read contracts
using runtime-only `E2E_ACCOUNT_ID` and `E2E_PRIVATE_KEY_HEX`. The public
preflight does not replace that authenticated gate or finalized write evidence.

Ordinary test accounts are registered and funded without global ledger-reader
privileges. Confirmation uses the current SDK's global, state-resolved `Applied`
contract, the exact committed transaction, and two identical containing-block
records around the confirmation read. It never accepts queue/cache status or
`Committed` alone. The confirmed height is that transaction's block height;
this peer-reported result is not independent consensus-certificate verification.
Explorer transaction and block hashes use exact checked `hash:…#…` literals;
the wallet validates their uppercase encoding, checksum and marker bit before
projecting digest bytes into local receipts. Pipeline status hashes remain raw
lowercase hex. Rejection details use exactly `{reason, message}`, with `reason`
carrying the native encoded original. Retired response shapes are rejected.
Global explorer metrics are not part of write confirmation: their genesis-only
`CanReadAllLedgerData` permission is unavailable to ordinary new accounts.

Offline evidence reads need an authorized test wallet and exact scheme, wallet,
load or ledger identifiers. Original Norito evidence must still be independently
verified. Deploying a Torii node does not create those issuer/device records or
enable offline payments.

## Additional networks

Current SCCP only admits Ethereum mainnet, BSC mainnet, and TON mainnet external
profiles. Sepolia, BSC testnet, and TON testnet transfers require explicit protocol
profiles and qualification in the sibling Iroha project. Changing an RPC URL or
relabeling a mainnet profile cannot enable them. Taira's Parliament binding and
reconciliation launch gates were both false during this check.
The user requested both wallet API testing and external testnet transfers.
The [SCCP deployment audit](sccp-testnet-deployment.md) records the required
profile, verifier, locked-contract and governed activation work. RPC availability
or an EIP-2537 probe alone does not establish a usable SCCP route.

A separate `wallet-testnet-20261108` Lima VM runs on this Mac:
Debian 13 AArch64, 9 vCPUs, 48 GiB RAM, 128 GiB disk, no host mounts. The
Virtualization framework reported nested virtualization support, and the guest
returned KVM API 12 with the required cgroup v2 controllers. The clean server
source at `/opt/iroha-src` is pinned separately to
`9f360917981968ddbfbabb4b53ad97ec0596d2a4`. The baseline daemon, CLI and Kagami
build passed. Immutable baseline binaries were retained before applying the
OpenAPI inventory repair, whose daemon build, replay and local deployment passed.
The exact patch
identity is recorded in `output/testnet-openapi-patch-20261108.json`.

The four-validator permissioned API development network was generated by the
current `kagami localnet` command with OS-generated keys. All four validators
passed native health, readiness and exact genesis identity checks. Its connection
is recorded in `output/testnet-local-api-connection.json`:

```text
Torii:        https://127.0.0.1:29543
chainId:      f77198e6-53a9-4211-989b-5f77209bda5e
NetworkId:    hash:203094BEFC34408520C1B519FC2058CFE6CA0EE6066993FB5850C7356B38E1B3#A694
I105 prefix:  369
```

Three dedicated accounts have been registered and funded with 100,000 test XOR
each, without global ledger-reader privileges. The real Electron wallet passed
authenticated balance and SCCP reads, and its startup connection indicator is
green. `output/Launch local wallet testnet.command` opens the isolated pinned
wallet build with the host profile. Signing material remains in the OS-backed
vault; the profile stores only public account and connection data.
`output/Launch local Kaigi guest.command` opens a separate funded and configured
guest profile, allowing two wallet windows at once. Start the existing VM and
its four validators with `output/Start local wallet testnet.command` before
opening the host and guest launchers. That launcher is idempotent and passed
against the deployed services; it refuses to create a replacement network.
The boot-enabled `iroha-wallet-testnet-api.target` owns four services and retains
the original genesis, normal snapshot settings and history.

The current daemon includes the OpenAPI inventory correction and the Strict
startup signal-index repair. SHA-256:
`ac8c7894e024075d89537d213d0da7a57b8f877c7b2286d24ee72f05e0fc174d`.
It replayed all 15 existing blocks from genesis with no divergence. The
qualification left 276 original history files and 264 copied files unchanged;
all 16 canonical frame files also remained unchanged through installation.
All four validators then reported Healthy/Ready with the exact expected identity.
`output/testnet-local-index-upgrade-20261108.json` retains this evidence, and
`output/testnet-local-index-preflight-20261108.json` passes all 15 operations.

Kaigi Create, Join and End previously finalized in blocks 13–15 after native
`EnsureAlias` provisioning of `kaigi.universal` and the three exact domain-scoped
permission grants. Signal polling exposed an incomplete native history index
after restart. The deployed correction reconstructs that structural index during
the existing Strict startup audit; missing history and Fast startup remain
unavailable, and request reads never scan history to repair it. The real wallet restart regression passed: Create and Join finalized in blocks
16 and 17, all four validators restored their normal snapshot at height 15 and
retained tip 17, and authenticated polling recovered and decrypted the exact
previous WebRTC answer. End then finalized at block 18. Original journal files
were unchanged by the restart.

The actual two-window UI test also passed: New meeting, pasted invite, Join now,
both visibly playing remote videos, finalized End at block 27 with its exact
transaction receipt, native `ended: true`, and guest Leave. This used Chromium synthetic audio/video devices with the production
permission handlers; it does not verify physical camera or microphone hardware.
The reports and reviewed screenshots are recorded in
`output/testnet-local-live-results-20261108.json`. All eight focused native Rust regressions passed, and all 11 source hashes
were unchanged after testing. Fresh health, readiness, exact binary and
NetworkId checks passed on all four peers at retained height 27. The final
evidence is `output/testnet-local-qualification-20261108.json`.

The local TLS CA is trusted only by the dedicated testing process, not installed
in the system trust store. This local certificate is valid through
2026-11-15 13:26:37 UTC; testing after that date requires certificate renewal.
The original separate NPoS generation at port 29443
is preserved with its own identity and history. It correctly remains unready
because generic localnet generation supplies no native beacon custody/session.
No readiness or custody check was weakened. The permissioned network does not
qualify NPoS. A complete Taira/Inrou workload rehearsal remains a separate
workflow through `../iroha/scripts/taira_devnet.py` and requires its real guest
canary inputs. Neither local network is public Taira.

The public primary upgrade completed with the original ingress restored.
A verified healthy peer served traffic during maintenance. This task has
submitted no public-chain transactions.
Public Taira has retained history and other active work;
its destructive reset coordinator is not an upgrade mechanism. Minamoto is
mainnet and is not a test target.

## OVH deployment evidence

The retained OVH SSH configuration uses port **2222** and a pinned host key.
The read-only inspection on 2026-11-08 found all four validator services healthy
and ready, with the expected public NetworkId. Their release paths name source
`59db2e29177c68f59da81d2cc228e2eb7dcc882e`; per-seat executable hashes are
retained in `output/testnet-ovh-inspection.json`. The initial disk check was 96% full with 40 GiB available; a later read-only
check found 76 GiB available. Those initial observations made no changes.
The subsequent guarded rollout and its retained-history evidence are recorded
separately below.

The deployed source tree is now available locally: all 28,083 unique blobs were
present in the bounded Git inventory check. Earlier source-recovery blockers
were superseded by the operator's signed recovery evidence. This establishes
source availability, not candidate build, replay or rollout qualification.
The offline handler file and relevant Kaigi DTO fields match the pinned current
source, so the inventory repair can remain a narrow OpenAPI maintenance change.

The retained OVH build-input manifest also records the existing
`names-route-wire-limit.patch` and `provider-archive-prefix-cursor-v3.patch`
transforms beyond that named source commit. Their effective patch digest is
`72ebb814affc0c958772bab6db4bc3536c394baf1fcf74b8ceb70e939455e792`.
`output/testnet-ovh-build-inputs.json` records that inventory. It is not a
per-seat executable attestation. A maintenance candidate must preserve the
actual running source and release custody. Bare commit `59db2e…` plus the
OpenAPI patch would omit retained deployment inputs.

The exact deployed `4d1c295e…` binary passed native `--check-replay` on an
independent copy of the retained Taira capture. It authenticated the snapshot at
height 12,508 and reproduced the captured durable tip at height 12,509 with no
divergence or missing history. The check used an isolated process with network
access disabled; public validators and stores were unchanged. This validates
that captured snapshot and suffix with the baseline binary, not the patched
candidate or a full replay from genesis. Its native report is retained in
`output/testnet-ovh-baseline-replay-20261108.json`.

The OVH maintenance build is isolated from the running validators and starts
from the fully verified retained source plus its recorded transforms and the
OpenAPI repair. All 31,049 source paths matched their expected identities before
the repair was applied. Its offline build uses a private network namespace and
a bounded 36 GiB filesystem; the original source and Cargo cache are read-only.
Candidate configuration, storage, replay and rollout checks subsequently passed
as recorded below.

The OpenAPI-only candidate subsequently passed the same copied-snapshot replay:
height 12,508 through 12,509, the same 154-row Kagemusha inventory digest, and
all 14,193 capture files unchanged. Peak resident memory was 694,196 KiB under
the existing 8 GiB validator limit. Its report is
`output/testnet-ovh-openapi-v3-replay-20261108.json`. The capture also contains
embedded original frames for all 12,509 heights, without evictions or missing
frames. Availability alone does not prove the reconstructed index is complete.
The final candidate adds the Strict-startup index correction. Its release build
passed with SHA-256
`77c236e7ec998a70b0cba81819bb483db72a4ce16f40699a75f5111c4adccaf6`.
Configuration compatibility and copied-storage checks passed. A disposable
read-only diagnostic linked against the exact shipping native data-model library
also validated every original carrier's canonical encoding, height/hash/parent,
execution-context version, complete output/Merkle structure, and Network input
count. All 12,509 frames and 13,686 inputs passed, with all capture files unchanged.
The final snapshot replay also passed, reproducing height 12,509 and the same
154-row Kagemusha digest without changing the capture. Peak resident memory was
716,392 KiB, within the existing 8 GiB validator limit. These results are recorded
in `output/testnet-ovh-index-candidate-replay-20261108.json` and
`output/testnet-ovh-index-native-probe-20261108.json`.
The final public rollout passed at 21:47:51 UTC, followed by an independent
verification at 21:47:56. A fresh stopped-history copy replayed snapshot 12,516
through tip 12,517 without divergence or missing history. The native carrier
probe validated all 12,517 frames and 13,694 inputs. The retained block-hash
prefix was unchanged after activation. The primary runs the exact candidate
above; the other validators, custody and source configuration are unchanged.
Original nginx bytes were restored, and public Healthy/Ready, exact identity and
all 15 operations passed. The complete receipt is
`output/testnet-ovh-seat1-rollout-final-20261108.json`.

Earlier attempts recovered safely after a short startup observation window,
transient SCCP read failures and an asynchronous nginx reload race. The final
controller allows 1,200 seconds for observed cold startup, handles HTTP 429/503
within a 60-second read budget while honoring valid Retry-After guidance, and
waits for replacement accepting nginx workers before checking public routes.
Identity, schema, operation, custody and history checks remain required. Its
25 focused controller tests and live listener-generation checks passed. Only
fully audited, completed task-owned disposable replay copies were reclaimed;
original history, current copies, immutable binaries and receipts were retained.

The final isolated wallet verification passed lint, both typechecks and all
1,062 tests across 110 files. The validated checkout's log is
`output/testnet-final-verified-current.log`; its path and source comparison are
recorded in `output/testnet-wallet-validated-source.json`.
