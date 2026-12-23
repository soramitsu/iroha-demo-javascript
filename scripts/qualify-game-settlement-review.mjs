// Read-only wallet compatibility gate for the SORA Cars game settlement.
//
//   node scripts/qualify-game-settlement-review.mjs [capture manifest]
//
// With no argument it uses the committed public test fixture
// (tests/fixtures/sora-cars-settlement-20261120/capture.json): it verifies the
// committed digests, decompresses the unsigned transaction, re-derives the
// relayed signing-request frame and requires its SHA-256 to equal the digest
// Torii's wallet egress recorded. An independently verified evidence manifest
// (schema iroha.wallet.game-settlement-capture.v1, which carries the captured
// request frame itself) is still accepted as the argument.
//
// Both v1 forms record an X25519 Connect session and account IDs that contain
// their key. Iroha has since moved Connect to ML-KEM-768 and account IDs to key
// commitments, so the gate reports those captures as not reproducible until a
// new one is recorded; it does not carry the retired codec.
//
// The gate runs the production frame codec and transaction review (the SDK's
// `reviewTransactionPayload` through
// electron/connectTransactionReviewWorkerCore.ts), loaded through Vite SSR
// against the current sibling SDK (scripts/iroha-sdk-current.mjs). Requests
// through the wallet boundary take the production off-thread path: the
// preload review client and the main-process runner, with the review in a
// worker thread (scripts/e2e/connect-review-worker.mjs). It prints a JSON
// result and exits nonzero until both the wire codec and the typed settlement
// review work.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { closeSync, fstatSync, openSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliDecompressSync } from "node:zlib";

import {
  buildIrohaSdkAliases,
  resolveCurrentIrohaSdkRoot,
} from "./iroha-sdk-current.mjs";
import { createHarnessConnectReviewWorker } from "./e2e/connect-review-worker.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
// The SDK's native loader resolves IROHA_JS_NATIVE_DIR when it is first used.
// Select the wallet's own verified pair (dist/native, built at the sibling
// SDK's exact commit and checked by postinstall), as vitest.config.ts does;
// the sibling checkout keeps no native artifacts. Review workers inherit it.
process.env.IROHA_JS_NATIVE_DIR ??= resolve(root, "dist/native");
const HARNESS_REVIEW_TIMEOUT_MS = 4 * 60 * 60 * 1000;
const MAX_MANIFEST_BYTES = 64 * 1024;
const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024;
const MAX_WIRE_BYTES = MAX_PAYLOAD_BYTES + 4096;
const ORDINARY_FRAME_CEILING_BYTES = 512 * 1024;

export const GAME_SETTLEMENT_CAPTURE_SCHEMA =
  "iroha.wallet.game-settlement-capture.v1";
export const GAME_SETTLEMENT_FIXTURE_SCHEMA =
  "iroha.wallet.game-settlement-fixture.v1";
export const DEFAULT_GAME_SETTLEMENT_MANIFEST = resolve(
  root,
  "tests/fixtures/sora-cars-settlement-20261120/capture.json",
);
/**
 * Fixed X25519 key of the game's test wallet counterpart in the November 20
 * capture (sora-cars scripts/fixtures/connect-wallet.mjs). A public transport
 * test vector the loader pins; current Connect sessions do not use it.
 */
export const GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX = "55".repeat(32);
/** The game sends its settlement as the first encrypted app frame. */
export const GAME_SETTLEMENT_REQUEST_SEQUENCE = 2;
export const GAME_SETTLEMENT_DISPLAY_FIELD_KEYS = Object.freeze([
  "session",
  "profile",
  "outcomeCommitment",
  "winners",
  "feePayer",
  "feeAsset",
  "maximumFee",
]);

const sha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");

/**
 * Require a review to show every recorded display term: the settlement terms
 * are fields of its one `game_settlement` instruction under their recorded
 * labels; the fee payer, fee asset and maximum fee come from the review's fee
 * payment (an `authority` payer is the reviewed authority) and its one charge
 * limit.
 */
const assertReviewShowsRecordedTerms = (review, displayFields) => {
  const fields = new Map(
    review.instructions[0].fields.map(({ label, value }) => [label, value]),
  );
  const { payer, sponsorProgram, chargeLimits } = review.feePayment;
  assert.equal(chargeLimits.length, 1, "the review must carry one fee limit");
  const fee = {
    feePayer: payer === "authority" ? review.authority : sponsorProgram,
    feeAsset: chargeLimits[0].assetDefinitionId,
    maximumFee: chargeLimits[0].maxAmount,
  };
  for (const name of GAME_SETTLEMENT_DISPLAY_FIELD_KEYS) {
    const expected = displayFields[name];
    assert.equal(
      Object.hasOwn(fee, name) ? fee[name] : fields.get(expected.label),
      expected.value,
      "confirmation field " + name,
    );
  }
};

const readBounded = (path, maximum) => {
  const fd = openSync(path, "r");
  try {
    const info = fstatSync(fd);
    assert.ok(
      info.isFile() && info.size > 0 && info.size <= maximum,
      "capture file exceeds its bound",
    );
    const result = readFileSync(fd);
    assert.equal(result.length, info.size, "capture changed during read");
    return result;
  } finally {
    closeSync(fd);
  }
};

/**
 * Load and verify a capture manifest: either the committed fixture (compressed
 * payload, request frame to be re-derived) or the original evidence manifest
 * (captured request frame present). Throws on any digest, size or shape
 * mismatch.
 */
export const loadGameSettlementCapture = (
  manifestFile = DEFAULT_GAME_SETTLEMENT_MANIFEST,
) => {
  const file = resolve(manifestFile);
  const manifest = JSON.parse(readBounded(file, MAX_MANIFEST_BYTES).toString());
  assert.ok(
    manifest.schema === GAME_SETTLEMENT_CAPTURE_SCHEMA ||
      manifest.schema === GAME_SETTLEMENT_FIXTURE_SCHEMA,
    "unsupported capture manifest schema",
  );
  const committedForm = manifest.schema === GAME_SETTLEMENT_FIXTURE_SCHEMA;
  const bytes = (capture, maximum) => {
    assert.ok(
      typeof capture?.path === "string" &&
        capture.path === basename(capture.path),
      "capture path must be a file beside its manifest",
    );
    const result = readBounded(resolve(dirname(file), capture.path), maximum);
    assert.equal(sha256Hex(result), capture.sha256, "capture SHA-256");
    if (committedForm) {
      assert.equal(result.length, capture.bytes, "capture byte length");
    }
    return result;
  };
  assert.equal(manifest.wireSource, "torii-wallet-egress");
  const relayReceipt = JSON.parse(
    bytes(manifest.relayReceipt, MAX_MANIFEST_BYTES).toString(),
  );
  assert.match(relayReceipt.validator_source, /^[0-9a-f]{40}$/u);
  for (const capture of [manifest.openFrame, manifest.requestFrame]) {
    assert.equal(
      relayReceipt.relayed?.[basename(capture.path)],
      capture.sha256,
      "Torii wallet-egress receipt",
    );
  }
  const open = bytes(manifest.openFrame, MAX_MANIFEST_BYTES);
  let requestFrame = null;
  let requestFrameBytes;
  let payload;
  let walletTransportPrivateKeyHex = GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX;
  if (committedForm) {
    // The 2.7 MB ciphertext frame does not compress, so the fixture commits
    // only its digest and length; the gate reproduces it from the payload.
    assert.equal(manifest.requestFrame.committed, false);
    assert.match(manifest.requestFrame.sha256, /^[0-9a-f]{64}$/u);
    requestFrameBytes = manifest.requestFrame.bytes;
    assert.ok(
      Number.isSafeInteger(requestFrameBytes) &&
        requestFrameBytes > 0 &&
        requestFrameBytes <= MAX_WIRE_BYTES,
      "request frame exceeds its bound",
    );
    assert.equal(manifest.unsignedPayload.compression?.format, "brotli");
    payload = brotliDecompressSync(
      bytes(manifest.unsignedPayload, MAX_PAYLOAD_BYTES),
      { maxOutputLength: MAX_PAYLOAD_BYTES },
    );
    assert.equal(
      payload.length,
      manifest.unsignedPayload.decoded?.bytes,
      "decompressed payload byte length",
    );
    assert.equal(
      sha256Hex(payload),
      manifest.unsignedPayload.decoded?.sha256,
      "decompressed payload SHA-256",
    );
    walletTransportPrivateKeyHex =
      manifest.publicTestVectors?.walletTransportX25519PrivateKeyHex;
    assert.equal(
      walletTransportPrivateKeyHex,
      GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX,
      "fixture must use the public transport test vector",
    );
  } else {
    requestFrame = bytes(manifest.requestFrame, MAX_WIRE_BYTES);
    requestFrameBytes = requestFrame.length;
    payload = bytes(manifest.unsignedPayload, MAX_PAYLOAD_BYTES);
  }
  assert.ok(
    payload.length > ORDINARY_FRAME_CEILING_BYTES &&
      requestFrameBytes > payload.length,
    "expected complete large request",
  );
  assert.match(manifest.payloadHashHex, /^[0-9a-f]{64}$/u);
  for (const name of [
    "networkId",
    "authority",
    "wrongAuthority",
    "wrongNetworkId",
  ]) {
    assert.ok(
      typeof manifest[name] === "string" && manifest[name].length > 0,
      "invalid " + name,
    );
  }
  assert.notEqual(manifest.authority, manifest.wrongAuthority);
  assert.notEqual(manifest.networkId, manifest.wrongNetworkId);
  for (const name of GAME_SETTLEMENT_DISPLAY_FIELD_KEYS) {
    const expected = manifest.displayFields?.[name];
    assert.ok(
      typeof expected?.label === "string" && expected.label.length > 0,
      "missing review label for " + name,
    );
    assert.ok(
      typeof expected.value === "string" && expected.value.length > 0,
      "missing review value for " + name,
    );
  }
  return {
    manifestFile: file,
    manifest,
    relayReceipt,
    open,
    payload,
    /** Captured Torii egress bytes, or null when the gate must derive them. */
    requestFrame,
    requestFrameBytes,
    requestFrameSha256: manifest.requestFrame.sha256,
    walletTransportPrivateKeyHex,
    /** A v1 capture has no ML-KEM-768 session to derive its keys from. */
    connectSession: null,
  };
};

const openingSession = (wire, open) => {
  const opening = wire.decodeConnectFrame(open);
  assert.equal(opening.control?.type, "open");
  return opening;
};

const sessionDirectionKeys = (wire, sid, connectSession) => {
  assert.ok(
    connectSession,
    "the capture predates ML-KEM-768 Connect sessions; record a new one",
  );
  return wire.deriveConnectDirectionKeys(
    { sid, privateKeyHex: connectSession.appPrivateKeyHex },
    connectSession.walletCiphertextHex,
  );
};

/**
 * Rebuild the relayed `SignRequestTx` frame with the wallet's own codec: the
 * session comes from the relayed Open frame, the direction keys from the app's
 * ML-KEM-768 private key and the wallet's ciphertext.
 */
export const deriveRelayedSettlementRequestFrame = (
  wire,
  {
    open,
    payload,
    connectSession,
    sequence = GAME_SETTLEMENT_REQUEST_SEQUENCE,
  },
) => {
  const opening = openingSession(wire, open);
  const keys = sessionDirectionKeys(wire, opening.sid, connectSession);
  try {
    const transaction = Buffer.from(payload);
    const aead = wire.encryptConnectEnvelope(
      keys.appKey,
      opening.sid,
      "app_to_wallet",
      sequence,
      {
        type: "sign_request_tx",
        txBytesHex: transaction.toString("hex"),
        txBytesBase64: transaction.toString("base64"),
        txBytesLength: transaction.length,
      },
    );
    return wire.encodeCiphertextConnectFrame({
      sid: opening.sid,
      direction: "app_to_wallet",
      seq: sequence,
      aead,
    });
  } finally {
    keys.appKey.fill(0);
    keys.walletKey.fill(0);
  }
};

/**
 * Authenticate and decrypt a relayed `SignRequestTx` frame bound to the Open
 * frame's session; returns the exact unsigned transaction bytes it carries.
 */
export const decryptRelayedSettlementRequestFrame = (
  wire,
  { open, frame, connectSession },
) => {
  const opening = openingSession(wire, open);
  const request = wire.decodeConnectFrame(frame);
  assert.equal(request.kind, "ciphertext");
  assert.equal(
    request.sid,
    opening.sid,
    "session does not match opening frame",
  );
  const keys = sessionDirectionKeys(wire, opening.sid, connectSession);
  try {
    const envelope = wire.decryptConnectEnvelope(
      keys.appKey,
      opening.sid,
      request.direction,
      request.seq,
      wire.hexToBytes(request.ciphertext.aeadHex),
    );
    assert.equal(envelope.payload.type, "sign_request_tx");
    return Buffer.from(envelope.payload.txBytesBase64, "base64");
  } finally {
    keys.appKey.fill(0);
    keys.walletKey.fill(0);
  }
};

/** Loopback-only chain identifier for the fixture network (not a release chain). */
export const GAME_SETTLEMENT_FIXTURE_CHAIN_ID =
  "5ca25ca2-0000-4000-8000-000000000753";
export const GAME_SETTLEMENT_FIXTURE_TORII_URL = "http://127.0.0.1:8080";

/**
 * Drive one signing request carrying `payload` through the production
 * IrohaConnect boundary: a real session handshake, an execution-size
 * ciphertext frame, the production transaction review, and the user's
 * decision. The wallet identity is the public test seed that controls the
 * fixture authority, held only in memory.
 */
export const exerciseSettlementThroughWalletBoundary = async ({
  wire,
  reviewer,
  boundaryModule,
  connect,
  ed25519,
  manifest,
  payload,
  context: contextOverride = {},
  decision = "approve",
  frameBytesOverride = null,
}) => {
  const seed = Buffer.from(
    manifest.publicTestVectors?.authorityEd25519SeedHex ?? "0b".repeat(32),
    "hex",
  );
  const accountPublicKeyHex = Buffer.from(ed25519.getPublicKey(seed)).toString(
    "hex",
  );
  const context = {
    toriiUrl: GAME_SETTLEMENT_FIXTURE_TORII_URL,
    chainId: GAME_SETTLEMENT_FIXTURE_CHAIN_ID,
    networkPrefix: manifest.networkPrefix,
    networkId: manifest.networkId,
    accountId: manifest.authority,
    ...contextOverride,
  };
  const confirmations = [];
  const signedMessages = [];
  const boundary = new boundaryModule.IrohaConnectBoundary({
    assertContext: async (input) => ({ ...input }),
    accountPublicKey: async () => accountPublicKeyHex,
    authorize: async (confirmation) => {
      confirmations.push(confirmation);
      return confirmation.kind === "session" || decision === "approve";
    },
    // The CLI supplies the production off-thread path (preload client, main
    // runner, worker thread); module-level callers review in-process.
    reviewTransaction:
      reviewer.reviewTransaction ??
      ((walletContext, payloadBytes) =>
        reviewer.reviewConnectTransactionPayload({
          payloadBytes,
          expectedAuthority: walletContext.accountId,
          expectedNetworkId: walletContext.networkId,
        })),
    sign: async (_walletContext, message) => {
      signedMessages.push(Buffer.from(message));
      const signature = Buffer.from(ed25519.sign(message, seed));
      return {
        algorithmCode: 0,
        algorithmLabel: "Ed25519",
        signatureHex: signature.toString("hex"),
        signatureBase64: signature.toString("base64"),
      };
    },
  });
  const nonce = new Uint8Array(16).fill(0x2a);
  const preview = connect.createConnectSessionPreview({
    networkId: connect.NetworkId.parse(context.networkId),
    nonce,
  });
  boundary.setContext(context);
  const prepared = await boundary.prepareSession({
    context,
    sid: preview.sidBase64Url,
    appPublicKeyHex: wire.bytesToHex(preview.appKeyPair.publicKey),
    nonceBase64Url: Buffer.from(nonce).toString("base64url"),
    relayToken: "fixture-relay-token",
    requestedNetworkId: context.networkId,
    permissions: { methods: ["sign_transaction"], events: [], resources: null },
  });
  const approved = await boundary.approveSession(prepared);
  const approval = wire.decodeConnectFrame(
    wire.base64ToBytes(approved.frameBase64),
  );
  assert.equal(approval.control?.type, "approve");
  const keys = wire.deriveConnectDirectionKeys(
    {
      sid: preview.sidBase64Url,
      privateKeyHex: wire.bytesToHex(preview.appKeyPair.privateKey),
    },
    approval.control.walletCiphertextHex,
  );
  const sessionConfirmations = confirmations.length;
  signedMessages.length = 0;
  const transaction = Buffer.from(payload);
  const frame =
    frameBytesOverride ??
    wire.encodeCiphertextConnectFrame({
      sid: preview.sidBase64Url,
      direction: "app_to_wallet",
      seq: 2,
      aead: wire.encryptConnectEnvelope(
        keys.appKey,
        preview.sidBase64Url,
        "app_to_wallet",
        2,
        {
          type: "sign_request_tx",
          txBytesHex: transaction.toString("hex"),
          txBytesBase64: transaction.toString("base64"),
          txBytesLength: transaction.length,
        },
      ),
    });
  const decryptResponse = (frameBase64, sequence) => {
    const response = wire.decodeConnectFrame(wire.base64ToBytes(frameBase64));
    assert.equal(response.seq, sequence);
    return wire.decryptConnectEnvelope(
      keys.walletKey,
      preview.sidBase64Url,
      "wallet_to_app",
      sequence,
      wire.hexToBytes(response.ciphertext.aeadHex),
    ).payload;
  };
  const outcome = {
    frameBytes: frame.length,
    admitted: null,
    refusal: null,
    review: null,
    response: null,
    signedMessageHex: null,
    signatureVerifies: null,
    transactionConfirmations: 0,
  };
  let processed;
  try {
    processed = await boundary.processFrame({
      sessionToken: approved.sessionToken,
      frameBase64: wire.bytesToBase64(frame),
    });
  } catch (error) {
    outcome.admitted = false;
    outcome.refusal = String(error instanceof Error ? error.message : error);
    return outcome;
  }
  if (processed.kind === "response") {
    outcome.admitted = false;
    outcome.refusal = processed.error;
    outcome.response = decryptResponse(processed.frameBase64, 2);
    return outcome;
  }
  assert.equal(processed.kind, "request");
  outcome.admitted = true;
  outcome.review = processed.review;
  const result =
    decision === "approve"
      ? await boundary.approveRequest({
          sessionToken: approved.sessionToken,
          requestToken: processed.requestToken,
        })
      : boundary.rejectRequest({
          sessionToken: approved.sessionToken,
          requestToken: processed.requestToken,
        });
  outcome.response = decryptResponse(result.frameBase64, 2);
  outcome.transactionConfirmations =
    confirmations.length - sessionConfirmations;
  if (signedMessages.length > 0) {
    outcome.signedMessageHex = signedMessages[0].toString("hex");
    if (outcome.response.type === "sign_result_ok") {
      outcome.signatureVerifies = ed25519.verify(
        Buffer.from(outcome.response.signature.signatureHex, "hex"),
        signedMessages[0],
        ed25519.getPublicKey(seed),
      );
    }
  }
  boundary.closeSession(approved.sessionToken);
  return outcome;
};

/**
 * Run the gate against loaded modules: `wire` is
 * src/utils/soraswapConnectWire.ts, `reviewer.reviewConnectTransactionPayload`
 * is `reviewConnectTransactionWithSdk` from
 * electron/connectTransactionReviewWorkerCore.ts (the SDK's
 * `reviewTransactionPayload`) and `ui` is
 * src/utils/connectTransactionReview.ts.
 */
export const qualifyGameSettlementReview = async ({
  capture,
  wire,
  reviewer,
  ui,
  boundaryModule,
  connect,
  ed25519,
}) => {
  const { manifest, open, payload } = capture;
  const results = {};
  const check = async (name, run) => {
    try {
      await run();
      results[name] = { passed: true };
    } catch (error) {
      results[name] = {
        passed: false,
        message: String(error instanceof Error ? error.message : error).slice(
          0,
          500,
        ),
      };
    }
  };
  let opening;
  await check("openingFrame", async () => {
    opening = wire.decodeConnectFrame(
      await wire.readIrohaConnectRelayFrame(open),
    );
    assert.equal(opening.control?.type, "open");
    assert.equal(opening.direction, "app_to_wallet");
    assert.equal(opening.seq, 1);
    assert.equal(opening.control.constraints.networkId, manifest.networkId);
  });
  // The relayed request is reproducible: the wallet codec rebuilds the exact
  // bytes Torii's wallet egress emitted. For the committed fixture this is the
  // only source of the request frame.
  let ciphertext = capture.requestFrame;
  await check("relayedRequestFrameDerivation", () => {
    const derived = deriveRelayedSettlementRequestFrame(wire, {
      open,
      payload,
      connectSession: capture.connectSession,
    });
    assert.equal(derived.length, capture.requestFrameBytes);
    const digest = sha256Hex(derived);
    assert.equal(digest, capture.requestFrameSha256, "request frame SHA-256");
    assert.equal(
      digest,
      capture.relayReceipt.relayed?.[basename(manifest.requestFrame.path)],
      "Torii wallet-egress digest",
    );
    if (capture.requestFrame) {
      assert.ok(
        Buffer.from(derived).equals(capture.requestFrame),
        "derived frame differs from the captured frame",
      );
    } else {
      ciphertext = Buffer.from(derived);
    }
  });
  const requireCiphertext = () => {
    assert.ok(ciphertext, "relayed request frame is unavailable");
    return ciphertext;
  };
  await check("requestFrame", async () => {
    // Decode the relayed wire independently of the default generic frame budget.
    // A live wallet still requires a separate authenticated, bounded admission path.
    const request = wire.decodeConnectFrame(requireCiphertext());
    assert.equal(request.kind, "ciphertext");
    assert.equal(request.direction, "app_to_wallet");
    assert.equal(request.seq, GAME_SETTLEMENT_REQUEST_SEQUENCE);
    assert.ok(
      opening && request.sid === opening.sid,
      "session does not match opening frame",
    );
  });
  let decryptedPayload = null;
  await check("requestEnvelopeDecryption", () => {
    decryptedPayload = decryptRelayedSettlementRequestFrame(wire, {
      open,
      frame: requireCiphertext(),
      connectSession: capture.connectSession,
    });
    assert.ok(
      decryptedPayload.equals(payload),
      "decrypted request is not the exact unsigned transaction",
    );
  });
  await check("genericFrameCeiling", async () => {
    await assert.rejects(
      wire.readIrohaConnectRelayFrame(requireCiphertext()),
      /relay frames must contain/iu,
    );
  });

  // Renderer admission of the exact relayed frame: the ordinary ceiling holds
  // until the session is approved with no request pending; then only this
  // session's app-to-wallet ciphertext may use the execution-request corridor.
  await check("executionCorridorRendererAdmission", async () => {
    const frame = requireCiphertext();
    assert.ok(
      frame.length <= wire.IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES,
    );
    const admitted = await wire.readIrohaConnectSessionRelayFrame(frame, {
      sid: opening.sid,
      approved: true,
      requestPending: false,
    });
    assert.equal(admitted.length, frame.length);
    for (const admission of [
      { sid: opening.sid, approved: false, requestPending: false },
      { sid: opening.sid, approved: true, requestPending: true },
    ]) {
      await assert.rejects(
        wire.readIrohaConnectSessionRelayFrame(frame, admission),
        /relay frames must contain/iu,
      );
    }
    await assert.rejects(
      wire.readIrohaConnectSessionRelayFrame(frame, {
        sid: Buffer.alloc(32, 1).toString("base64url"),
        approved: true,
        requestPending: false,
      }),
      /approved session/iu,
    );
  });

  const review = (expectedAuthority, expectedNetworkId) =>
    reviewer.reviewConnectTransactionPayload({
      payloadBytes: payload,
      expectedAuthority,
      expectedNetworkId,
    }).review;
  await check("typedSettlementReview", () => {
    const inspected = review(manifest.authority, manifest.networkId);
    assert.ok(
      ui.isConnectTransactionReview(inspected),
      "review cannot cross the wallet confirmation boundary",
    );
    assert.equal(inspected.networkId, manifest.networkId);
    assert.equal(inspected.authority, manifest.authority);
    assert.equal(inspected.payloadHashHex, manifest.payloadHashHex);
    assert.equal(inspected.payloadByteLength, payload.length);
    assert.equal(inspected.instructions.length, 1);
    assert.equal(
      inspected.instructions[0].kind,
      "game_settlement",
      "dedicated settlement review required",
    );
    assert.deepEqual(inspected.warnings, [], "review warnings");
    assertReviewShowsRecordedTerms(inspected, manifest.displayFields);
  });
  // The SDK review's own refusals for each binding.
  await check("mismatchedAuthority", () =>
    assert.throws(
      () => review(manifest.wrongAuthority, manifest.networkId),
      /transaction payload authority differs from the approved account/iu,
    ),
  );
  await check("mismatchedNetwork", () =>
    assert.throws(
      () => review(manifest.authority, manifest.wrongNetworkId),
      /transaction payload NetworkId differs from the session network/iu,
    ),
  );

  // Normal wallet entry points: a real session, the execution-size frame, the
  // production review, and the user's decision at the boundary.
  const boundaryCase = (options) =>
    exerciseSettlementThroughWalletBoundary({
      wire,
      reviewer,
      boundaryModule,
      connect,
      ed25519,
      manifest,
      payload,
      ...options,
    });
  const boundaryCases = {};
  // The CLI always supplies the production boundary; unit tests of the gate
  // logic may run only the codec and review checks above.
  const boundaryCheck = boundaryModule ? check : async () => {};
  await boundaryCheck("boundaryApproval", async () => {
    const outcome = await boundaryCase({ decision: "approve" });
    boundaryCases.approval = outcome;
    assert.equal(outcome.frameBytes, capture.requestFrameBytes);
    assert.equal(outcome.admitted, true, outcome.refusal ?? "not admitted");
    assert.ok(ui.isExecutionRequestTransactionReview(outcome.review));
    assertReviewShowsRecordedTerms(outcome.review, manifest.displayFields);
    assert.equal(outcome.transactionConfirmations, 1);
    assert.equal(outcome.response.type, "sign_result_ok");
    assert.equal(outcome.signedMessageHex, manifest.payloadHashHex);
    assert.equal(outcome.signatureVerifies, true);
  });
  await boundaryCheck("boundaryRejection", async () => {
    const outcome = await boundaryCase({ decision: "reject" });
    boundaryCases.rejection = outcome;
    assert.equal(outcome.admitted, true, outcome.refusal ?? "not admitted");
    assert.equal(outcome.response.type, "sign_result_err");
    assert.equal(outcome.response.code, "USER_REJECTED");
    assert.equal(outcome.signedMessageHex, null);
  });
  await boundaryCheck("boundaryChangedPayload", async () => {
    const changed = Buffer.from(payload);
    changed[Math.floor(changed.length / 2)] ^= 0x01;
    const outcome = await boundaryCase({ payload: changed });
    boundaryCases.changedPayload = outcome;
    assert.equal(outcome.admitted, false);
    assert.equal(outcome.response?.code, "INVALID_TRANSACTION");
    assert.equal(outcome.signedMessageHex, null);
  });
  await boundaryCheck("boundaryWrongNetwork", async () => {
    const outcome = await boundaryCase({
      context: { networkId: manifest.wrongNetworkId },
    });
    boundaryCases.wrongNetwork = outcome;
    assert.equal(outcome.admitted, false);
    assert.equal(outcome.response?.code, "INVALID_TRANSACTION");
    assert.match(
      outcome.refusal,
      /transaction payload NetworkId differs from the session network/iu,
    );
  });
  await boundaryCheck("boundaryWrongAccount", async () => {
    const outcome = await boundaryCase({
      context: { accountId: manifest.wrongAuthority },
    });
    boundaryCases.wrongAccount = outcome;
    assert.equal(outcome.admitted, false);
    assert.equal(outcome.response?.code, "INVALID_TRANSACTION");
    assert.match(
      outcome.refusal,
      /transaction payload authority differs from the approved account/iu,
    );
  });
  await boundaryCheck("boundaryOversize", async () => {
    const outcome = await boundaryCase({
      frameBytesOverride: new Uint8Array(
        wire.IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES + 1,
      ),
    });
    boundaryCases.oversize = outcome;
    assert.equal(outcome.admitted, false);
    assert.equal(outcome.response, null);
    assert.match(outcome.refusal, /invalid or oversized/iu);
  });

  return {
    passed: Object.values(results).every((result) => result.passed),
    results,
    artifacts: {
      requestFrame: ciphertext ?? null,
      decryptedPayload,
      boundaryCases,
    },
  };
};

const main = async () => {
  if (process.argv.length > 3) {
    throw new Error(
      "Usage: node scripts/qualify-game-settlement-review.mjs [/path/to/capture.json]",
    );
  }
  const capture = loadGameSettlementCapture(process.argv[2]);
  const sdk = resolveCurrentIrohaSdkRoot({
    projectRoot: resolve(root),
    log: () => {},
  });
  const { createServer } = await import("vite");
  const server = await createServer({
    root,
    configFile: false,
    logLevel: "error",
    appType: "custom",
    resolve: {
      alias: [
        { find: /^@\//u, replacement: `${resolve(root, "src")}/` },
        ...buildIrohaSdkAliases(sdk),
      ],
    },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  let outcome;
  let reviewWorkers = null;
  const reviewTimings = [];
  try {
    const reviewRunner = await server.ssrLoadModule(
      "/electron/connectTransactionReviewRunner.ts",
    );
    const reviewClient = await server.ssrLoadModule(
      "/electron/connectTransactionReviewClient.ts",
    );
    const reviewCore = await server.ssrLoadModule(
      "/electron/connectTransactionReviewWorkerCore.ts",
    );
    reviewWorkers = new reviewRunner.ConnectTransactionReviewRunner({
      createWorker: () =>
        createHarnessConnectReviewWorker({
          repoRoot: root,
          sdkRoot: sdk,
          heapMb: reviewRunner.CONNECT_TRANSACTION_REVIEW_WORKER_HEAP_MB,
        }),
      // One worker for the whole run: a harness worker starts a Vite SSR
      // server and transforms the SDK, which can take longer than a review
      // on a loaded host. The bound only catches a hung worker.
      timeoutMs: HARNESS_REVIEW_TIMEOUT_MS,
      idleMs: HARNESS_REVIEW_TIMEOUT_MS,
    });
    const workers = reviewWorkers;
    outcome = await qualifyGameSettlementReview({
      capture,
      wire: await server.ssrLoadModule("/src/utils/soraswapConnectWire.ts"),
      reviewer: {
        // In-process checks use the production reviewer directly.
        reviewConnectTransactionPayload:
          reviewCore.reviewConnectTransactionWithSdk,
        reviewTransaction:
          reviewClient.createOffThreadConnectTransactionReviewer(
            (_channel, input) =>
              reviewRunner.reviewConnectTransactionForIpc(
                workers,
                input,
                (response) =>
                  reviewTimings.push({
                    payloadBytes: input.payloadBytes.length,
                    ok: response.outcome.ok,
                    ...response.timing,
                  }),
              ),
          ),
      },
      ui: await server.ssrLoadModule("/src/utils/connectTransactionReview.ts"),
      boundaryModule: await server.ssrLoadModule(
        "/electron/irohaConnectBoundary.ts",
      ),
      connect: await server.ssrLoadModule("@iroha/iroha-js/connect-browser"),
      ed25519: (await import("@noble/curves/ed25519")).ed25519,
    });
  } finally {
    reviewWorkers?.dispose();
    await server.close();
  }
  console.log(
    JSON.stringify(
      {
        sdk,
        offThreadReviews: reviewTimings,
        capture: {
          manifest: capture.manifestFile,
          schema: capture.manifest.schema,
          requestFrame: capture.requestFrame ? "captured" : "derived",
        },
        passed: outcome.passed,
        results: outcome.results,
        boundaryCases: Object.fromEntries(
          Object.entries(outcome.artifacts.boundaryCases).map(
            ([name, entry]) => [
              name,
              {
                frameBytes: entry.frameBytes,
                admitted: entry.admitted,
                refusal: entry.refusal?.slice(0, 300) ?? null,
                response: entry.response
                  ? {
                      type: entry.response.type,
                      code: entry.response.code ?? null,
                    }
                  : null,
                signedMessageHex: entry.signedMessageHex,
                signatureVerifies: entry.signatureVerifies,
              },
            ],
          ),
        ),
      },
      null,
      2,
    ),
  );
  if (!outcome.passed) process.exitCode = 1;
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
