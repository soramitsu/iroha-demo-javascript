// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { createConnectSessionPreview, NetworkId } from "@iroha/iroha-js";
import {
  IrohaConnectBoundary,
  type IrohaConnectBoundaryDependencies,
  type IrohaConnectWalletContext,
} from "../electron/irohaConnectBoundary";
import {
  base64ToBytes,
  bytesToBase64,
  bytesToHex,
  decodeConnectFrame,
  decryptConnectEnvelope,
  deriveConnectDirectionKeys,
  encodeCiphertextConnectFrame,
  encryptConnectEnvelope,
  generateConnectWalletKeyPair,
  hexToBytes,
  type ConnectEnvelopePayload,
  type ConnectPermissions,
  type ConnectPreview,
} from "@/utils/soraswapConnectWire";
import { TEST_TAIRA_NETWORK_ID as TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";
import { deriveAccountAddressView } from "../electron/accountAddress";
import { irohaTransactionPayloadHash } from "../electron/connectTransactionReview";

const ACCOUNT_A = deriveAccountAddressView({
  domain: "default",
  publicKeyHex:
    "CE7FA46C9DCE7EA4B125E2E36BDB63EA33073E7590AC92816AE1E861B7048B03",
  networkPrefix: 369,
}).accountId;
const ACCOUNT_B = deriveAccountAddressView({
  domain: "default",
  publicKeyHex:
    "8E7FA46C9DCE7EA4B125E2E36BDB63EA33073E7590AC92816AE1E861B7048B03",
  networkPrefix: 369,
}).accountId;

const CONTEXT_A: IrohaConnectWalletContext = {
  toriiUrl: "https://taira.sora.org",
  chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
  networkPrefix: 369,
  networkId: TAIRA_NETWORK_ID,
  accountId: ACCOUNT_A,
};

const CONTEXT_B: IrohaConnectWalletContext = {
  ...CONTEXT_A,
  accountId: ACCOUNT_B,
};

const PERMISSIONS: ConnectPermissions = {
  methods: ["sign_raw", "sign_transaction"],
  events: [],
  resources: ["example.test"],
};

const NETWORK_ID = NetworkId.parse(TAIRA_NETWORK_ID);

const exactSessionInput = (
  appKeyPair: { publicKeyHex: string; privateKeyHex: string },
  nonceByte: number,
) => {
  const nonce = Uint8Array.from({ length: 16 }, () => nonceByte);
  const preview = createConnectSessionPreview({
    networkId: NETWORK_ID,
    nonce,
    appKeyPair: {
      publicKey: hexToBytes(appKeyPair.publicKeyHex),
      privateKey: hexToBytes(appKeyPair.privateKeyHex),
    },
  });
  return {
    preview,
    input: {
      sid: preview.sidBase64Url,
      appPublicKeyHex: appKeyPair.publicKeyHex,
      nonceBase64Url: Buffer.from(nonce).toString("base64url"),
      relayToken: "relay-secret",
      requestedNetworkId: TAIRA_NETWORK_ID,
    },
  };
};

const fakeSignature = {
  algorithmCode: 0,
  algorithmLabel: "Ed25519",
  signatureHex: bytesToHex(Uint8Array.from({ length: 64 }, () => 0x5a)),
  signatureBase64: bytesToBase64(Uint8Array.from({ length: 64 }, () => 0x5a)),
};

const createHarness = (input?: {
  authorize?: IrohaConnectBoundaryDependencies["authorize"];
  now?: () => number;
  randomToken?: () => string;
}) => {
  const assertContext = vi.fn(async (context: IrohaConnectWalletContext) => ({
    ...context,
  }));
  const authorize = vi.fn(input?.authorize ?? (async () => true));
  const sign = vi.fn(
    async (context: IrohaConnectWalletContext, message: Uint8Array) => {
      void context;
      void message;
      return { ...fakeSignature };
    },
  );
  const reviewTransaction = vi.fn(
    (context: IrohaConnectWalletContext, payloadBytes: Uint8Array) => {
      if (Buffer.from(payloadBytes).toString("utf8") === "not a payload") {
        throw new Error(
          "payload authority does not match the requested signer",
        );
      }
      const payloadHash = irohaTransactionPayloadHash(payloadBytes);
      return {
        payloadHash,
        review: {
          schema: "iroha.wallet.connect-transaction-review.v1" as const,
          networkId: context.networkId,
          authority: context.accountId,
          payloadHashHex: bytesToHex(payloadHash),
          payloadByteLength: payloadBytes.length,
          creationTimeMs: "1",
          ttlMs: "60000",
          executable: "instructions" as const,
          instructions: [
            {
              index: 1,
              wireId: "iroha.transfer",
              kind: "transfer" as const,
              title: "Transfer asset",
              fields: [{ label: "Amount", value: "10" }],
              json: null,
              warning: null,
            },
          ],
          warnings: [],
        },
      };
    },
  );
  const boundary = new IrohaConnectBoundary({
    assertContext,
    authorize,
    reviewTransaction,
    sign,
    ...(input?.now ? { now: input.now } : {}),
    ...(input?.randomToken ? { randomToken: input.randomToken } : {}),
  });
  return { boundary, assertContext, authorize, reviewTransaction, sign };
};

type ActiveHarnessSession = {
  sessionToken: string;
  sid: string;
  appKey: Uint8Array;
  walletKey: Uint8Array;
  nextAppSequence: number;
  nextWalletSequence: number;
};

const activateSession = async (
  boundary: IrohaConnectBoundary,
  input: {
    context?: IrohaConnectWalletContext;
    permissions?: ConnectPermissions | null;
    sidByte?: number;
  } = {},
): Promise<ActiveHarnessSession> => {
  const context = input.context ?? CONTEXT_A;
  const appKeyPair = generateConnectWalletKeyPair();
  const identity = exactSessionInput(appKeyPair, input.sidByte ?? 1);
  const sid = identity.input.sid;
  boundary.setContext(context);
  const prepared = await boundary.prepareSession({
    context,
    ...identity.input,
    permissions: input.permissions ?? PERMISSIONS,
  });
  const approved = await boundary.approveSession(prepared);
  const approvalFrame = decodeConnectFrame(base64ToBytes(approved.frameBase64));
  if (approvalFrame.control?.type !== "approve") {
    throw new Error("Expected an IrohaConnect approval frame.");
  }
  const preview: ConnectPreview = {
    sid,
    sidBytesHex: bytesToHex(identity.preview.sidBytes),
    nonceHex: bytesToHex(identity.preview.nonce),
    privateKeyHex: appKeyPair.privateKeyHex,
    publicKeyHex: appKeyPair.publicKeyHex,
    walletUri: "",
    appUri: "",
    wsUrl: "",
    createdAt: 0,
  };
  const keys = deriveConnectDirectionKeys(
    preview,
    approvalFrame.control.walletPublicKeyHex,
  );
  return {
    sessionToken: approved.sessionToken,
    sid,
    ...keys,
    nextAppSequence: 2,
    nextWalletSequence: 2,
  };
};

const sendPayload = (
  boundary: IrohaConnectBoundary,
  session: ActiveHarnessSession,
  payload: ConnectEnvelopePayload,
) => {
  const sequence = session.nextAppSequence;
  session.nextAppSequence += 1;
  const aead = encryptConnectEnvelope(
    session.appKey,
    session.sid,
    "app_to_wallet",
    sequence,
    payload,
  );
  return boundary.processFrame({
    sessionToken: session.sessionToken,
    frameBase64: bytesToBase64(
      encodeCiphertextConnectFrame({
        sid: session.sid,
        direction: "app_to_wallet",
        seq: sequence,
        aead,
      }),
    ),
  });
};

const decryptResponse = (
  session: ActiveHarnessSession,
  frameBase64: string,
) => {
  const frame = decodeConnectFrame(base64ToBytes(frameBase64));
  const sequence = session.nextWalletSequence;
  session.nextWalletSequence += 1;
  expect(frame.seq).toBe(sequence);
  if (!frame.ciphertext) {
    throw new Error("Expected an encrypted IrohaConnect response.");
  }
  return decryptConnectEnvelope(
    session.walletKey,
    session.sid,
    "wallet_to_app",
    sequence,
    hexToBytes(frame.ciphertext.aeadHex),
  ).payload;
};

const txPayload = (bytes: Uint8Array): ConnectEnvelopePayload => ({
  type: "sign_request_tx",
  txBytesHex: bytesToHex(bytes),
  txBytesBase64: bytesToBase64(bytes),
  txBytesLength: bytes.length,
});

describe("IrohaConnect transaction requests", () => {
  it("reviews the payload and signs only its Iroha payload hash after approval", async () => {
    const { boundary, authorize, reviewTransaction, sign } = createHarness();
    const session = await activateSession(boundary, {
      permissions: {
        methods: ["sign_raw", "sign_transaction"],
        events: [],
        resources: ["iroha:torii:canonical-request:v1"],
      },
    });
    authorize.mockClear();
    sign.mockClear();
    const payload = Buffer.from("canonical unsigned payload bytes");

    const processed = await sendPayload(boundary, session, txPayload(payload));
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect transaction request.");
    }
    expect(processed.review).toMatchObject({
      networkId: CONTEXT_A.networkId,
      authority: CONTEXT_A.accountId,
      payloadHashHex: bytesToHex(irohaTransactionPayloadHash(payload)),
    });
    expect(sign).not.toHaveBeenCalled();

    const approved = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });

    expect(approved.signed).toBe(true);
    expect(authorize).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "sign_request_tx",
        networkId: CONTEXT_A.networkId,
        review: processed.review,
      }),
    );
    expect(reviewTransaction).toHaveBeenCalledTimes(2);
    expect(sign).toHaveBeenCalledTimes(1);
    const signedMessage = sign.mock.calls[0]![1];
    expect(bytesToHex(signedMessage)).toBe(
      bytesToHex(irohaTransactionPayloadHash(payload)),
    );
    expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
      type: "sign_result_ok",
    });
  });

  it("answers an unreviewable payload with INVALID_TRANSACTION and keeps the slot free", async () => {
    const { boundary, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    sign.mockClear();

    const rejected = await sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("not a payload")),
    );
    expect(rejected.kind).toBe("response");
    if (rejected.kind !== "response") return;
    expect(decryptResponse(session, rejected.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "INVALID_TRANSACTION",
    });
    expect(rejected.error).toContain("refused this transaction");

    const next = await sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("ok")),
    );
    expect(next.kind).toBe("request");
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("refuses to sign when the payload hash changes between review and approval", async () => {
    const { boundary, reviewTransaction, sign } = createHarness();
    const session = await activateSession(boundary);
    sign.mockClear();
    const processed = await sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("payload")),
    );
    if (processed.kind !== "request") throw new Error("Expected a request.");
    const original = reviewTransaction.getMockImplementation()!;
    reviewTransaction.mockImplementationOnce((context, bytes) => {
      const result = original(context, bytes);
      return {
        ...result,
        payloadHash: Uint8Array.from({ length: 32 }, () => 1),
      };
    });

    const approved = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });

    expect(approved.signed).toBe(false);
    expect(sign).not.toHaveBeenCalled();
    expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "SIGNING_FAILED",
    });
  });
});

describe("IrohaConnect preload-owned approval boundary", () => {
  it("requires generated boundary tokens to be canonical 32-byte base64url", async () => {
    const { boundary, assertContext, authorize, sign } = createHarness({
      randomToken: () => "renderer-shaped-token",
    });
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectWalletKeyPair();
    const identity = exactSessionInput(appKeyPair, 40);

    await expect(
      boundary.prepareSession({
        context: CONTEXT_A,
        ...identity.input,
        permissions: PERMISSIONS,
      }),
    ).rejects.toThrow("exact 32-byte base64url token");

    expect(assertContext).toHaveBeenCalledTimes(1);
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("rejects noncanonical text and native confirmation controls", async () => {
    const { boundary, assertContext, authorize, sign } = createHarness();
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectWalletKeyPair();
    const identity = exactSessionInput(appKeyPair, 42);

    await expect(
      boundary.prepareSession({
        context: CONTEXT_A,
        ...identity.input,
        relayToken: "relay\u202esecret",
        permissions: PERMISSIONS,
      }),
    ).rejects.toThrow("bounded canonical text");

    expect(assertContext).not.toHaveBeenCalled();
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("requires an origin-only endpoint before endpoint or vault access", async () => {
    const { boundary, assertContext, authorize, sign } = createHarness();
    const context = { ...CONTEXT_A, toriiUrl: "https://taira.sora.org/proxy" };
    expect(() => boundary.setContext(context)).toThrow(
      "canonical endpoint origin",
    );

    expect(assertContext).not.toHaveBeenCalled();
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("rejects direct session approval calls before authorization or vault access", async () => {
    const { boundary, authorize, sign } = createHarness();
    boundary.setContext(CONTEXT_A);

    await expect(
      boundary.approveSession({ approvalToken: "renderer-invented" }),
    ).rejects.toThrow("invalid or already used");

    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("rejects an unbound SID tuple before authorization or vault access", async () => {
    const { boundary, assertContext, authorize, sign } = createHarness();
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectWalletKeyPair();
    const identity = exactSessionInput(appKeyPair, 2);

    await expect(
      boundary.prepareSession({
        context: CONTEXT_A,
        ...identity.input,
        nonceBase64Url: Buffer.alloc(16, 0x7f).toString("base64url"),
        permissions: PERMISSIONS,
      }),
    ).rejects.toThrow("does not bind the exact NetworkId");

    expect(assertContext).not.toHaveBeenCalled();
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("rejects malformed permission manifests before endpoint or vault access", async () => {
    const sparseMethods = new Array<string>(2);
    sparseMethods[1] = "sign_raw";
    const malformed: unknown[] = [
      { methods: ["sign_raw", "sign_raw"], events: [], resources: null },
      { methods: new Array(17).fill("method"), events: [], resources: null },
      { methods: ["sign_raw"], events: [], resources: null, extra: true },
      {
        methods: Object.assign(["sign_raw"], { extra: true }),
        events: [],
        resources: null,
      },
      { methods: sparseMethods, events: [], resources: null },
      { methods: new Uint8Array([1]), events: [], resources: null },
    ];

    for (const permissions of malformed) {
      const { boundary, assertContext, authorize, sign } = createHarness();
      boundary.setContext(CONTEXT_A);
      const appKeyPair = generateConnectWalletKeyPair();
      const identity = exactSessionInput(appKeyPair, 41);

      await expect(
        boundary.prepareSession({
          context: CONTEXT_A,
          ...identity.input,
          permissions: permissions as ConnectPermissions,
        }),
      ).rejects.toThrow("exact bounded permission manifest");
      expect(assertContext).not.toHaveBeenCalled();
      expect(authorize).not.toHaveBeenCalled();
      expect(sign).not.toHaveBeenCalled();
    }
  });

  it("requires trusted native authorization before the pairing signature", async () => {
    const { boundary, authorize, sign } = createHarness({
      authorize: async () => false,
    });
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectWalletKeyPair();
    const identity = exactSessionInput(appKeyPair, 2);
    const prepared = await boundary.prepareSession({
      context: CONTEXT_A,
      ...identity.input,
      permissions: PERMISSIONS,
    });

    await expect(boundary.approveSession(prepared)).rejects.toThrow(
      "approval was rejected",
    );

    expect(authorize).toHaveBeenCalledTimes(1);
    expect(sign).not.toHaveBeenCalled();
  });

  it("consumes pairing approval tokens before awaiting and rejects replay", async () => {
    let releaseAuthorization!: (value: boolean) => void;
    const { boundary, authorize, sign } = createHarness({
      authorize: () =>
        new Promise<boolean>((resolve) => {
          releaseAuthorization = resolve;
        }),
    });
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectWalletKeyPair();
    const identity = exactSessionInput(appKeyPair, 3);
    const prepared = await boundary.prepareSession({
      context: CONTEXT_A,
      ...identity.input,
      permissions: PERMISSIONS,
    });

    const first = boundary.approveSession(prepared);
    await vi.waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
    await expect(boundary.approveSession(prepared)).rejects.toThrow(
      "invalid or already used",
    );
    releaseAuthorization(true);
    await first;

    expect(sign).toHaveBeenCalledTimes(1);
  });

  it("invalidates pending pairing when its socket generation closes, even on the same wallet context", async () => {
    let releaseAuthorization!: (value: boolean) => void;
    const { boundary, authorize, sign } = createHarness({
      authorize: () =>
        new Promise<boolean>((resolve) => {
          releaseAuthorization = resolve;
        }),
    });
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectWalletKeyPair();
    const identity = exactSessionInput(appKeyPair, 31);
    const prepared = await boundary.prepareSession({
      context: CONTEXT_A,
      ...identity.input,
      permissions: PERMISSIONS,
    });

    const approval = boundary.approveSession(prepared);
    await vi.waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
    boundary.reset();
    boundary.setContext(CONTEXT_A);
    releaseAuthorization(true);

    await expect(approval).rejects.toThrow("stale");
    expect(sign).not.toHaveBeenCalled();
  });

  it("enforces the exact retained Open permission manifest before prompting or signing", async () => {
    const { boundary, authorize, sign } = createHarness();
    const session = await activateSession(boundary, {
      permissions: {
        methods: ["sign_raw"],
        events: [],
        resources: ["allowed.domain"],
      },
    });
    authorize.mockClear();
    sign.mockClear();

    const processed = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "other.domain",
      bytesHex: "0102",
      bytesBase64: bytesToBase64(Uint8Array.of(1, 2)),
      bytesLength: 2,
    });

    expect(processed.kind).toBe("response");
    if (processed.kind !== "response") return;
    expect(decryptResponse(session, processed.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "PERMISSION_DENIED",
    });
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("rejects renderer-invented and wrong-session request tokens before vault access", async () => {
    const { boundary, authorize, sign } = createHarness();
    const firstSession = await activateSession(boundary, { sidByte: 4 });
    authorize.mockClear();
    sign.mockClear();
    const processed = await sendPayload(boundary, firstSession, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "010203",
      bytesBase64: bytesToBase64(Uint8Array.of(1, 2, 3)),
      bytesLength: 3,
    });
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    await expect(
      boundary.approveRequest({
        sessionToken: firstSession.sessionToken,
        requestToken: "renderer-invented",
      }),
    ).rejects.toThrow("invalid, stale, or belongs to another session");
    await expect(
      boundary.approveRequest({
        sessionToken: "another-session",
        requestToken: processed.requestToken,
      }),
    ).rejects.toThrow("session token is invalid or stale");

    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });

  it("keeps the session request slot occupied while authorization is pending", async () => {
    let releaseAuthorization!: (value: boolean) => void;
    const { boundary, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    authorize.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          releaseAuthorization = resolve;
        }),
    );
    sign.mockClear();
    const exactBytes = Uint8Array.of(0, 255, 17, 93, 4);
    const processed = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: bytesToHex(exactBytes),
      bytesBase64: bytesToBase64(exactBytes),
      bytesLength: exactBytes.length,
    });
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    const first = boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    await vi.waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
    await expect(
      boundary.approveRequest({
        sessionToken: session.sessionToken,
        requestToken: processed.requestToken,
      }),
    ).rejects.toThrow("invalid, stale, or belongs to another session");

    const overlapping = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "09",
      bytesBase64: bytesToBase64(Uint8Array.of(9)),
      bytesLength: 1,
    });
    expect(overlapping.kind).toBe("response");
    if (overlapping.kind !== "response") return;
    expect(decryptResponse(session, overlapping.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "REQUEST_IN_FLIGHT",
    });

    releaseAuthorization(true);
    const response = await first;

    expect(response.signed).toBe(true);
    expect(sign).toHaveBeenCalledTimes(1);
    expect(sign.mock.calls[0]?.[0]).toEqual(CONTEXT_A);
    expect(Array.from(sign.mock.calls[0]?.[1] ?? [])).toEqual(
      Array.from(exactBytes),
    );
    expect(decryptResponse(session, response.frameBase64)).toMatchObject({
      type: "sign_result_ok",
    });

    const next = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "0a",
      bytesBase64: bytesToBase64(Uint8Array.of(10)),
      bytesLength: 1,
    });
    expect(next.kind).toBe("request");
    if (next.kind === "request") {
      const rejected = boundary.rejectRequest({
        sessionToken: session.sessionToken,
        requestToken: next.requestToken,
      });
      expect(decryptResponse(session, rejected.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "USER_REJECTED",
      });
    }
  });

  it("keeps the slot occupied through signing and emits no stale result after close", async () => {
    let releaseSigning!: (
      value: Awaited<ReturnType<IrohaConnectBoundaryDependencies["sign"]>>,
    ) => void;
    const { boundary, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    sign.mockClear();
    sign.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseSigning = resolve;
        }),
    );
    const processed = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "0b",
      bytesBase64: bytesToBase64(Uint8Array.of(11)),
      bytesLength: 1,
    });
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    const approval = boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    await vi.waitFor(() => expect(sign).toHaveBeenCalledTimes(1));

    const overlapping = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "0c",
      bytesBase64: bytesToBase64(Uint8Array.of(12)),
      bytesLength: 1,
    });
    expect(overlapping.kind).toBe("response");
    if (overlapping.kind !== "response") return;
    expect(decryptResponse(session, overlapping.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "REQUEST_IN_FLIGHT",
    });

    boundary.closeSession(session.sessionToken);
    releaseSigning({ ...fakeSignature });
    await expect(approval).rejects.toThrow(/closed or stale/u);
  });

  it("consumes an expired token with an encrypted error and reopens the slot", async () => {
    let now = 1_000;
    const { boundary, authorize, sign } = createHarness({ now: () => now });
    const session = await activateSession(boundary);
    authorize.mockClear();
    sign.mockClear();
    const processed = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "0d",
      bytesBase64: bytesToBase64(Uint8Array.of(13)),
      bytesLength: 1,
    });
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    now += 2 * 60_000 + 1;
    const expired = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    expect(expired.signed).toBe(false);
    expect(decryptResponse(session, expired.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "REQUEST_EXPIRED",
    });
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();

    const next = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "0e",
      bytesBase64: bytesToBase64(Uint8Array.of(14)),
      bytesLength: 1,
    });
    expect(next.kind).toBe("request");
  });

  it("fails stale wallet context after the prompt and before vault access", async () => {
    let releaseAuthorization!: (value: boolean) => void;
    const { boundary, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    authorize.mockImplementationOnce(
      () =>
        new Promise<boolean>((resolve) => {
          releaseAuthorization = resolve;
        }),
    );
    sign.mockClear();
    const processed = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "09",
      bytesBase64: bytesToBase64(Uint8Array.of(9)),
      bytesLength: 1,
    });
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    const approval = boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    await vi.waitFor(() => expect(authorize).toHaveBeenCalledTimes(1));
    boundary.setContext(CONTEXT_B);
    releaseAuthorization(true);

    await expect(approval).rejects.toThrow(
      /active wallet context|closed or stale/u,
    );
    expect(sign).not.toHaveBeenCalled();
  });

  it("turns native request rejection into an encrypted error without signing", async () => {
    const { boundary, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    authorize.mockResolvedValueOnce(false);
    sign.mockClear();
    const processed = await sendPayload(boundary, session, {
      type: "sign_request_raw",
      domainTag: "example.test",
      bytesHex: "07",
      bytesBase64: bytesToBase64(Uint8Array.of(7)),
      bytesLength: 1,
    });
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    const response = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });

    expect(response.signed).toBe(false);
    expect(decryptResponse(session, response.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "USER_REJECTED",
    });
    expect(sign).not.toHaveBeenCalled();
  });
});

describe("IrohaConnect transaction review off the calling thread", () => {
  // The default 1 s is too short for a heavily loaded test host.
  const REVIEW_WAIT = { timeout: 60_000 };
  type ReviewResult = Awaited<
    ReturnType<IrohaConnectBoundaryDependencies["reviewTransaction"]>
  >;
  const deferReview = (
    reviewTransaction: ReturnType<typeof createHarness>["reviewTransaction"],
  ) => {
    const original = reviewTransaction.getMockImplementation()!;
    let release!: () => void;
    let fail!: (error: Error) => void;
    reviewTransaction.mockImplementationOnce(
      (context, bytes) =>
        new Promise<ReviewResult>((resolve, reject) => {
          release = () => resolve(original(context, bytes) as ReviewResult);
          fail = reject;
        }) as never,
    );
    return {
      release: () => release(),
      fail: (error: Error) => fail(error),
    };
  };
  const rawPayload = (byte: number): ConnectEnvelopePayload => ({
    type: "sign_request_raw",
    domainTag: "example.test",
    bytesHex: bytesToHex(Uint8Array.of(byte)),
    bytesBase64: bytesToBase64(Uint8Array.of(byte)),
    bytesLength: 1,
  });

  it("holds the only request slot while the review runs and answers frames in order", async () => {
    const { boundary, reviewTransaction } = createHarness();
    const session = await activateSession(boundary);
    const review = deferReview(reviewTransaction);
    const admission = sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("settlement under review")),
    );
    await vi.waitFor(
      () => expect(reviewTransaction).toHaveBeenCalledTimes(1),
      REVIEW_WAIT,
    );

    // A second request is refused while the first is still under review.
    const overlapping = await sendPayload(boundary, session, rawPayload(1));
    expect(overlapping.kind).toBe("response");
    if (overlapping.kind !== "response") return;
    expect(decryptResponse(session, overlapping.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "REQUEST_IN_FLIGHT",
    });
    expect(reviewTransaction).toHaveBeenCalledTimes(1);

    review.release();
    const processed = await admission;
    expect(processed.kind).toBe("request");
    if (processed.kind !== "request") return;
    expect(processed.review?.payloadByteLength).toBe(
      Buffer.byteLength("settlement under review"),
    );
    const rejected = boundary.rejectRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    expect(decryptResponse(session, rejected.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "USER_REJECTED",
    });
  });

  it("issues no request token until the review settles", async () => {
    const { boundary, reviewTransaction } = createHarness();
    const session = await activateSession(boundary);
    const review = deferReview(reviewTransaction);
    const admission = sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("pending")),
    );
    await vi.waitFor(
      () => expect(reviewTransaction).toHaveBeenCalledTimes(1),
      REVIEW_WAIT,
    );
    const guess = "A".repeat(43);
    await expect(
      boundary.approveRequest({
        sessionToken: session.sessionToken,
        requestToken: guess,
      }),
    ).rejects.toThrow("invalid, stale, or belongs to another session");
    expect(() =>
      boundary.rejectRequest({
        sessionToken: session.sessionToken,
        requestToken: guess,
      }),
    ).toThrow("invalid, stale, or belongs to another session");
    review.release();
    expect((await admission).kind).toBe("request");
  });

  it("releases the slot with INVALID_TRANSACTION when the review fails", async () => {
    const { boundary, reviewTransaction } = createHarness();
    const session = await activateSession(boundary);
    const review = deferReview(reviewTransaction);
    const admission = sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("refused later")),
    );
    await vi.waitFor(
      () => expect(reviewTransaction).toHaveBeenCalledTimes(1),
      REVIEW_WAIT,
    );
    review.fail(new Error("settlement outcome differs from its statement"));
    const refused = await admission;
    expect(refused.kind).toBe("response");
    if (refused.kind !== "response") return;
    expect(refused.error).toBe(
      "The wallet refused this transaction: settlement outcome differs from its statement",
    );
    expect(decryptResponse(session, refused.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "INVALID_TRANSACTION",
    });
    const next = await sendPayload(boundary, session, rawPayload(2));
    expect(next.kind).toBe("request");
  });

  it.each([
    [
      "the session closes",
      (boundary: IrohaConnectBoundary, session: ActiveHarnessSession) =>
        boundary.closeSession(session.sessionToken),
    ],
    [
      "the wallet context changes",
      (boundary: IrohaConnectBoundary) => boundary.setContext(CONTEXT_B),
    ],
    [
      "the boundary resets",
      (boundary: IrohaConnectBoundary) => boundary.reset(),
    ],
  ])("discards a review that finishes after %s", async (_name, interrupt) => {
    const { boundary, reviewTransaction, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    for (const outcome of ["release", "fail"] as const) {
      const live =
        outcome === "release" ? session : await activateSession(boundary);
      authorize.mockClear();
      sign.mockClear();
      const review = deferReview(reviewTransaction);
      const admission = sendPayload(
        boundary,
        live,
        txPayload(Buffer.from(`interrupted ${outcome}`)),
      );
      await vi.waitFor(
        () => expect(reviewTransaction).toHaveBeenCalled(),
        REVIEW_WAIT,
      );
      reviewTransaction.mockClear();
      interrupt(boundary, live);
      if (outcome === "release") review.release();
      else review.fail(new Error("refused"));
      await expect(admission).rejects.toThrow(
        /closed or stale|does not match this IrohaConnect approval/u,
      );
      expect(authorize).not.toHaveBeenCalled();
      expect(sign).not.toHaveBeenCalled();
      boundary.setContext(CONTEXT_A);
    }
  });

  it("re-derives the review at approval off-thread and signs nothing if the session closes meanwhile", async () => {
    const { boundary, reviewTransaction, authorize, sign } = createHarness();
    const session = await activateSession(boundary);
    const processed = await sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("approve me")),
    );
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }
    sign.mockClear();
    const review = deferReview(reviewTransaction);
    const approval = boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    await vi.waitFor(
      () => expect(reviewTransaction).toHaveBeenCalledTimes(2),
      REVIEW_WAIT,
    );
    expect(authorize).toHaveBeenCalled();

    // The re-review holds the slot too.
    const overlapping = await sendPayload(boundary, session, rawPayload(3));
    expect(overlapping.kind).toBe("response");
    if (overlapping.kind === "response") {
      expect(decryptResponse(session, overlapping.frameBase64)).toMatchObject({
        code: "REQUEST_IN_FLIGHT",
      });
    }

    boundary.closeSession(session.sessionToken);
    review.release();
    await expect(approval).rejects.toThrow(/closed or stale/u);
    expect(sign).not.toHaveBeenCalled();
  });

  it("signs the payload hash once the awaited re-review matches", async () => {
    const { boundary, reviewTransaction, sign } = createHarness();
    const session = await activateSession(boundary);
    const payload = Buffer.from("async approval");
    const processed = await sendPayload(boundary, session, txPayload(payload));
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }
    const review = deferReview(reviewTransaction);
    sign.mockClear();
    const approval = boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });
    await vi.waitFor(
      () => expect(reviewTransaction).toHaveBeenCalledTimes(2),
      REVIEW_WAIT,
    );
    expect(sign).not.toHaveBeenCalled();
    review.release();
    const approved = await approval;
    expect(approved.signed).toBe(true);
    expect(Array.from(sign.mock.calls.at(-1)?.[1] ?? [])).toEqual(
      Array.from(irohaTransactionPayloadHash(payload)),
    );
  });
});
