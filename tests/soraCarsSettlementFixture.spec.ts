// @vitest-environment node

/**
 * Saved-capture regression for the SORA Cars game settlement signing request.
 *
 * The committed fixture is public test material only: a fixture-network
 * transaction that was never signed, the game's fixed transport test key and
 * two native-corpus test seeds.
 *
 * The capture predates ML-KEM-768 Connect sessions and account IDs that commit
 * to their key, so the current codec and SDK refuse it. The frame tests carry
 * its unsigned payload through a current session instead, which keeps the size
 * and corridor checks on a real 2.7 MB settlement.
 *
 * Opt-in regeneration check (needs the SORA Cars evidence directory):
 * SORA_CARS_SETTLEMENT_EVIDENCE_DIR=/path/to/sora-cars/output/reviews/live-staking-qualification-20261120/wallet \
 *   npx vitest run tests/soraCarsSettlementFixture.spec.ts
 */
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ed25519 } from "@noble/curves/ed25519";
import { AccountAddress } from "@iroha/iroha-js/address";
import { NetworkId } from "@iroha/iroha-js/browser";
import { createConnectSessionPreview } from "@iroha/iroha-js/connect-browser";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as wire from "@/utils/soraswapConnectWire";
import {
  buildSoraCarsSettlementFixture,
  compareSoraCarsSettlementFixture,
  compressSettlementPayload,
  parseEvidenceRevisions,
  SORA_CARS_SETTLEMENT_BROTLI,
  SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY,
  SORA_CARS_SETTLEMENT_FIXTURE_SCHEMA,
  SORA_CARS_SETTLEMENT_PUBLIC_TEST_VECTORS,
  SORA_CARS_SETTLEMENT_SOURCE_DIGESTS,
  writeSoraCarsSettlementFixture,
} from "../scripts/build-sora-cars-settlement-fixture.mjs";
import {
  decryptRelayedSettlementRequestFrame,
  DEFAULT_GAME_SETTLEMENT_MANIFEST,
  deriveRelayedSettlementRequestFrame,
  GAME_SETTLEMENT_CAPTURE_SCHEMA,
  GAME_SETTLEMENT_DISPLAY_FIELD_KEYS,
  GAME_SETTLEMENT_FIXTURE_SCHEMA,
  GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX,
  loadGameSettlementCapture,
  qualifyGameSettlementReview,
  type GameSettlementCapture,
  type GameSettlementQualification,
  type GameSettlementReviewerModule,
} from "../scripts/qualify-game-settlement-review.mjs";

// The wire helpers are slow on a multi-megabyte request and hosts vary, so the
// full-size derivation runs once and is shared, and every test gets room.
const FULL_SIZE_TIMEOUT_MS = 30 * 60_000;
const TEST_TIMEOUT_MS = 5 * 60_000;

const sha256Hex = (bytes: Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");

const NETWORK_PREFIX = 753;
const NETWORK_ID =
  "hash:97104D6D499469597764A276572BAE26750622EAC20556942A93F6842122B595#D2D3";
const WRONG_NETWORK_ID =
  "hash:0466DA18C70CA8CBD51B8CC60B1D4A4802FC5D7F928D505806D7CD6CB61D60EF#BA85";
const AUTHORITY = "sorauﾛ1P7ﾍﾕgｼﾀ6ヰﾔRﾚﾖﾀﾖgZeﾜヱFDﾑ47ﾍﾖｷQﾔTYVKMﾜWヱpH5N18R";
const WRONG_AUTHORITY = "sorauﾛ1NkﾍﾒRAﾌﾎzLsﾉaPg53ﾊﾐp6SﾏﾅﾏcgNJsﾇzkjﾃUｽAﾗMUUXV1";
const PAYLOAD_HASH_HEX =
  "c73e3eba38f75f7d6459443a7a7689a5a42d863e73fe7377816cbc8c5d6ad909";

/** Verified digests of the Torii wallet-egress capture (November 20, 2026). */
const OPEN_FRAME = {
  path: "torii-relayed-game-connect-open.nrt",
  bytes: 718,
  sha256: "c2b8948b20a594cf8a08249c5d8d64c80d4e97e04dd4cad94adce6045f7e51c9",
};
const REQUEST_FRAME = {
  path: "torii-relayed-game-connect-settlement.nrt",
  bytes: 2_720_281,
  sha256: "f871d5d658f4d94c84cea3111b9f17a911db43bf44d2a67a8880608c03f2884f",
};
const UNSIGNED_PAYLOAD = {
  bytes: 2_719_809,
  sha256: "d1f381b733c6cbf8e743765d532783e90fc9b124640dcc545a89c2b9191cbbb2",
};
const COMPRESSED_PAYLOAD = {
  path: "unsigned-settlement.nrt.br",
  bytes: 252_115,
  sha256: "4a88a3726d91b600529a632c217cf9455af8265983a39b60487a1dc6609ed55e",
};
const RELAY_RECEIPT = {
  path: "torii-wire.json",
  bytes: 1_008,
  sha256: "dc908cfb78ce5b5b514ec6a0c4635e89901e0479eb0ce5adb7f083dfb02b93c7",
};
const DISPLAY_FIELDS = {
  session: {
    label: "Game session",
    value:
      "hash:CF969B09346F659A2E72ED4F37B734BB3A82AD6E0A36DDA0FCD58BABA78E0597#68BC",
  },
  profile: {
    label: "Execution profile",
    value:
      "hash:D0061F99990BEA3327C8AA7A107470377A7C1AA300639D0108FFA2DD1DA23B87#A48A",
  },
  outcomeCommitment: {
    label: "Outcome commitment",
    value:
      "game384:B5809037C4B62FE2B48B380983A355B9AEB56DF341B39E30E8A777FCC6F356AEEE42B5271B11EC4C3C4EE968654CD2EC",
  },
  winners: { label: "Winning slots", value: "0, 1" },
  feePayer: { label: "Fee payer", value: AUTHORITY },
  feeAsset: { label: "Fee asset", value: "744SHRoY9Z4T8PBbqLay2nJwVv5K" },
  maximumFee: { label: "Maximum fee", value: "0.25" },
};
/**
 * The terms the review shows as fields of its `game_settlement` instruction;
 * the fee payer, fee asset and maximum fee are in its fee payment.
 */
const SETTLEMENT_FIELDS = {
  session: DISPLAY_FIELDS.session,
  profile: DISPLAY_FIELDS.profile,
  outcomeCommitment: DISPLAY_FIELDS.outcomeCommitment,
  winners: DISPLAY_FIELDS.winners,
};

/**
 * Stands in for the production reviewer (`reviewConnectTransactionWithSdk` in
 * electron/connectTransactionReviewWorkerCore.ts, the SDK's
 * `reviewTransactionPayload`) with the review the gate requires and the SDK's
 * refusal for each binding, so these tests need neither the native binding
 * nor an SDK that reviews game settlements. The real reviewer is exercised by
 * `npm run verify:sora-cars-settlement`.
 */
const settlementReviewer = (
  overrides: {
    fields?: { label: string; value: string }[];
    bindsSession?: boolean;
  } = {},
): GameSettlementReviewerModule => ({
  reviewConnectTransactionPayload: ({
    payloadBytes,
    expectedAuthority,
    expectedNetworkId,
  }) => {
    if (overrides.bindsSession !== false) {
      if (expectedNetworkId !== NETWORK_ID) {
        throw new Error(
          "transaction payload NetworkId differs from the session network",
        );
      }
      if (expectedAuthority !== AUTHORITY) {
        throw new Error(
          "transaction payload authority differs from the approved account",
        );
      }
    }
    return {
      review: {
        schema: "iroha.connect-transaction-review.v1",
        networkId: NETWORK_ID,
        authority: AUTHORITY,
        payloadHashHex: PAYLOAD_HASH_HEX,
        payloadByteLength: payloadBytes.length,
        creationTimeMs: "1",
        ttlMs: "120000",
        feePayment: {
          payer: "authority",
          sponsorProgram: null,
          gasLimit: null,
          chargeLimits: [
            {
              kind: "nexus",
              assetDefinitionId: DISPLAY_FIELDS.feeAsset.value,
              maxAmount: DISPLAY_FIELDS.maximumFee.value,
            },
          ],
        },
        metadata: "{}",
        instructions: [
          {
            index: 1,
            kind: "game_settlement",
            title: "Settle game session",
            fields: overrides.fields ?? Object.values(SETTLEMENT_FIELDS),
            json: null,
          },
        ],
        warnings: [],
      },
    };
  },
});
const reviewUi = { isConnectTransactionReview: () => true };

let loadedFixture: GameSettlementCapture | undefined;
/** The committed fixture, verified and decompressed once. Do not mutate. */
const committedFixture = () => (loadedFixture ??= loadGameSettlementCapture());

/** A current app session for the fixture network and a wallet's answer to it. */
const connectSession = (nonceByte = 0x2a) => {
  const preview = createConnectSessionPreview({
    networkId: NetworkId.parse(NETWORK_ID),
    nonce: new Uint8Array(16).fill(nonceByte),
  });
  const appPublicKeyHex = wire.bytesToHex(preview.appKeyPair.publicKey);
  const appPrivateKeyHex = wire.bytesToHex(preview.appKeyPair.privateKey);
  const { walletCiphertextHex } = wire.establishConnectWalletSession({
    sid: preview.sidBase64Url,
    appPublicKeyHex,
  });
  return {
    open: Buffer.from(
      wire.encodeOpenConnectFrame(
        {
          sid: preview.sidBase64Url,
          sidBytesHex: wire.bytesToHex(preview.sidBytes),
          nonceHex: wire.bytesToHex(preview.nonce),
          privateKeyHex: appPrivateKeyHex,
          publicKeyHex: appPublicKeyHex,
          walletUri: "",
          appUri: "",
          wsUrl: "",
          createdAt: 0,
        },
        {
          networkId: NETWORK_ID,
          appName: "SORA Cars",
          appUrl: null,
          permissions: {
            methods: ["sign_transaction"],
            events: [],
            resources: null,
          },
        },
      ),
    ),
    connectSession: { appPrivateKeyHex, walletCiphertextHex },
  };
};
const currentSession = connectSession();

/** The committed capture's payload relayed through the current session. */
const relayedCapture = (payload: Buffer): GameSettlementCapture => {
  const fixture = committedFixture();
  const frame = deriveRelayedSettlementRequestFrame(wire, {
    ...currentSession,
    payload,
  });
  return {
    ...fixture,
    ...currentSession,
    payload,
    requestFrame: null,
    requestFrameBytes: frame.length,
    requestFrameSha256: sha256Hex(frame),
    relayReceipt: {
      ...fixture.relayReceipt,
      relayed: {
        ...fixture.relayReceipt.relayed,
        [REQUEST_FRAME.path]: sha256Hex(frame),
      },
    },
  };
};

const temporaryDirectories: string[] = [];
const temporaryDirectory = () => {
  const directory = mkdtempSync(join(tmpdir(), "sora-cars-settlement-"));
  temporaryDirectories.push(directory);
  return directory;
};
afterAll(() => {
  for (const directory of temporaryDirectories) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("SORA Cars settlement fixture", { timeout: TEST_TIMEOUT_MS }, () => {
  it("commits exactly the files its manifest pins", () => {
    expect(readdirSync(SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY).sort()).toEqual([
      "README.md",
      "capture.json",
      OPEN_FRAME.path,
      RELAY_RECEIPT.path,
      COMPRESSED_PAYLOAD.path,
    ]);
    const readme = readFileSync(
      join(SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY, "README.md"),
      "utf8",
    );
    for (const file of [OPEN_FRAME, COMPRESSED_PAYLOAD, RELAY_RECEIPT]) {
      const bytes = readFileSync(
        join(SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY, file.path),
      );
      expect(bytes.length).toBe(file.bytes);
      expect(sha256Hex(bytes)).toBe(file.sha256);
      expect(readme).toContain(file.sha256);
    }
    for (const digest of [
      UNSIGNED_PAYLOAD.sha256,
      REQUEST_FRAME.sha256,
      PAYLOAD_HASH_HEX,
      sha256Hex(readFileSync(DEFAULT_GAME_SETTLEMENT_MANIFEST)),
    ]) {
      expect(readme).toContain(digest);
    }
  });

  it("loads the exact unsigned payload and the recorded review terms", () => {
    const capture = loadGameSettlementCapture();
    expect(capture.manifestFile).toBe(DEFAULT_GAME_SETTLEMENT_MANIFEST);
    expect(capture.manifest.schema).toBe(GAME_SETTLEMENT_FIXTURE_SCHEMA);
    expect(SORA_CARS_SETTLEMENT_FIXTURE_SCHEMA).toBe(
      GAME_SETTLEMENT_FIXTURE_SCHEMA,
    );
    expect(capture.open.length).toBe(OPEN_FRAME.bytes);
    expect(sha256Hex(capture.open)).toBe(OPEN_FRAME.sha256);
    expect(capture.payload.length).toBe(UNSIGNED_PAYLOAD.bytes);
    expect(sha256Hex(capture.payload)).toBe(UNSIGNED_PAYLOAD.sha256);
    // The ciphertext frame is derived, never read from the repository.
    expect(capture.requestFrame).toBeNull();
    expect(capture.requestFrameBytes).toBe(REQUEST_FRAME.bytes);
    expect(capture.requestFrameSha256).toBe(REQUEST_FRAME.sha256);
    expect(capture.connectSession).toBeNull();
    expect(capture.relayReceipt.relayed).toEqual({
      [OPEN_FRAME.path]: OPEN_FRAME.sha256,
      [REQUEST_FRAME.path]: REQUEST_FRAME.sha256,
    });
    expect(capture.manifest).toMatchObject({
      wireSource: "torii-wallet-egress",
      payloadHashHex: PAYLOAD_HASH_HEX,
      networkPrefix: NETWORK_PREFIX,
      networkId: NETWORK_ID,
      authority: AUTHORITY,
      wrongAuthority: WRONG_AUTHORITY,
      wrongNetworkId: WRONG_NETWORK_ID,
      unsignedPayload: {
        compression: {
          ...SORA_CARS_SETTLEMENT_BROTLI,
          sizeHint: UNSIGNED_PAYLOAD.bytes,
        },
      },
    });
    expect(Object.keys(capture.manifest.displayFields)).toEqual([
      ...GAME_SETTLEMENT_DISPLAY_FIELD_KEYS,
    ]);
    expect(capture.manifest.displayFields).toEqual(DISPLAY_FIELDS);
    const provenance = capture.manifest.provenance as {
      sourceManifest: { sha256: string };
      evidenceDocument: { sha256: string };
      revisions: Record<string, string>;
    };
    expect(provenance.sourceManifest.sha256).toBe(
      SORA_CARS_SETTLEMENT_SOURCE_DIGESTS["wallet-capture.json"],
    );
    expect(provenance.evidenceDocument.sha256).toBe(
      SORA_CARS_SETTLEMENT_SOURCE_DIGESTS[
        "live-staking-qualification-20261120.md"
      ],
    );
    expect(provenance.revisions.nativeRuntime).toBe(
      capture.relayReceipt.validator_source,
    );
  });

  it("uses only public test keys for its accounts and transport", () => {
    const capture = committedFixture();
    const vectors = SORA_CARS_SETTLEMENT_PUBLIC_TEST_VECTORS;
    expect(vectors.authorityEd25519SeedHex).toBe("0b".repeat(32));
    expect(vectors.wrongAuthorityEd25519SeedHex).toBe("0c".repeat(32));
    expect(capture.manifest.publicTestVectors).toEqual({
      walletTransportX25519PrivateKeyHex: "55".repeat(32),
      authorityEd25519SeedHex: vectors.authorityEd25519SeedHex,
      authorityEd25519PublicKeyHex: Buffer.from(
        ed25519.getPublicKey(
          Buffer.from(vectors.authorityEd25519SeedHex, "hex"),
        ),
      ).toString("hex"),
      wrongAuthorityEd25519SeedHex: vectors.wrongAuthorityEd25519SeedHex,
      wrongAuthorityEd25519PublicKeyHex: Buffer.from(
        ed25519.getPublicKey(
          Buffer.from(vectors.wrongAuthorityEd25519SeedHex, "hex"),
        ),
      ).toString("hex"),
    });
    expect(capture.walletTransportPrivateKeyHex).toBe(
      GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX,
    );
  });

  it("holds a capture that the current session and account formats refuse", async () => {
    const capture = committedFixture();
    // Its Open frame carries a 32-byte X25519 app key.
    expect(() => wire.decodeConnectFrame(capture.open)).toThrow();
    // Its account IDs contain the key instead of committing to it.
    for (const literal of [AUTHORITY, WRONG_AUTHORITY]) {
      expect(() =>
        AccountAddress.parseEncoded(literal, NETWORK_PREFIX),
      ).toThrow();
    }
    const outcome = await qualifyGameSettlementReview({
      capture,
      wire,
      reviewer: settlementReviewer(),
      ui: reviewUi,
    });
    expect(outcome.passed).toBe(false);
    expect(outcome.results.openingFrame.passed).toBe(false);
    expect(outcome.results.relayedRequestFrameDerivation.passed).toBe(false);
    expect(outcome.artifacts.requestFrame).toBeNull();
  });

  it("rejects fixtures whose bytes or manifest were altered", () => {
    const copy = (edit: (directory: string) => void) => {
      const directory = temporaryDirectory();
      cpSync(SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY, directory, {
        recursive: true,
      });
      edit(directory);
      return join(directory, "capture.json");
    };
    const editManifest =
      (edit: (manifest: Record<string, any>) => void) =>
      (directory: string) => {
        const file = join(directory, "capture.json");
        const manifest = JSON.parse(readFileSync(file, "utf8"));
        edit(manifest);
        writeFileSync(file, JSON.stringify(manifest));
      };

    expect(() =>
      loadGameSettlementCapture(
        copy((directory) => {
          const file = join(directory, COMPRESSED_PAYLOAD.path);
          const bytes = readFileSync(file);
          bytes[bytes.length >> 1] ^= 1;
          writeFileSync(file, bytes);
        }),
      ),
    ).toThrow(/capture SHA-256/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.unsignedPayload.decoded.sha256 = "0".repeat(64);
          }),
        ),
      ),
    ).toThrow(/decompressed payload SHA-256/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.unsignedPayload.decoded.bytes += 1;
          }),
        ),
      ),
    ).toThrow(/decompressed payload byte length/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.requestFrame.sha256 = "0".repeat(64);
          }),
        ),
      ),
    ).toThrow(/Torii wallet-egress receipt/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.openFrame.bytes += 1;
          }),
        ),
      ),
    ).toThrow(/capture byte length/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.openFrame.path = `../${OPEN_FRAME.path}`;
          }),
        ),
      ),
    ).toThrow(/beside its manifest/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.publicTestVectors.walletTransportX25519PrivateKeyHex =
              "56".repeat(32);
          }),
        ),
      ),
    ).toThrow(/public transport test vector/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.displayFields.maximumFee.value = "";
          }),
        ),
      ),
    ).toThrow(/missing review value for maximumFee/u);
    expect(() =>
      loadGameSettlementCapture(
        copy(
          editManifest((manifest) => {
            manifest.schema = "iroha.wallet.game-settlement-fixture.v2";
          }),
        ),
      ),
    ).toThrow(/unsupported capture manifest schema/u);
  });
});

describe(
  "SORA Cars settlement request frame",
  { timeout: TEST_TIMEOUT_MS },
  () => {
    let capture: GameSettlementCapture;
    let qualification: GameSettlementQualification;

    beforeAll(async () => {
      capture = relayedCapture(committedFixture().payload);
      qualification = await qualifyGameSettlementReview({
        capture,
        wire,
        reviewer: settlementReviewer(),
        ui: reviewUi,
      });
    }, FULL_SIZE_TIMEOUT_MS);

    it("derives a frame of the size Torii's wallet egress recorded", () => {
      const frame = qualification.artifacts.requestFrame;
      expect(qualification.results.relayedRequestFrameDerivation).toEqual({
        passed: true,
      });
      expect(frame?.length).toBe(REQUEST_FRAME.bytes);
      expect(sha256Hex(frame!)).toBe(
        capture.relayReceipt.relayed[REQUEST_FRAME.path],
      );
      // Fixed 472-byte relay overhead around the unsigned transaction.
      expect(frame!.length - capture.payload.length).toBe(472);
    });

    it("decrypts the frame back to the exact unsigned payload", () => {
      expect(qualification.results.requestEnvelopeDecryption).toEqual({
        passed: true,
      });
      const decrypted = qualification.artifacts.decryptedPayload;
      expect(decrypted?.length).toBe(UNSIGNED_PAYLOAD.bytes);
      expect(sha256Hex(decrypted!)).toBe(UNSIGNED_PAYLOAD.sha256);
      expect(decrypted!.equals(capture.payload)).toBe(true);
    });

    it("still refuses the frame at the generic 512 KiB ceiling", async () => {
      const frame = qualification.artifacts.requestFrame!;
      expect(wire.IROHA_CONNECT_MAX_FRAME_BYTES).toBe(512 * 1024);
      expect(qualification.results.genericFrameCeiling).toEqual({
        passed: true,
      });
      await expect(wire.readIrohaConnectRelayFrame(frame)).rejects.toThrow(
        /relay frames must contain 1\.\.524288 bytes/u,
      );
      await expect(
        wire.readIrohaConnectRelayFrame(new Blob([new Uint8Array(frame)])),
      ).rejects.toThrow(/relay frames must contain 1\.\.524288 bytes/u);
      expect(() => wire.requireBoundedIrohaConnectFrame(frame)).toThrow(
        /relay frames must contain 1\.\.524288 bytes/u,
      );
      expect(() =>
        wire.decodeIrohaConnectFrameBase64(frame.toString("base64")),
      ).toThrow(/invalid or oversized/u);
    });

    it("passes the whole gate when the review shows the recorded terms", () => {
      expect(qualification.results).toEqual({
        openingFrame: { passed: true },
        relayedRequestFrameDerivation: { passed: true },
        requestFrame: { passed: true },
        requestEnvelopeDecryption: { passed: true },
        genericFrameCeiling: { passed: true },
        executionCorridorRendererAdmission: { passed: true },
        typedSettlementReview: { passed: true },
        mismatchedAuthority: { passed: true },
        mismatchedNetwork: { passed: true },
      });
      expect(qualification.passed).toBe(true);
    });
  },
);

describe("game settlement gate helpers", { timeout: TEST_TIMEOUT_MS }, () => {
  const tinyPayload = Buffer.from([0xaa, 0xbb, 0xcc]);
  const tinyCapture = (
    edit: (capture: GameSettlementCapture) => void = () => {},
  ): GameSettlementCapture => {
    const capture = relayedCapture(tinyPayload);
    edit(capture);
    return capture;
  };

  it("frames a three-byte request in 475 bytes and decrypts it", () => {
    const frame = deriveRelayedSettlementRequestFrame(wire, {
      ...currentSession,
      payload: tinyPayload,
    });
    // Matches the Rust signing request Torii relayed for a three-byte payload.
    expect(frame.length).toBe(475);
    expect(
      Buffer.from(
        deriveRelayedSettlementRequestFrame(wire, {
          ...currentSession,
          payload: tinyPayload,
        }),
      ).equals(Buffer.from(frame)),
    ).toBe(true);
    expect(
      decryptRelayedSettlementRequestFrame(wire, {
        ...currentSession,
        frame,
      }).equals(tinyPayload),
    ).toBe(true);
    expect(wire.decodeConnectFrame(frame)).toMatchObject({
      kind: "ciphertext",
      direction: "app_to_wallet",
      seq: 2,
    });
  });

  it("does not decrypt with another key, sequence or session", () => {
    const { open } = currentSession;
    const frame = deriveRelayedSettlementRequestFrame(wire, {
      ...currentSession,
      payload: tinyPayload,
    });
    expect(() =>
      decryptRelayedSettlementRequestFrame(wire, {
        open,
        frame,
        connectSession: connectSession(0x2b).connectSession,
      }),
    ).toThrow();
    expect(() =>
      decryptRelayedSettlementRequestFrame(wire, {
        open,
        frame,
        connectSession: null,
      }),
    ).toThrow(/predates ML-KEM-768/u);
    const laterFrame = deriveRelayedSettlementRequestFrame(wire, {
      ...currentSession,
      payload: tinyPayload,
      sequence: 3,
    });
    expect(Buffer.from(laterFrame).equals(Buffer.from(frame))).toBe(false);
    const tampered = Buffer.from(frame);
    tampered[tampered.length - 1] ^= 1;
    expect(() =>
      decryptRelayedSettlementRequestFrame(wire, {
        ...currentSession,
        frame: tampered,
      }),
    ).toThrow();
    // Another session ID in the frame is refused before any decryption.
    const otherSession = Buffer.from(frame);
    otherSession[16] ^= 1;
    expect(() =>
      decryptRelayedSettlementRequestFrame(wire, {
        ...currentSession,
        frame: otherSession,
      }),
    ).toThrow(/session does not match opening frame/u);
    expect(() =>
      deriveRelayedSettlementRequestFrame(wire, {
        ...currentSession,
        open: frame,
        payload: open,
      }),
    ).toThrow();
  });

  it("reports each failing check without hiding the others", async () => {
    const outcome = await qualifyGameSettlementReview({
      capture: tinyCapture(),
      wire,
      reviewer: settlementReviewer({
        bindsSession: false,
        fields: Object.values({
          ...SETTLEMENT_FIELDS,
          winners: { label: "Winning slots", value: "1, 0" },
        }),
      }),
      ui: reviewUi,
    });
    expect(outcome.passed).toBe(false);
    expect(outcome.results.openingFrame).toEqual({ passed: true });
    expect(outcome.results.relayedRequestFrameDerivation).toEqual({
      passed: true,
    });
    expect(outcome.results.requestFrame).toEqual({ passed: true });
    expect(outcome.results.requestEnvelopeDecryption).toEqual({ passed: true });
    // A request under the ordinary ceiling is not the large request this gate qualifies.
    expect(outcome.results.genericFrameCeiling.passed).toBe(false);
    expect(outcome.results.typedSettlementReview).toMatchObject({
      passed: false,
      message: expect.stringContaining("confirmation field winners"),
    });
    expect(outcome.results.mismatchedAuthority.passed).toBe(false);
    expect(outcome.results.mismatchedNetwork.passed).toBe(false);
  });

  it("requires a review that can cross the confirmation boundary", async () => {
    const outcome = await qualifyGameSettlementReview({
      capture: tinyCapture(),
      wire,
      reviewer: settlementReviewer(),
      ui: { isConnectTransactionReview: () => false },
    });
    expect(outcome.results.typedSettlementReview).toMatchObject({
      passed: false,
      message: expect.stringContaining("wallet confirmation boundary"),
    });
    expect(outcome.results.mismatchedAuthority).toEqual({ passed: true });
    expect(outcome.results.mismatchedNetwork).toEqual({ passed: true });
  });

  it("fails closed when the derived frame is not the recorded one", async () => {
    const outcome = await qualifyGameSettlementReview({
      capture: tinyCapture((capture) => {
        capture.requestFrameSha256 = "0".repeat(64);
      }),
      wire,
      reviewer: settlementReviewer(),
      ui: reviewUi,
    });
    expect(outcome.results.relayedRequestFrameDerivation).toMatchObject({
      passed: false,
      message: expect.stringContaining("request frame SHA-256"),
    });
    for (const name of [
      "requestFrame",
      "requestEnvelopeDecryption",
      "genericFrameCeiling",
    ]) {
      expect(outcome.results[name]).toMatchObject({
        passed: false,
        message: expect.stringContaining(
          "relayed request frame is unavailable",
        ),
      });
    }
    expect(outcome.artifacts).toEqual({
      requestFrame: null,
      decryptedPayload: null,
      boundaryCases: {},
    });

    const receiptMismatch = await qualifyGameSettlementReview({
      capture: tinyCapture((capture) => {
        capture.relayReceipt.relayed[REQUEST_FRAME.path] = "0".repeat(64);
      }),
      wire,
      reviewer: settlementReviewer(),
      ui: reviewUi,
    });
    expect(receiptMismatch.results.relayedRequestFrameDerivation).toMatchObject(
      {
        passed: false,
        message: expect.stringContaining("Torii wallet-egress digest"),
      },
    );
  });

  it("compares a captured frame byte for byte with the derived one", async () => {
    const captured = (edit: (frame: Buffer) => void = () => {}) =>
      tinyCapture((capture) => {
        const frame = Buffer.from(
          deriveRelayedSettlementRequestFrame(wire, {
            ...currentSession,
            payload: tinyPayload,
          }),
        );
        edit(frame);
        capture.requestFrame = frame;
      });
    const run = (capture: GameSettlementCapture) =>
      qualifyGameSettlementReview({
        capture,
        wire,
        reviewer: settlementReviewer(),
        ui: reviewUi,
      });
    expect(
      (await run(captured())).results.relayedRequestFrameDerivation,
    ).toEqual({ passed: true });
    const altered = await run(
      captured((frame) => {
        frame[frame.length - 1] ^= 1;
      }),
    );
    expect(altered.results.relayedRequestFrameDerivation).toMatchObject({
      passed: false,
      message: expect.stringContaining(
        "derived frame differs from the captured frame",
      ),
    });
    // The altered capture itself is still what the later checks examine.
    expect(altered.results.requestEnvelopeDecryption.passed).toBe(false);
  });

  it("loads an evidence manifest that carries the captured frame", () => {
    const fixture = committedFixture();
    const directory = temporaryDirectory();
    // Stand-in for the incompressible captured ciphertext: the loader checks
    // digests and bounds only, so any bytes of the recorded length will do.
    const frame = Buffer.alloc(REQUEST_FRAME.bytes, 0x5a);
    const receipt = Buffer.from(
      JSON.stringify({
        validator_source: fixture.relayReceipt.validator_source,
        relayed: {
          [OPEN_FRAME.path]: OPEN_FRAME.sha256,
          [REQUEST_FRAME.path]: sha256Hex(frame),
        },
      }),
    );
    writeFileSync(join(directory, OPEN_FRAME.path), fixture.open);
    writeFileSync(join(directory, REQUEST_FRAME.path), frame);
    writeFileSync(join(directory, "unsigned-settlement.nrt"), fixture.payload);
    writeFileSync(join(directory, RELAY_RECEIPT.path), receipt);
    const manifestFile = join(directory, "wallet-capture.json");
    const manifest = {
      schema: GAME_SETTLEMENT_CAPTURE_SCHEMA,
      openFrame: { path: OPEN_FRAME.path, sha256: OPEN_FRAME.sha256 },
      requestFrame: { path: REQUEST_FRAME.path, sha256: sha256Hex(frame) },
      unsignedPayload: {
        path: "unsigned-settlement.nrt",
        sha256: UNSIGNED_PAYLOAD.sha256,
      },
      payloadHashHex: PAYLOAD_HASH_HEX,
      networkPrefix: NETWORK_PREFIX,
      networkId: NETWORK_ID,
      authority: AUTHORITY,
      wrongAuthority: WRONG_AUTHORITY,
      wrongNetworkId: WRONG_NETWORK_ID,
      displayFields: DISPLAY_FIELDS,
      wireSource: "torii-wallet-egress",
      relayReceipt: { path: RELAY_RECEIPT.path, sha256: sha256Hex(receipt) },
    };
    writeFileSync(manifestFile, JSON.stringify(manifest));
    const capture = loadGameSettlementCapture(manifestFile);
    expect(capture.requestFrame?.equals(frame)).toBe(true);
    expect(capture.requestFrameBytes).toBe(REQUEST_FRAME.bytes);
    expect(capture.payload.equals(fixture.payload)).toBe(true);
    expect(capture.walletTransportPrivateKeyHex).toBe(
      GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX,
    );

    writeFileSync(
      manifestFile,
      JSON.stringify({ ...manifest, wireSource: "direct-app-wire" }),
    );
    expect(() => loadGameSettlementCapture(manifestFile)).toThrow();
  });
});

describe(
  "SORA Cars settlement fixture builder",
  { timeout: TEST_TIMEOUT_MS },
  () => {
    it("compresses deterministically and reversibly", () => {
      const payload = Buffer.from("settlement ".repeat(4_096));
      const compressed = compressSettlementPayload(payload);
      expect(compressSettlementPayload(payload).equals(compressed)).toBe(true);
      expect(compressed.length).toBeLessThan(payload.length);
      expect(() => compressSettlementPayload(Buffer.alloc(0))).toThrow(
        /non-empty/u,
      );
    });

    it("reads each signed revision exactly once from the evidence table", () => {
      const commit = (digit: string) => digit.repeat(40);
      const table = [
        "| Component | Signed Git commit | What it supplies |",
        "| --- | --- | --- |",
        `| Native runtime | \`${commit("1")}\` | Stock profile |`,
        `| Original paired game | \`${commit("2")}\` | Readiness |`,
        `| Game transport | \`${commit("3")}\` | Frame limits |`,
        `| Native and SDK successor | \`${commit("4")}\` | Geometry |`,
        `| Game with Rust wallet regression | \`${commit("5")}\` | Vectors |`,
        `| Browser SDK with Torii interoperability | \`${commit("6")}\` | IDs |`,
        "",
        `Signed wallet test commit \`${commit("7")}\` retains the regression.`,
      ].join("\n");
      expect(parseEvidenceRevisions(table)).toEqual({
        nativeRuntime: commit("1"),
        originalPairedGame: commit("2"),
        gameTransport: commit("3"),
        nativeAndSdkSuccessor: commit("4"),
        gameWithRustWalletRegression: commit("5"),
        browserSdkWithToriiInteroperability: commit("6"),
        walletChecker: commit("7"),
      });
      expect(() =>
        parseEvidenceRevisions(table.replace("| Game transport |", "| Game |")),
      ).toThrow(/"Game transport" revision exactly once/u);
      expect(() =>
        parseEvidenceRevisions(
          `${table}\n| Native runtime | \`${commit("8")}\` | again |`,
        ),
      ).toThrow(/"Native runtime" revision exactly once/u);
      expect(() =>
        parseEvidenceRevisions(table.replace(commit("7"), "7".repeat(12))),
      ).toThrow(/signed wallet test commit exactly once/u);
    });

    it("refuses evidence that does not match its pinned digests", () => {
      const directory = temporaryDirectory();
      writeFileSync(
        join(directory, "wallet-capture.json"),
        JSON.stringify({ schema: GAME_SETTLEMENT_CAPTURE_SCHEMA }),
      );
      expect(() =>
        buildSoraCarsSettlementFixture({ evidenceDirectory: directory }),
      ).toThrow(
        /wallet-capture\.json does not match its pinned source SHA-256/u,
      );
      expect(() =>
        buildSoraCarsSettlementFixture({ evidenceDirectory: "" }),
      ).toThrow(/evidenceDirectory is required/u);
    });

    it("writes fixture files and reports any difference from them", () => {
      const directory = join(temporaryDirectory(), "fixture");
      const files = new Map([
        ["a.bin", Buffer.from([1, 2, 3])],
        ["capture.json", Buffer.from("{}\n")],
      ]);
      expect(compareSoraCarsSettlementFixture(files, directory)).toEqual([
        { file: "a.bin", reason: "missing" },
        { file: "capture.json", reason: "missing" },
      ]);
      expect(writeSoraCarsSettlementFixture(files, directory)).toEqual([
        { file: "a.bin", bytes: 3, sha256: sha256Hex(Buffer.from([1, 2, 3])) },
        {
          file: "capture.json",
          bytes: 3,
          sha256: sha256Hex(Buffer.from("{}\n")),
        },
      ]);
      expect(compareSoraCarsSettlementFixture(files, directory)).toEqual([]);
      writeFileSync(join(directory, "a.bin"), Buffer.from([1, 2, 4]));
      expect(compareSoraCarsSettlementFixture(files, directory)).toEqual([
        {
          file: "a.bin",
          reason: "differs",
          committedSha256: sha256Hex(Buffer.from([1, 2, 4])),
          regeneratedSha256: sha256Hex(Buffer.from([1, 2, 3])),
        },
      ]);
    });

    const evidenceDirectory = process.env.SORA_CARS_SETTLEMENT_EVIDENCE_DIR;
    it.skipIf(!evidenceDirectory)(
      "regenerates the committed fixture byte for byte from the evidence (opt-in)",
      () => {
        const files = buildSoraCarsSettlementFixture({
          evidenceDirectory: evidenceDirectory!,
        });
        expect([...files.keys()].sort()).toEqual([
          "capture.json",
          OPEN_FRAME.path,
          RELAY_RECEIPT.path,
          COMPRESSED_PAYLOAD.path,
        ]);
        expect(
          compareSoraCarsSettlementFixture(
            files,
            SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY,
          ),
        ).toEqual([]);
      },
      FULL_SIZE_TIMEOUT_MS,
    );
  },
);
