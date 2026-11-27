// Regenerates tests/fixtures/sora-cars-settlement-20261120 from the SORA Cars
// live-staking qualification evidence (public fixture network, public test
// seeds, one unsigned transaction).
//
//   node scripts/build-sora-cars-settlement-fixture.mjs \
//     /path/to/sora-cars/output/reviews/live-staking-qualification-20261120/wallet
//
// Options: --check (compare with the committed files, write nothing),
// --out <directory>, --evidence-doc <path>.
//
// Every source file is verified against its pinned SHA-256 before anything is
// written, and the output is a pure function of those sources: running the
// script twice yields identical files. The relayed request frame is not
// committed (it is 2.7 MB of incompressible ciphertext); its recorded digest is
// reproduced from the committed files by scripts/qualify-game-settlement-review.mjs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  closeSync,
  fstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  brotliCompressSync,
  brotliDecompressSync,
  constants as zlib,
} from "node:zlib";

import { ed25519 } from "@noble/curves/ed25519";

const root = fileURLToPath(new URL("../", import.meta.url));

export const SORA_CARS_SETTLEMENT_FIXTURE_SCHEMA =
  "iroha.wallet.game-settlement-fixture.v1";
export const SORA_CARS_SETTLEMENT_SOURCE_SCHEMA =
  "iroha.wallet.game-settlement-capture.v1";
export const SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY = resolve(
  root,
  "tests/fixtures/sora-cars-settlement-20261120",
);

/** Paths recorded in the fixture, relative to the SORA Cars checkout. */
const SOURCE_MANIFEST_RELATIVE_PATH =
  "output/reviews/live-staking-qualification-20261120/wallet/wallet-capture.json";
const EVIDENCE_DOCUMENT_RELATIVE_PATH =
  "docs/live-staking-qualification-20261120.md";

/**
 * SHA-256 of every source this fixture is derived from. The evidence document
 * is the revision committed to the SORA Cars repository in 5f11960d.
 */
export const SORA_CARS_SETTLEMENT_SOURCE_DIGESTS = Object.freeze({
  "wallet-capture.json":
    "73393be4c2ae38ea6d82896ae5673febcf2b6e807fcb1cd8bd2500b176d450c3",
  "torii-relayed-game-connect-open.nrt":
    "c2b8948b20a594cf8a08249c5d8d64c80d4e97e04dd4cad94adce6045f7e51c9",
  "torii-relayed-game-connect-settlement.nrt":
    "f871d5d658f4d94c84cea3111b9f17a911db43bf44d2a67a8880608c03f2884f",
  "unsigned-settlement.nrt":
    "d1f381b733c6cbf8e743765d532783e90fc9b124640dcc545a89c2b9191cbbb2",
  "torii-wire.json":
    "dc908cfb78ce5b5b514ec6a0c4635e89901e0479eb0ce5adb7f083dfb02b93c7",
  "live-staking-qualification-20261120.md":
    "66a0e618516156968b39592219f14bdc5bcde44639648fafe83420c16f30427b",
});

/** Deterministic Brotli parameters for the committed unsigned payload. */
export const SORA_CARS_SETTLEMENT_BROTLI = Object.freeze({
  format: "brotli",
  mode: "generic",
  quality: 11,
  lgwin: 22,
});

/**
 * Public test vectors. None is a secret: the X25519 key is the fixed transport
 * key of the game's test wallet counterpart (scripts/fixtures/connect-wallet.mjs),
 * and the Ed25519 seeds are test seeds 11 and 12 of the native game corpus
 * (crates/iroha_data_model/tests/game_v1_codec/semantic.rs).
 */
export const SORA_CARS_SETTLEMENT_PUBLIC_TEST_VECTORS = Object.freeze({
  walletTransportX25519PrivateKeyHex: "55".repeat(32),
  authorityEd25519SeedHex: "0b".repeat(32),
  wrongAuthorityEd25519SeedHex: "0c".repeat(32),
});

const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_DOCUMENT_BYTES = 1024 * 1024;
const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;
const MAX_WIRE_BYTES = MAX_PAYLOAD_BYTES + 4096;
const DISPLAY_FIELD_KEYS = Object.freeze([
  "session",
  "profile",
  "outcomeCommitment",
  "winners",
  "feePayer",
  "feeAsset",
  "maximumFee",
]);

const sha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");

const readBounded = (path, maximum) => {
  const fd = openSync(path, "r");
  try {
    const info = fstatSync(fd);
    assert.ok(
      info.isFile() && info.size > 0 && info.size <= maximum,
      `${basename(path)} exceeds its bound`,
    );
    const result = readFileSync(fd);
    assert.equal(
      result.length,
      info.size,
      `${basename(path)} changed during read`,
    );
    return result;
  } finally {
    closeSync(fd);
  }
};

const readPinnedSource = (path, maximum, name = basename(path)) => {
  const expected = Object.hasOwn(SORA_CARS_SETTLEMENT_SOURCE_DIGESTS, name)
    ? SORA_CARS_SETTLEMENT_SOURCE_DIGESTS[name]
    : undefined;
  assert.ok(expected, `${name} has no pinned source digest`);
  const bytes = readBounded(path, maximum);
  assert.equal(
    sha256Hex(bytes),
    expected,
    `${name} does not match its pinned source SHA-256`,
  );
  return bytes;
};

/** Brotli-compress the unsigned payload with the fixture's fixed parameters. */
export const compressSettlementPayload = (payload) => {
  assert.ok(
    payload instanceof Uint8Array && payload.length > 0,
    "payload must be non-empty bytes",
  );
  const compressed = brotliCompressSync(payload, {
    params: {
      [zlib.BROTLI_PARAM_MODE]: zlib.BROTLI_MODE_GENERIC,
      [zlib.BROTLI_PARAM_QUALITY]: SORA_CARS_SETTLEMENT_BROTLI.quality,
      [zlib.BROTLI_PARAM_LGWIN]: SORA_CARS_SETTLEMENT_BROTLI.lgwin,
      [zlib.BROTLI_PARAM_SIZE_HINT]: payload.length,
    },
  });
  assert.ok(
    brotliDecompressSync(compressed, {
      maxOutputLength: payload.length,
    }).equals(Buffer.from(payload)),
    "Brotli round trip changed the payload",
  );
  return compressed;
};

const EVIDENCE_REVISION_ROWS = Object.freeze([
  ["nativeRuntime", "Native runtime"],
  ["originalPairedGame", "Original paired game"],
  ["gameTransport", "Game transport"],
  ["nativeAndSdkSuccessor", "Native and SDK successor"],
  ["gameWithRustWalletRegression", "Game with Rust wallet regression"],
  [
    "browserSdkWithToriiInteroperability",
    "Browser SDK with Torii interoperability",
  ],
]);

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

/**
 * Read the signed revisions from the evidence document: the six rows of its
 * "Candidate and proof" table and the signed wallet checker commit. Each must
 * appear exactly once as a full 40-character commit.
 */
export const parseEvidenceRevisions = (markdown) => {
  assert.equal(typeof markdown, "string", "evidence document must be text");
  const exactlyOne = (pattern, label) => {
    const matches = [...markdown.matchAll(pattern)];
    assert.equal(
      matches.length,
      1,
      `evidence document must state ${label} exactly once`,
    );
    return matches[0][1];
  };
  const revisions = {};
  for (const [key, component] of EVIDENCE_REVISION_ROWS) {
    revisions[key] = exactlyOne(
      new RegExp(
        `^\\| ${escapeRegExp(component)} \\| \`([0-9a-f]{40})\` \\|`,
        "gmu",
      ),
      `the "${component}" revision`,
    );
  }
  revisions.walletChecker = exactlyOne(
    /Signed wallet test commit `([0-9a-f]{40})`/gu,
    "the signed wallet test commit",
  );
  return revisions;
};

const publicKeyHex = (seedHex) =>
  Buffer.from(ed25519.getPublicKey(Buffer.from(seedHex, "hex"))).toString(
    "hex",
  );

/**
 * Verify the evidence and return the fixture as `Map<file name, bytes>`.
 * Nothing is written.
 */
export const buildSoraCarsSettlementFixture = ({
  evidenceDirectory,
  evidenceDocument,
} = {}) => {
  assert.ok(
    typeof evidenceDirectory === "string" && evidenceDirectory.length > 0,
    "evidenceDirectory is required",
  );
  const directory = resolve(evidenceDirectory);
  const source = (name, maximum) =>
    readPinnedSource(join(directory, name), maximum);

  const manifestBytes = source("wallet-capture.json", MAX_MANIFEST_BYTES);
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  assert.equal(manifest.schema, SORA_CARS_SETTLEMENT_SOURCE_SCHEMA);
  assert.equal(manifest.wireSource, "torii-wallet-egress");
  for (const capture of [
    manifest.openFrame,
    manifest.requestFrame,
    manifest.unsignedPayload,
    manifest.relayReceipt,
  ]) {
    assert.ok(
      typeof capture?.path === "string" &&
        Object.hasOwn(SORA_CARS_SETTLEMENT_SOURCE_DIGESTS, capture.path) &&
        capture.sha256 === SORA_CARS_SETTLEMENT_SOURCE_DIGESTS[capture.path],
      "source manifest names an unpinned capture",
    );
  }
  const open = source(manifest.openFrame.path, MAX_MANIFEST_BYTES);
  const requestFrame = source(manifest.requestFrame.path, MAX_WIRE_BYTES);
  const payload = source(manifest.unsignedPayload.path, MAX_PAYLOAD_BYTES);
  const receiptBytes = source(manifest.relayReceipt.path, MAX_MANIFEST_BYTES);
  assert.ok(
    payload.length > 512 * 1024 && requestFrame.length > payload.length,
    "expected complete large request",
  );

  const receipt = JSON.parse(receiptBytes.toString("utf8"));
  for (const capture of [manifest.openFrame, manifest.requestFrame]) {
    assert.equal(
      receipt.relayed?.[capture.path],
      capture.sha256,
      "Torii wallet-egress receipt",
    );
  }

  const document = readPinnedSource(
    resolve(
      evidenceDocument ??
        join(directory, "../../../..", EVIDENCE_DOCUMENT_RELATIVE_PATH),
    ),
    MAX_DOCUMENT_BYTES,
    basename(EVIDENCE_DOCUMENT_RELATIVE_PATH),
  );
  const revisions = parseEvidenceRevisions(document.toString("utf8"));
  assert.equal(
    receipt.validator_source,
    revisions.nativeRuntime,
    "relay receipt and evidence document name different validator sources",
  );

  assert.match(manifest.payloadHashHex, /^[0-9a-f]{64}$/u);
  assert.notEqual(manifest.authority, manifest.wrongAuthority);
  assert.notEqual(manifest.networkId, manifest.wrongNetworkId);
  assert.deepEqual(
    Object.keys(manifest.displayFields ?? {}),
    DISPLAY_FIELD_KEYS,
  );

  const compressed = compressSettlementPayload(payload);
  const vectors = SORA_CARS_SETTLEMENT_PUBLIC_TEST_VECTORS;
  const fixture = {
    schema: SORA_CARS_SETTLEMENT_FIXTURE_SCHEMA,
    description:
      "Committed form of the SORA Cars game settlement Connect capture: Torii wallet-egress Open frame, Brotli-compressed unsigned settlement transaction and relay receipt. Public fixture network, public test seeds, unsigned transaction.",
    wireSource: manifest.wireSource,
    openFrame: {
      path: manifest.openFrame.path,
      bytes: open.length,
      sha256: manifest.openFrame.sha256,
    },
    unsignedPayload: {
      path: `${manifest.unsignedPayload.path}.br`,
      bytes: compressed.length,
      sha256: sha256Hex(compressed),
      compression: {
        ...SORA_CARS_SETTLEMENT_BROTLI,
        sizeHint: payload.length,
      },
      decoded: {
        path: manifest.unsignedPayload.path,
        bytes: payload.length,
        sha256: manifest.unsignedPayload.sha256,
      },
    },
    relayReceipt: {
      path: manifest.relayReceipt.path,
      bytes: receiptBytes.length,
      sha256: manifest.relayReceipt.sha256,
    },
    requestFrame: {
      committed: false,
      path: manifest.requestFrame.path,
      bytes: requestFrame.length,
      sha256: manifest.requestFrame.sha256,
      derivation: {
        codec: "src/utils/soraswapConnectWire.ts",
        direction: "app_to_wallet",
        sequence: 2,
        envelope: "sign_request_tx",
        steps: [
          "open = decodeConnectFrame(openFrame)",
          "keys = deriveConnectWalletDirectionKeys({ sid: open.sid, appPublicKeyHex: open.control.appPublicKeyHex, walletPrivateKeyHex: publicTestVectors.walletTransportX25519PrivateKeyHex })",
          'aead = encryptConnectEnvelope(keys.appKey, open.sid, "app_to_wallet", 2, { type: "sign_request_tx", txBytesBase64: base64(unsignedPayload.decoded) })',
          'frame = encodeCiphertextConnectFrame({ sid: open.sid, direction: "app_to_wallet", seq: 2, aead })',
          "sha256(frame) = requestFrame.sha256 = relayReceipt.relayed[requestFrame.path]",
        ],
      },
    },
    payloadHashHex: manifest.payloadHashHex,
    networkPrefix: manifest.networkPrefix,
    networkId: manifest.networkId,
    authority: manifest.authority,
    wrongAuthority: manifest.wrongAuthority,
    wrongNetworkId: manifest.wrongNetworkId,
    displayFields: manifest.displayFields,
    publicTestVectors: {
      walletTransportX25519PrivateKeyHex:
        vectors.walletTransportX25519PrivateKeyHex,
      authorityEd25519SeedHex: vectors.authorityEd25519SeedHex,
      authorityEd25519PublicKeyHex: publicKeyHex(
        vectors.authorityEd25519SeedHex,
      ),
      wrongAuthorityEd25519SeedHex: vectors.wrongAuthorityEd25519SeedHex,
      wrongAuthorityEd25519PublicKeyHex: publicKeyHex(
        vectors.wrongAuthorityEd25519SeedHex,
      ),
    },
    provenance: {
      sourceManifest: {
        repository: "sora-cars",
        path: SOURCE_MANIFEST_RELATIVE_PATH,
        schema: manifest.schema,
        sha256: sha256Hex(manifestBytes),
      },
      evidenceDocument: {
        repository: "sora-cars",
        path: EVIDENCE_DOCUMENT_RELATIVE_PATH,
        sha256: sha256Hex(document),
      },
      revisions,
      relayReceipt: {
        validatorSource: receipt.validator_source,
        toriiDependencyFingerprint: receipt.torii_dependency_fingerprint,
        library: receipt.library,
        librarySha256: receipt.library_sha256,
        harnessSha256: receipt.harness_sha256,
      },
    },
  };

  return new Map([
    [fixture.openFrame.path, open],
    [fixture.relayReceipt.path, receiptBytes],
    [fixture.unsignedPayload.path, compressed],
    ["capture.json", Buffer.from(`${JSON.stringify(fixture, null, 2)}\n`)],
  ]);
};

/** Names of fixture files in `directory` that differ from `files`. */
export const compareSoraCarsSettlementFixture = (files, directory) => {
  const differences = [];
  for (const [name, bytes] of files) {
    let committed;
    try {
      committed = readFileSync(join(directory, name));
    } catch {
      differences.push({ file: name, reason: "missing" });
      continue;
    }
    if (!committed.equals(bytes)) {
      differences.push({
        file: name,
        reason: "differs",
        committedSha256: sha256Hex(committed),
        regeneratedSha256: sha256Hex(bytes),
      });
    }
  }
  return differences;
};

/** Write the fixture files; returns `{ file, bytes, sha256 }` per file. */
export const writeSoraCarsSettlementFixture = (files, directory) => {
  mkdirSync(directory, { recursive: true });
  return [...files].map(([name, bytes]) => {
    writeFileSync(join(directory, name), bytes);
    return { file: name, bytes: bytes.length, sha256: sha256Hex(bytes) };
  });
};

const parseArguments = (argv) => {
  const options = {
    check: false,
    out: SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY,
  };
  const positional = [];
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--check") options.check = true;
    else if (argument === "--out" || argument === "--evidence-doc") {
      const value = argv[(index += 1)];
      assert.ok(value, `${argument} requires a path`);
      options[argument === "--out" ? "out" : "evidenceDocument"] = value;
    } else if (argument.startsWith("--")) {
      throw new Error(`Unknown option ${argument}`);
    } else positional.push(argument);
  }
  if (positional.length !== 1) {
    throw new Error(
      "Usage: node scripts/build-sora-cars-settlement-fixture.mjs <evidence wallet directory> [--check] [--out <directory>] [--evidence-doc <path>]",
    );
  }
  return { ...options, evidenceDirectory: positional[0] };
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const options = parseArguments(process.argv.slice(2));
    const files = buildSoraCarsSettlementFixture(options);
    const directory = resolve(options.out);
    if (options.check) {
      const differences = compareSoraCarsSettlementFixture(files, directory);
      console.log(
        JSON.stringify(
          { directory, identical: differences.length === 0, differences },
          null,
          2,
        ),
      );
      if (differences.length > 0) process.exitCode = 1;
    } else {
      console.log(
        JSON.stringify(
          {
            directory,
            files: writeSoraCarsSettlementFixture(files, directory),
          },
          null,
          2,
        ),
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
