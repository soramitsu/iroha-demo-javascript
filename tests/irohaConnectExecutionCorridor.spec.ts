// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { createConnectSessionPreview, NetworkId } from "@iroha/iroha-js";
import {
  IrohaConnectBoundary,
  type IrohaConnectBoundaryDependencies,
  type IrohaConnectWalletContext,
} from "../electron/irohaConnectBoundary";
import { sha256 } from "@noble/hashes/sha256";
import { deriveAccountAddressView } from "../electron/accountAddress";
import {
  IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES,
  IROHA_CONNECT_MAX_FRAME_BYTES,
  IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES,
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  decodeConnectFrame,
  decryptConnectEnvelope,
  deriveConnectDirectionKeys,
  encodeCiphertextConnectFrame,
  encryptConnectEnvelope,
  hexToBytes,
  type ConnectEnvelopePayload,
  type ConnectPermissions,
  type ConnectPreview,
} from "@/utils/soraswapConnectWire";
import type { ConnectTransactionReview } from "@/types/connectTransactionReview";
import { generateConnectAppKeyPair } from "./helpers/irohaConnectSession";
import { TEST_TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";

const accountFor = (publicKeyHex: string) =>
  deriveAccountAddressView({
    publicKeyHex,
    networkPrefix: 369,
  }).accountId;
const ACCOUNT_A_PUBLIC_KEY_HEX =
  "ce7fa46c9dce7ea4b125e2e36bdb63ea33073e7590ac92816ae1e861b7048b03";
const ACCOUNT_A = accountFor(ACCOUNT_A_PUBLIC_KEY_HEX);
const ACCOUNT_B = accountFor(
  "8E7FA46C9DCE7EA4B125E2E36BDB63EA33073E7590AC92816AE1E861B7048B03",
);
const CONTEXT: IrohaConnectWalletContext = {
  toriiUrl: "https://taira.sora.org",
  chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
  networkPrefix: 369,
  networkId: TEST_TAIRA_NETWORK_ID,
  accountId: ACCOUNT_A,
};
const OTHER_NETWORK_ID =
  "hash:0466DA18C70CA8CBD51B8CC60B1D4A4802FC5D7F928D505806D7CD6CB61D60EF#BA85";
const TX_PERMISSIONS: ConnectPermissions = {
  methods: ["sign_transaction"],
  events: [],
  resources: null,
};
/**
 * Stand-in for the SDK's `HashOf<TransactionPayload>`; the boundary signs the
 * hash its reviewer returns, whatever the reviewer's hash function is.
 */
const testPayloadHash = (payloadBytes: Uint8Array) => sha256(payloadBytes);

// Large enough that the relay frame exceeds the ordinary ceiling.
const LARGE_PAYLOAD_BYTES =
  IROHA_CONNECT_MAX_FRAME_BYTES -
  IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES +
  1;

const settlementReview = (
  context: IrohaConnectWalletContext,
  payloadBytes: Uint8Array,
  overrides: Partial<{
    winners: string;
    authority: string;
    networkId: string;
    kind: "game_settlement" | "transfer";
  }> = {},
): { review: ConnectTransactionReview; payloadHash: Uint8Array } => {
  const payloadHash = testPayloadHash(payloadBytes);
  return {
    payloadHash,
    review: {
      schema: "iroha.connect-transaction-review.v1",
      networkId: overrides.networkId ?? context.networkId,
      authority: overrides.authority ?? context.accountId,
      payloadHashHex: bytesToHex(payloadHash),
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
            assetDefinitionId: "744SHRoY9Z4T8PBbqLay2nJwVv5K",
            maxAmount: "0.25",
          },
        ],
      },
      metadata: "{}",
      instructions: [
        {
          index: 1,
          kind: overrides.kind ?? "game_settlement",
          title: "Settle game session",
          fields: [
            { label: "Game session", value: "hash:AA#0000" },
            { label: "Winning slots", value: overrides.winners ?? "0, 1" },
          ],
          json: null,
        },
      ],
      warnings: [],
    },
  };
};

const createHarness = (
  reviewImpl?: IrohaConnectBoundaryDependencies["reviewTransaction"],
) => {
  const authorize = vi.fn<IrohaConnectBoundaryDependencies["authorize"]>(
    async () => true,
  );
  const sign = vi.fn<IrohaConnectBoundaryDependencies["sign"]>(async () => ({
    algorithmCode: 0,
    algorithmLabel: "Ed25519",
    signatureHex: "5a".repeat(64),
    signatureBase64: bytesToBase64(new Uint8Array(64).fill(0x5a)),
  }));
  const reviewTransaction = vi.fn(
    reviewImpl ??
      ((context, payloadBytes) => settlementReview(context, payloadBytes)),
  );
  const boundary = new IrohaConnectBoundary({
    assertContext: async (context) => ({ ...context }),
    authorize,
    reviewTransaction,
    sign,
    accountPublicKey: async () => ACCOUNT_A_PUBLIC_KEY_HEX,
    // Execution-size frames carry transaction requests only; raw signing is
    // never reached in these cases.
    resolveAccountSigningKey: async () => null,
    walletSigningPublicKey: async () => "00".repeat(32),
    signRaw: async () => {
      throw new Error("raw signing is not part of the execution corridor");
    },
  });
  return { boundary, authorize, sign, reviewTransaction };
};

type Session = {
  sessionToken: string;
  sid: string;
  appKey: Uint8Array;
  walletKey: Uint8Array;
  nextAppSequence: number;
  nextWalletSequence: number;
};

const activate = async (
  boundary: IrohaConnectBoundary,
  permissions: ConnectPermissions | null = TX_PERMISSIONS,
): Promise<Session> => {
  const appKeyPair = generateConnectAppKeyPair();
  const nonce = new Uint8Array(16).fill(3);
  const preview = createConnectSessionPreview({
    networkId: NetworkId.parse(TEST_TAIRA_NETWORK_ID),
    nonce,
    appKeyPair: {
      publicKey: hexToBytes(appKeyPair.publicKeyHex),
      privateKey: hexToBytes(appKeyPair.privateKeyHex),
    },
  });
  boundary.setContext(CONTEXT);
  const prepared = await boundary.prepareSession({
    context: CONTEXT,
    sid: preview.sidBase64Url,
    appPublicKeyHex: appKeyPair.publicKeyHex,
    nonceBase64Url: Buffer.from(nonce).toString("base64url"),
    relayToken: "relay-secret",
    requestedNetworkId: TEST_TAIRA_NETWORK_ID,
    permissions,
  });
  const approved = await boundary.approveSession(prepared);
  const approval = decodeConnectFrame(base64ToBytes(approved.frameBase64));
  if (approval.control?.type !== "approve") throw new Error("no approval");
  const connectPreview: ConnectPreview = {
    sid: preview.sidBase64Url,
    sidBytesHex: bytesToHex(preview.sidBytes),
    nonceHex: bytesToHex(preview.nonce),
    privateKeyHex: appKeyPair.privateKeyHex,
    publicKeyHex: appKeyPair.publicKeyHex,
    walletUri: "",
    appUri: "",
    wsUrl: "",
    createdAt: 0,
  };
  return {
    sessionToken: approved.sessionToken,
    sid: preview.sidBase64Url,
    ...deriveConnectDirectionKeys(
      connectPreview,
      approval.control.walletCiphertextHex,
    ),
    nextAppSequence: 2,
    nextWalletSequence: 2,
  };
};

const txPayload = (bytes: Uint8Array): ConnectEnvelopePayload => ({
  type: "sign_request_tx",
  txBytesHex: bytesToHex(bytes),
  txBytesBase64: bytesToBase64(bytes),
  txBytesLength: bytes.length,
});

const frameFor = (
  session: Session,
  payload: ConnectEnvelopePayload,
  options: { seq?: number; sid?: string; tamper?: boolean } = {},
) => {
  const seq = options.seq ?? session.nextAppSequence;
  const aead = encryptConnectEnvelope(
    session.appKey,
    session.sid,
    "app_to_wallet",
    seq,
    payload,
  );
  if (options.tamper) aead[aead.length - 20] ^= 0x01;
  return encodeCiphertextConnectFrame({
    sid: options.sid ?? session.sid,
    direction: "app_to_wallet",
    seq,
    aead,
  });
};

const send = (
  boundary: IrohaConnectBoundary,
  session: Session,
  frame: Uint8Array,
) =>
  boundary.processFrame({
    sessionToken: session.sessionToken,
    frameBase64: bytesToBase64(frame),
  });

const decryptResponse = (session: Session, frameBase64: string) => {
  const frame = decodeConnectFrame(base64ToBytes(frameBase64));
  const seq = session.nextWalletSequence;
  session.nextWalletSequence += 1;
  expect(frame.seq).toBe(seq);
  return decryptConnectEnvelope(
    session.walletKey,
    session.sid,
    "wallet_to_app",
    seq,
    hexToBytes(frame.ciphertext!.aeadHex),
  ).payload;
};

const largePayload = (fill = 0x42) =>
  new Uint8Array(LARGE_PAYLOAD_BYTES).fill(fill);

describe(
  "IrohaConnect execution-request corridor",
  { timeout: 300_000 },
  () => {
    it("fixes the corridor bound to the SDK execution bound plus Torii egress framing", () => {
      expect(IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES).toBe(472);
      expect(IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES).toBe(
        4 * 1024 * 1024 + 472,
      );
      expect(IROHA_CONNECT_MAX_FRAME_BYTES).toBe(512 * 1024);
    });

    it("admits one authenticated execution-size request and signs only its payload hash", async () => {
      const { boundary, authorize, sign, reviewTransaction } = createHarness();
      const session = await activate(boundary);
      vi.clearAllMocks();
      const payload = largePayload();
      const frame = frameFor(session, txPayload(payload));
      expect(frame.length).toBe(
        payload.length + IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES,
      );
      expect(frame.length).toBeGreaterThan(IROHA_CONNECT_MAX_FRAME_BYTES);
      const processed = await send(boundary, session, frame);
      session.nextAppSequence += 1;
      if (processed.kind !== "request") throw new Error(processed.kind);
      expect(processed.byteLength).toBe(payload.length);
      expect(processed.review?.instructions[0]?.kind).toBe("game_settlement");
      expect(sign).not.toHaveBeenCalled();

      const approved = await boundary.approveRequest({
        sessionToken: session.sessionToken,
        requestToken: processed.requestToken,
      });
      expect(approved.signed).toBe(true);
      expect(authorize).toHaveBeenLastCalledWith(
        expect.objectContaining({
          kind: "sign_request_tx",
          accountId: CONTEXT.accountId,
          networkId: CONTEXT.networkId,
          review: processed.review,
        }),
      );
      expect(reviewTransaction).toHaveBeenCalledTimes(2);
      expect(bytesToHex(sign.mock.calls.at(-1)![1])).toBe(
        bytesToHex(testPayloadHash(payload)),
      );
      expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
        type: "sign_result_ok",
      });
    });

    it("answers USER_REJECTED and never signs when the user rejects", async () => {
      const { boundary, sign } = createHarness();
      const session = await activate(boundary);
      vi.clearAllMocks();
      const processed = await send(
        boundary,
        session,
        frameFor(session, txPayload(largePayload())),
      );
      session.nextAppSequence += 1;
      if (processed.kind !== "request") throw new Error(processed.kind);
      const rejected = boundary.rejectRequest({
        sessionToken: session.sessionToken,
        requestToken: processed.requestToken,
      });
      expect(decryptResponse(session, rejected.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "USER_REJECTED",
      });
      expect(sign).not.toHaveBeenCalled();
    });

    it("refuses an execution-size request that is not exactly one reviewed game settlement", async () => {
      const { boundary, sign } = createHarness((context, bytes) =>
        settlementReview(context, bytes, { kind: "transfer" }),
      );
      const session = await activate(boundary);
      vi.clearAllMocks();
      const processed = await send(
        boundary,
        session,
        frameFor(session, txPayload(largePayload())),
      );
      session.nextAppSequence += 1;
      expect(processed.kind).toBe("response");
      if (processed.kind !== "response") return;
      expect(processed.error).toMatch(
        /exactly one reviewed native game settlement/u,
      );
      expect(decryptResponse(session, processed.frameBase64)).toMatchObject({
        code: "INVALID_TRANSACTION",
      });
      expect(sign).not.toHaveBeenCalled();
    });

    it.each([
      [
        "wrong account",
        "The transaction authority is not the paired account: x",
      ],
      [
        "wrong network",
        "The transaction NetworkId is not this session's network: x",
      ],
      [
        "changed payload",
        "The transaction payload is not a reviewable game settlement: x",
      ],
    ])("answers INVALID_TRANSACTION for a %s", async (_name, message) => {
      const { boundary, sign } = createHarness(() => {
        throw new Error(message);
      });
      const session = await activate(boundary);
      vi.clearAllMocks();
      const processed = await send(
        boundary,
        session,
        frameFor(session, txPayload(largePayload())),
      );
      session.nextAppSequence += 1;
      if (processed.kind !== "response") throw new Error(processed.kind);
      expect(processed.error).toContain(message);
      expect(decryptResponse(session, processed.frameBase64)).toMatchObject({
        code: "INVALID_TRANSACTION",
      });
      expect(sign).not.toHaveBeenCalled();
    });

    it.each([
      ["a different paired account", { authority: ACCOUNT_B }],
      ["a different network", { networkId: OTHER_NETWORK_ID }],
    ])("refuses a review bound to %s at admission", async (_name, override) => {
      const { boundary, sign } = createHarness((context, bytes) =>
        settlementReview(context, bytes, override),
      );
      const session = await activate(boundary);
      vi.clearAllMocks();
      const processed = await send(
        boundary,
        session,
        frameFor(session, txPayload(largePayload())),
      );
      session.nextAppSequence += 1;
      if (processed.kind !== "response") throw new Error(processed.kind);
      expect(processed.error).toMatch(/not bound to this session/u);
      expect(sign).not.toHaveBeenCalled();
    });

    it.each([
      ["the displayed winners", { winners: "1" }],
      ["the paired account", { authority: ACCOUNT_B }],
      ["the network", { networkId: OTHER_NETWORK_ID }],
    ])(
      "does not sign when the re-derived review changes %s after approval",
      async (_name, override) => {
        let calls = 0;
        const { boundary, sign } = createHarness((context, bytes) => {
          calls += 1;
          return settlementReview(context, bytes, calls === 1 ? {} : override);
        });
        const session = await activate(boundary);
        vi.clearAllMocks();
        const processed = await send(
          boundary,
          session,
          frameFor(session, txPayload(largePayload())),
        );
        session.nextAppSequence += 1;
        if (processed.kind !== "request") throw new Error(processed.kind);
        const approved = await boundary.approveRequest({
          sessionToken: session.sessionToken,
          requestToken: processed.requestToken,
        });
        expect(approved.signed).toBe(false);
        expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
          type: "sign_result_err",
          code: "SIGNING_FAILED",
          message: "The transaction review changed after it was approved.",
        });
        expect(sign).not.toHaveBeenCalled();
      },
    );

    it("rejects execution-size frames for another session, sequence or direction without advancing state", async () => {
      const { boundary, reviewTransaction } = createHarness();
      const session = await activate(boundary);
      vi.clearAllMocks();
      const other = generateConnectAppKeyPair();
      void other;
      const payload = txPayload(largePayload());
      await expect(
        send(
          boundary,
          session,
          frameFor(session, payload, { seq: session.nextAppSequence + 1 }),
        ),
      ).rejects.toThrow(/expected 2/u);
      await expect(
        send(
          boundary,
          session,
          frameFor(session, payload, { sid: "A".repeat(42) + "A" }),
        ),
      ).rejects.toThrow(/does not match the approved session/u);
      await expect(
        send(boundary, session, frameFor(session, payload, { tamper: true })),
      ).rejects.toThrow();
      expect(reviewTransaction).not.toHaveBeenCalled();
      // The rejected frames changed nothing: the genuine frame at seq 2 is accepted.
      const processed = await send(
        boundary,
        session,
        frameFor(session, payload),
      );
      expect(processed.kind).toBe("request");
    });

    it("closes the corridor while a request awaits approval", async () => {
      const { boundary } = createHarness();
      const session = await activate(boundary);
      vi.clearAllMocks();
      const first = await send(
        boundary,
        session,
        frameFor(session, txPayload(largePayload())),
      );
      session.nextAppSequence += 1;
      expect(first.kind).toBe("request");
      await expect(
        send(boundary, session, frameFor(session, txPayload(largePayload(7)))),
      ).rejects.toThrow(/while another request awaits approval/u);
    });

    it("requires transaction-signing permission before any decryption", async () => {
      const { boundary, reviewTransaction } = createHarness();
      const session = await activate(boundary, {
        methods: ["sign_raw"],
        events: [],
        resources: ["example.test"],
      });
      vi.clearAllMocks();
      await expect(
        send(boundary, session, frameFor(session, txPayload(largePayload()))),
      ).rejects.toThrow(/sign_transaction/u);
      expect(reviewTransaction).not.toHaveBeenCalled();
    });

    it("admits only transaction signing requests through the corridor", async () => {
      const { boundary } = createHarness();
      const session = await activate(boundary, {
        methods: ["sign_raw", "sign_transaction"],
        events: [],
        resources: ["example.test"],
      });
      vi.clearAllMocks();
      const raw = largePayload();
      await expect(
        send(
          boundary,
          session,
          frameFor(session, {
            type: "sign_request_raw",
            domainTag: "example.test",
            bytesHex: bytesToHex(raw),
            bytesBase64: bytesToBase64(raw),
            bytesLength: raw.length,
          }),
        ),
      ).rejects.toThrow(/only a transaction signing request/u);
    });

    it("rejects frames above the execution corridor bound before decoding them", async () => {
      const { boundary, reviewTransaction } = createHarness();
      const session = await activate(boundary);
      vi.clearAllMocks();
      const oversize = new Uint8Array(
        IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES + 1,
      );
      await expect(send(boundary, session, oversize)).rejects.toThrow(
        /invalid or oversized/u,
      );
      const atBound = frameFor(
        session,
        txPayload(
          new Uint8Array(
            IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES -
              IROHA_CONNECT_SIGN_REQUEST_TX_FRAME_OVERHEAD_BYTES +
              1,
          ),
        ),
      );
      expect(atBound.length).toBe(
        IROHA_CONNECT_MAX_EXECUTION_REQUEST_FRAME_BYTES + 1,
      );
      await expect(send(boundary, session, atBound)).rejects.toThrow(
        /invalid or oversized/u,
      );
      expect(reviewTransaction).not.toHaveBeenCalled();
    });
  },
);
