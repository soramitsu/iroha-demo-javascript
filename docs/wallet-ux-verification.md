# Wallet UX implementation and verification

Date: 2026-09-05

The planned wallet interfaces are implemented. Animated sakura, Sora typography, coral accents, and distinct light/dark palettes are preserved. Native System / Light / Dark appearance, the normal production build, and both compiled-wallet backup flows have passed verification. The final full-suite rerun also passed; all five implementation and local-verification milestones are complete.

## Implemented behavior

| Area | Result |
| --- | --- |
| Appearance | Electron `nativeTheme` owns effective appearance, native dialogs, and window background. The selected preference persists before rendering; System follows OS changes. Sakura retains theme colors, pointer behavior, reduced-motion handling, and background suspension. |
| Navigation and surfaces | Translucent outer shell with flatter interior sections; labeled desktop navigation; collapsible Services that opens for active service routes; Settings and Wallets outside scrolling navigation; Advanced inside Settings; accessible smaller-width drawer. Long translated labels wrap with language-aware hyphenation. First-run setup has no empty sidebar or oversized introduction. |
| Wallet and activity | Wallet/Send share configured-asset/canonical-XOR selection across holdings. Quantities stay exact; loading, errors, missing holdings, and zero balances are distinct. Wallet shows five recent entries, Activity paginates by 25, and authenticated detail drawers display only evidenced identifiers, amounts, status, rejection, fees, and blocks. |
| Transfer review | Typed prepare/confirm/cancel operations keep frozen drafts and fee intents in preload behind opaque tokens. Reviews show maximum fees and separate debit limits by asset. Confirmation rechecks endpoint/operations and re-quotes before signing. Expiry, changed fees, replay, cancellation, duplicate submission, and uncertain finality are handled explicitly. |
| Creation and backups | Create → Back up → Finish defaults to 24 words and the endpoint's explicit supported signing default. Written backups require three random word checks; encrypted backups require reopening and password verification. Strict bounded JSON, asynchronous scrypt (`N=131072`, `r=8`, `p=1`, 256 MiB ceiling), AES-256-GCM, authenticated headers, exact password bytes, cancellation, and expiring import tokens are enforced. Decrypted phrases never return through encrypted import; confirmation stores the exact previewed key in the OS vault. |
| Receive and localization | Plain receive instructions, account/network context, technical details, Copy address, Save QR, and capability-dependent Share QR with truthful outcomes. Japanese editorial corrections and affected English flows are in source tables; 107 wallet-flow keys cover all 33 locales. Generated runtime catalogs contain 2,451 keys. Incorrect generated Wallets labels were corrected across modern locales. |

Saved key-only wallets do not offer mnemonic export. No plaintext backup-file importer, historical SDK fallback, or compatibility adapter was introduced. Pending transaction status survives route navigation in preload memory; it is not durable across application restart.

## Verification results

| Check | Result and evidence |
| --- | --- |
| Normal full verification | `npm run verify`: lint, renderer/Electron type checks, **933 tests in 106 files**, with current SDK hooks and the unchanged source/distribution equivalence gate. [Log](../output/wallet-ux-verification/normal-verify.txt) |
| Production build | `npm run build`: current SDK publication, runtime catalogs, main/preload/renderer bundles, compiled revision check, native compilation and verified native publication. [Log](../output/wallet-ux-verification/production-build.txt), [native manifest](../output/wallet-ux-verification/native-build-manifest.json) |
| Compiled written-backup flow | **9 checks passed**, zero page errors: endpoint default, real 24-word native derivation, three-word verification, OS vault save, absence of renderer secrets, native theme persistence, exact identity/connection after restart, and a fresh canonical authenticated assets read proving vault decryption. [Results](../output/wallet-ux-verification/production-wallet-written-flow.json) |
| Compiled encrypted-backup flow | **13 checks passed**, zero page errors: real preload encryption, ciphertext-only file write, reopening, wrong-password rejection, exact-identity verification, opaque import confirmation and replay rejection, vault storage, secret-persistence checks, native themes, and authenticated reads after restart. [Results](../output/wallet-ux-verification/production-wallet-encrypted-flow.json) |
| Native publication boundaries | **57 tests passed**, including seven publication cases for isolated paths, current-source validation, verification-before-copy, failure cleanup, output preservation, and release refusal. [Log](../output/wallet-ux-verification/native-publication-boundary-tests.txt) |
| Sibling SDK | Native verification **34 cases passed**, including six Electron subprocess cases; Node/browser account-bootstrap contract **18 cases passed**. Scoped SDK lint passed. |
| Sibling Rust | Shared account/route/schema suite **21 passed**; shipping production-router/OpenAPI integration **2 passed**, none ignored; focused Kiso profile transition regression **1 passed**. [Shared](../output/wallet-ux-verification/account-capabilities-shared-tests.txt), [router](../output/wallet-ux-verification/account-capabilities-router-tests.txt), [Kiso](../output/wallet-ux-verification/kiso-profile-regression.txt) |
| Route layout | All **17 routes × 2 themes × 2 desktop sizes** (1024×720, 1280×900): 68 combinations without document horizontal overflow. [Results](../output/wallet-ux-verification/browser-results.json) |
| Accessibility and motion | Axe WCAG 2 A/AA and WCAG 2.1 AA: **zero violations in 34 route/theme combinations**. Keyboard scrolling, drawer focus containment/Escape/return focus, sakura animation, reduced motion, and pointer transparency checked. This is not a claim of complete accessibility certification. |
| Localization | Japanese/Arabic Wallet, Send, Receive, Settings, and Wallets inspected in both themes. Additional **66 locale/theme navigation combinations** at 1024×720 have no clipped labels or overflow; settled German/light and Arabic/dark screens inspected. [Results](../output/wallet-ux-verification/navigation-locales.json), [53 localization tests](../output/wallet-ux-verification/navigation-localization-tests.txt), [35 shell/style tests](../output/wallet-ux-verification/navigation-wrap-tests.txt) |
| Native appearance/dialogs | Real Electron System/Light/Dark state, subscriptions, and persisted override before window creation passed. Actual macOS save dialogs were inspected in both themes; cancellation returned `cancelled` and wrote no file. [Appearance](../output/wallet-ux-verification/native-appearance.txt), [dialogs](../output/wallet-ux-verification/native-dialogs.json) |

The wallet suite covers funded default-Taira asset selection, multiple holdings, exact quantities, loading/read failures, activity pagination/details/context changes, fee changes, expiry, token replay, duplicate confirmation, cancellation races, per-asset debit limits, and uncertain finality. Backup coverage includes round trips, wrong passwords, tampering, malformed/oversized/plaintext files, cancellation, token expiry, and absence of plaintext/password persistence.

Compiled encrypted-flow tests control only native file-picker selections to temporary files; preload cryptography, main-process file access, and OS vault operations remain real. Interactive positive Save/Open checks were interrupted by the Mac locking; these are not claimed as manual verification. Service reads use local fixtures or unavailable states, and browser QR imagery was a visual fixture. No mutating live checks, deployment, or release installer packaging was performed.

## Root causes corrected

- Added the missing public first-release `GET /v1/accounts/capabilities` contract in the authorized sibling source, SDK, types, and OpenAPI. It exposes exact NetworkId/prefix, admitted algorithms, and an explicit Ed25519 default. The wallet intersects endpoint admission with complete wallet/native support and rejects identity mismatch or unavailable defaults; array order never supplies a default.
- Migrated Offline to the then-current public `getKagemushaReadiness()` contract and removed the retired manifest contract. That readiness contract was subsequently retired. The explicitly requested [current offline APIs](./sccp-offline-apis.md) now retrieve authenticated original evidence bytes without synthesizing readiness, balance, or settlement.
- Corrected Electron-vite's browser-condition injection into the signing preload and SDK bundling that relocated relative provenance helpers. Native entrypoints preserve the current ESM SDK layout; main is ESM.
- Corrected SDK provenance subprocess execution under Electron using Node mode and a 15-second deadline. Checksum/source failures remain closed.
- Native builds now publish outside the active sibling checkout. Both existing and newly built binaries must pass the current SDK source verifier before copying into wallet output; Windows probes exit before DLL cleanup. Release provenance is still required and never repaired by silently rebuilding an unreviewed source.
- Corrected Kiso to derive lane limits from the converted runtime profile. Updated the stale shared SoraCloud test inventory to the explicit current 35-command policy and corrected bootstrap visibility in the OpenAPI projection.
- Fixed late encrypted-import publication, stale transfer receipts after network changes, stuck holdings loading, and stale signing-capability responses. Saved key algorithms are preserved during discovery failures. Temporary derivation seed bytes are cleared.

The initial reduced-feature Torii unit invocation combined missing Connect definitions with unrelated stale unit fixtures. A dedicated integration target qualifies the actual public production router with shipping `node-api` features; it passes. This report does not claim the entire unrelated Torii unit suite passes.

The user explicitly authorized sibling changes. Unrelated ongoing sibling edits and Cargo.lock were preserved. Those concurrent edits repeatedly invalidated native source fingerprints; rebuilding current source resolved publication without weakening the source fence. Further sibling changes can require another native rebuild by design. The new bootstrap route still requires the corresponding server release; local qualification does not imply deployment to the public Taira endpoint.

## Repeat the compiled-wallet checks

```sh
npm run build
npm run e2e:wallet:local -- written
npm run e2e:wallet:local -- encrypted
```

Use a desktop with OS-backed secure storage. The harness creates isolated temporary profiles and loopback endpoints that accept reads only. It rejects Playwright debug logging before import and redacts secret-bearing actions/errors; recovery phrases and generated backup passwords are excluded from logs and screenshots. Rebuild if sibling source changes between checks.

[UI screenshots and audit artifacts](../output/playwright/wallet-ux/)
