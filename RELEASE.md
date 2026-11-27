# Release

Releases are built from one immutable wallet tag and one explicitly selected
Iroha commit. The build always uses that commit's current
`javascript/iroha_js` tree directly; it does not install a cached SDK, restore a
historical Cargo lock, or patch the sibling source.

## Source inputs

Before creating a release, choose a reviewed, immutable 40-character commit SHA
from `hyperledger-iroha/iroha` and set the repository variable `IROHA_REF` to
that exact SHA. The release workflow checks out:

```text
<workspace>/iroha-demo-javascript  # protected wallet tag
<workspace>/iroha                  # exact IROHA_REF
```

That sibling layout is also the production dependency layout declared by
`package.json`.

Release jobs build the native addon from that exact source with
`IROHA_JS_NATIVE_BUILD_PROFILE=release`; the wallet's native-boundary check
requires the resulting provenance to name the same Iroha commit before it can
be packaged. CI installs the exact Rust 1.99.1 toolchain, primes dependencies
from the tracked lockfile, and then performs the authenticated native build
offline with the SDK's required single-job, non-incremental settings.

The workflow rejects moving refs, abbreviated SHAs, a wallet version that does
not match the tag, dirty checkout state, and an SDK missing the current exports
required by `scripts/iroha-sdk-current.mjs`.

Every draft also contains `SOURCE-IDENTITY.json`. Its
`sora.wallet.release-source.v3` record binds the signed wallet tag and commit to
the exact Iroha commit, all parent commits, repository tree, JavaScript SDK tree,
and current tracked `Cargo.lock` hash and size. The selected upstream commit
must report a valid verified GitHub signature in addition to exact SHA review;
an unsigned or unverifiable Iroha commit cannot enter a first-release build.

## Required verification

Prepare the JavaScript SDK in the reviewed Iroha checkout with its own
`npm ci` and `npm run build:dist`. Then verify the wallet with Node 24 or later:

```bash
npm ci
npm run prepare:sdk
npm run verify
npm run build
```

Run the authenticated, read-only TAIRA contract gate with a dedicated test
wallet:

```bash
E2E_ACCOUNT_ID='<canonical-I105-account>' \
E2E_PRIVATE_KEY_HEX='<ed25519-private-key-hex>' \
npm run verify:live:taira
```

This gate verifies the current OpenAPI inventory, exact NetworkId-bound
governance capabilities, explorer metrics, VPN profile, and typed public SCCP
capabilities/registry/recent messages. Offline evidence needs exact caller-owned
selectors; all five current authenticated reads are covered by the local HTTPS
Electron smoke fixture instead of probing arbitrary private records here.
It does not submit a transaction. A missing credential or unavailable required
route fails the gate; there is no diagnostic compatibility mode.

## Platform artifacts

- macOS x64 and arm64: DMG and ZIP
- Windows x64: NSIS and ZIP
- Linux x64: AppImage, DEB, and RPM

The macOS build stages `SoraVpnController.app`, the packet engine, and the
PacketTunnel extension before Electron packaging. The current `.app` layout is
mandatory.

Installer builds require `IROHA_JS_NATIVE_BUILD_PROFILE=release` and
`IROHA_JS_NATIVE_SOURCE_GIT_REVISION` set to the exact reviewed sibling
revision. The Windows signing check uses `WIN_EXPECTED_CERT_THUMBPRINT`
from the release certificate and checks trusted timestamps. macOS verifies
the stapled notarization ticket before uploading artifacts.

Native VPN tunnel controllers ship only in the macOS and Linux artifacts. The
Windows wallet can inspect Torii VPN state exposed through read-only wallet
surfaces, but it does not establish a native tunnel. VPN Connect remains
disabled and fails closed on Windows; this does not disable Windows packaging.

## Production signing

macOS:

- `MAC_CERTIFICATE_P12_BASE64`
- `MAC_CERTIFICATE_PASSWORD`
- `APPLE_DEVELOPMENT_TEAM`
- `APPLE_API_KEY_P8_BASE64`
- `APPLE_API_KEY_ID`
- `APPLE_API_ISSUER`

Optional macOS overrides:

- `APPLE_SIGN_IDENTITY`
- `APPLE_XCODE_SIGN_IDENTITY`
- `SORANET_VPN_HELPER_BUNDLE_ID`
- `SORANET_VPN_PACKET_TUNNEL_BUNDLE_ID`
- `SORANET_VPN_APP_GROUP_ID`
- `SORANET_VPN_MANAGER_DESCRIPTION`

Windows:

- `WIN_CSC_LINK`
- `WIN_CSC_KEY_PASSWORD`

The release workflow fails before building when either platform signing set is
missing. It also requires dedicated `TAIRA_E2E_ACCOUNT_ID` and
`TAIRA_E2E_PRIVATE_KEY_HEX` repository secrets and runs the authenticated,
read-only current-API gate before any platform build. Windows packaging must
verify the signature of the unpacked native `.node` addon as well as
executables. macOS packaging must verify the helper and PacketTunnel
entitlements after signing.

## Artifact provenance

The publish job signs every distributable, `SOURCE-IDENTITY.json`, and
`SHA256SUMS.txt` with GitHub OIDC through Sigstore. Each file has a neighboring
`<filename>.sigstore.json` bundle. The job verifies every bundle against the
protected tag workflow identity before upload and then compares the complete
remote asset inventory byte-for-name with the local inventory, so a retried
draft cannot retain stale artifacts.

Verify a downloaded file with the corresponding bundle:

```bash
cosign verify-blob '<artifact>' \
  --bundle '<artifact>.sigstore.json' \
  --certificate-identity 'https://github.com/hyperledger-iroha/iroha-demo-javascript/.github/workflows/release.yml@refs/tags/<tag>' \
  --certificate-oidc-issuer 'https://token.actions.githubusercontent.com'
```

Also verify the artifact hash against `SHA256SUMS.txt`, then verify that
manifest's own Sigstore bundle. Sigstore provenance does not replace Apple or
Windows platform signing.

## Cutting a release

1. Confirm both source commits are reviewed and the wallet tree is clean.
2. Set `IROHA_REF` to the exact Iroha commit SHA.
3. Run the local and read-only live gates above.
4. Create a signed annotated wallet tag matching `package.json`, for example
   `v2.0.1`, and push it without moving any existing tag.
5. Let `.github/workflows/release.yml` build the draft artifacts from the tag
   and exact `IROHA_REF`.
6. Download and smoke-test each draft package, verify platform signatures and
   `SHA256SUMS.txt`, then publish that exact draft.

For a manual rerun, dispatch the workflow from the same protected tag and pass
the same exact Iroha SHA. Never reuse a release tag with a different wallet or
Iroha source.
