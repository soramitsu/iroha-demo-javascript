// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { ed25519 } from "@noble/curves/ed25519";
import { createConnectSessionPreview, NetworkId } from "@iroha/iroha-js";
import {
  OffchainSignaturePurposeV1,
  TORII_CANONICAL_REQUEST_DOMAIN_TAG,
  verifyOffchainSignatureV1,
} from "@iroha/iroha-js/connect-browser";
import {
  IrohaConnectBoundary,
  requireSameIrohaConnectWalletContext,
  type ConnectTransactionReviewResult,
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
  hexToBytes,
  type ConnectEnvelopePayload,
  type ConnectPermissions,
  type ConnectPreview,
} from "@/utils/soraswapConnectWire";
import { TEST_TAIRA_NETWORK_ID as TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";
import { deriveAccountAddressView } from "../electron/accountAddress";
import { sha256 } from "@noble/hashes/sha256";
import type { RegisteredAccountSigningKey } from "../electron/offchainSigningKey";
import {
  registeredWalletSigningKey,
  signingKeyResponseBody,
  walletRawSigningDependencies,
} from "./helpers/irohaConnectRawSigning";
import { generateConnectAppKeyPair } from "./helpers/irohaConnectSession";

// The transaction (controller) key of account A; raw requests never use it.
const ACCOUNT_A_PRIVATE_KEY = Buffer.alloc(32, 0x41);
const ACCOUNT_A_PUBLIC_KEY = Buffer.from(
  ed25519.getPublicKey(ACCOUNT_A_PRIVATE_KEY),
);
const ACCOUNT_A = deriveAccountAddressView({
  publicKeyHex: ACCOUNT_A_PUBLIC_KEY.toString("hex"),
  networkPrefix: 369,
}).accountId;
/** Account A's committed signing key: the wallet's derived key, generation 1. */
const REGISTERED_SIGNING_KEY = registeredWalletSigningKey(
  ACCOUNT_A_PRIVATE_KEY,
);
const ACCOUNT_B_PUBLIC_KEY_HEX =
  "8e7fa46c9dce7ea4b125e2e36bdb63ea33073e7590ac92816ae1e861b7048b03";
const ACCOUNT_B = deriveAccountAddressView({
  publicKeyHex: ACCOUNT_B_PUBLIC_KEY_HEX,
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
  resolveAccountSigningKey?: IrohaConnectBoundaryDependencies["resolveAccountSigningKey"];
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
    (
      context: IrohaConnectWalletContext,
      payloadBytes: Uint8Array,
    ): ConnectTransactionReviewResult => {
      if (Buffer.from(payloadBytes).toString("utf8") === "not a payload") {
        throw new Error(
          "payload authority does not match the requested signer",
        );
      }
      const payloadHash = sha256(payloadBytes);
      return {
        payloadHash,
        review: {
          schema: "iroha.connect-transaction-review.v1" as const,
          networkId: context.networkId,
          authority: context.accountId,
          payloadHashHex: bytesToHex(payloadHash),
          payloadByteLength: payloadBytes.length,
          creationTimeMs: "1",
          ttlMs: "60000",
          metadata: "{}",
          feePayment: {
            payer: null,
            sponsorProgram: null,
            gasLimit: null,
            chargeLimits: [],
          },
          instructions: [
            {
              index: 1,

              kind: "transfer" as const,
              title: "Transfer asset",
              fields: [{ label: "Amount", value: "10" }],
              json: null,
            },
          ],
          warnings: [],
        },
      };
    },
  );
  // The production raw-signing path over account A's key; committed state
  // holds the wallet's derived signing key unless a test says otherwise.
  const rawSigning = walletRawSigningDependencies({
    accountPrivateKey: ACCOUNT_A_PRIVATE_KEY,
  });
  const resolveAccountSigningKey = vi.fn(
    input?.resolveAccountSigningKey ??
      (async (): Promise<RegisteredAccountSigningKey | null> => ({
        ...REGISTERED_SIGNING_KEY,
      })),
  );
  const walletSigningPublicKey = vi.fn(rawSigning.walletSigningPublicKey);
  const signRaw = vi.fn(rawSigning.signRaw);
  const accountPublicKey = vi.fn(async (context: IrohaConnectWalletContext) =>
    context.accountId === ACCOUNT_B
      ? ACCOUNT_B_PUBLIC_KEY_HEX
      : ACCOUNT_A_PUBLIC_KEY.toString("hex"),
  );
  const boundary = new IrohaConnectBoundary({
    assertContext,
    authorize,
    reviewTransaction,
    sign,
    accountPublicKey,
    resolveAccountSigningKey,
    walletSigningPublicKey,
    signRaw,
    ...(input?.now ? { now: input.now } : {}),
    ...(input?.randomToken ? { randomToken: input.randomToken } : {}),
  });
  return {
    boundary,
    assertContext,
    authorize,
    reviewTransaction,
    sign,
    accountPublicKey,
    resolveAccountSigningKey,
    walletSigningPublicKey,
    signRaw,
  };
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
  const appKeyPair = generateConnectAppKeyPair();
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
    approvalFrame.control.walletCiphertextHex,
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
    const {
      boundary,
      authorize,
      reviewTransaction,
      sign,
      resolveAccountSigningKey,
      signRaw,
    } = createHarness();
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
      payloadHashHex: bytesToHex(sha256(payload)),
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
    expect(bytesToHex(signedMessage)).toBe(bytesToHex(sha256(payload)));
    expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
      type: "sign_result_ok",
      signature: fakeSignature,
    });
    // Transactions stay with the controller key: no off-chain signing key is
    // read or used, even in a session that also grants raw signing.
    expect(resolveAccountSigningKey).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();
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

  it.each(["unknown", "undecoded"] as const)(
    "refuses a batch containing an instruction the SDK marks %s",
    async (kind) => {
      const { boundary, authorize, reviewTransaction, sign } = createHarness();
      const session = await activateSession(boundary);
      authorize.mockClear();
      sign.mockClear();
      const original = reviewTransaction.getMockImplementation()!;
      reviewTransaction.mockImplementationOnce((context, bytes) => {
        const result = original(context, bytes);
        result.review.instructions.push({
          index: 2,
          kind,
          title: "SettleGameSessionV1",
          fields: [],
          json: null,
        });
        return result;
      });
      const result = await sendPayload(
        boundary,
        session,
        txPayload(Buffer.from("batch")),
      );
      if (result.kind !== "response") throw new Error("Expected a refusal.");
      expect(decryptResponse(session, result.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "INVALID_TRANSACTION",
      });
      expect(result.error).toContain("SettleGameSessionV1");
      expect(authorize).not.toHaveBeenCalled();
      expect(sign).not.toHaveBeenCalled();
    },
  );

  it.each(["payload hash", "fee payer"] as const)(
    "refuses to sign when the %s changes after review",
    async (change) => {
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
        if (change === "fee payer") result.review.feePayment.payer = "sponsor";
        else result.payloadHash = new Uint8Array(32).fill(1);
        return result;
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
    },
  );
});

describe("IrohaConnect preload-owned approval boundary", () => {
  it("requires generated boundary tokens to be canonical 32-byte base64url", async () => {
    const { boundary, assertContext, authorize, sign } = createHarness({
      randomToken: () => "renderer-shaped-token",
    });
    boundary.setContext(CONTEXT_A);
    const appKeyPair = generateConnectAppKeyPair();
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
    const appKeyPair = generateConnectAppKeyPair();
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
    const appKeyPair = generateConnectAppKeyPair();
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
      const appKeyPair = generateConnectAppKeyPair();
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
    const appKeyPair = generateConnectAppKeyPair();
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
    const appKeyPair = generateConnectAppKeyPair();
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

  it("names the account's controller key in the Approve frame and refuses any other key", async () => {
    const { boundary, accountPublicKey, authorize, sign } = createHarness();
    boundary.setContext(CONTEXT_A);
    const prepare = (nonceByte: number) =>
      boundary.prepareSession({
        context: CONTEXT_A,
        ...exactSessionInput(generateConnectAppKeyPair(), nonceByte).input,
        permissions: PERMISSIONS,
      });

    const prepared = await prepare(4);
    // The vault is not read until the user has approved the session.
    expect(accountPublicKey).not.toHaveBeenCalled();
    const approved = await boundary.approveSession(prepared);
    expect(authorize.mock.invocationCallOrder[0]).toBeLessThan(
      accountPublicKey.mock.invocationCallOrder[0]!,
    );
    expect(
      decodeConnectFrame(base64ToBytes(approved.frameBase64)).control,
    ).toMatchObject({
      type: "approve",
      accountId: ACCOUNT_A,
      accountPublicKeyHex: ACCOUNT_A_PUBLIC_KEY.toString("hex"),
    });
    boundary.closeSession(approved.sessionToken);

    sign.mockClear();
    for (const [index, wrongKey] of [
      ACCOUNT_B_PUBLIC_KEY_HEX,
      ACCOUNT_A_PUBLIC_KEY.toString("hex").toUpperCase(),
      ACCOUNT_A_PUBLIC_KEY.toString("hex").slice(2),
      "",
    ].entries()) {
      accountPublicKey.mockResolvedValueOnce(wrongKey);
      await expect(
        boundary.approveSession(await prepare(5 + index)),
      ).rejects.toThrow("does not control the approved account");
    }
    expect(sign).not.toHaveBeenCalled();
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
    const appKeyPair = generateConnectAppKeyPair();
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
    const { boundary, authorize, sign, resolveAccountSigningKey, signRaw } =
      createHarness();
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
    expect(resolveAccountSigningKey).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();
  });

  it("rejects renderer-invented and wrong-session request tokens before vault access", async () => {
    const { boundary, authorize, sign, signRaw } = createHarness();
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
    expect(signRaw).not.toHaveBeenCalled();
  });

  it("keeps the session request slot occupied while authorization is pending", async () => {
    let releaseAuthorization!: (value: boolean) => void;
    const { boundary, authorize, sign, signRaw } = createHarness();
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
    // The exact outer bytes go to the off-chain signer, never to the
    // controller key.
    expect(sign).not.toHaveBeenCalled();
    expect(signRaw).toHaveBeenCalledTimes(1);
    expect(signRaw.mock.calls[0]?.[0]).toEqual(CONTEXT_A);
    expect(signRaw.mock.calls[0]?.[1]).toMatchObject({
      domainTag: "example.test",
      signingKey: REGISTERED_SIGNING_KEY,
    });
    expect(Array.from(signRaw.mock.calls[0]?.[1].bytes ?? [])).toEqual(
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
      value: Awaited<ReturnType<IrohaConnectBoundaryDependencies["signRaw"]>>,
    ) => void;
    const { boundary, authorize, signRaw } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    signRaw.mockImplementationOnce(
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
    await vi.waitFor(() => expect(signRaw).toHaveBeenCalledTimes(1));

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
    const { boundary, authorize, sign, signRaw } = createHarness({
      now: () => now,
    });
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
    expect(signRaw).not.toHaveBeenCalled();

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
    const { boundary, authorize, sign, signRaw } = createHarness();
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
    expect(signRaw).not.toHaveBeenCalled();
  });

  it("turns native request rejection into an encrypted error without signing", async () => {
    const { boundary, authorize, sign, signRaw } = createHarness();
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
    expect(signRaw).not.toHaveBeenCalled();
  });
});

const rawPayload = (
  domainTag: string,
  bytes: Uint8Array,
): ConnectEnvelopePayload => ({
  type: "sign_request_raw",
  domainTag,
  bytesHex: bytesToHex(bytes),
  bytesBase64: bytesToBase64(bytes),
  bytesLength: bytes.length,
});

/** The SDK's own verifier, as a dApp runs it against committed state. */
const sdkVerifiesRawReply = (input: {
  signature: Uint8Array;
  purpose: 1 | 2;
  domainTag: string;
  bytes: Uint8Array;
  signingKey?: RegisteredAccountSigningKey;
}) =>
  verifyOffchainSignatureV1({
    signingKey: signingKeyResponseBody(
      input.signingKey ?? REGISTERED_SIGNING_KEY,
    ),
    purpose: input.purpose,
    networkId: NETWORK_ID,
    accountId: ACCOUNT_A,
    domainTag: input.domainTag,
    bytes: input.bytes,
    signature: input.signature,
  });

const replySignature = (payload: ConnectEnvelopePayload) => {
  if (payload.type !== "sign_result_ok") {
    throw new Error(`Expected sign_result_ok, got ${payload.type}.`);
  }
  expect(payload.signature.algorithmCode).toBe(0);
  return hexToBytes(payload.signature.signatureHex);
};

describe("IrohaConnect raw requests and the account's off-chain signing key", () => {
  it("answers a registered account with an envelope signature the SDK verifies", async () => {
    const {
      boundary,
      assertContext,
      authorize,
      sign,
      resolveAccountSigningKey,
      signRaw,
    } = createHarness();
    const session = await activateSession(boundary);
    assertContext.mockClear();
    authorize.mockClear();
    sign.mockClear();
    const bytes = new TextEncoder().encode("sign in to example.test");

    const processed = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", bytes),
    );
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }
    expect(processed).toMatchObject({
      requestType: "sign_request_raw",
      domainTag: "example.test",
      byteLength: bytes.length,
      review: null,
    });
    // Committed state is read on the session's freshly verified context
    // before the user is asked; nothing is signed yet.
    expect(assertContext).toHaveBeenCalledTimes(1);
    expect(resolveAccountSigningKey).toHaveBeenCalledTimes(1);
    expect(resolveAccountSigningKey).toHaveBeenCalledWith(CONTEXT_A);
    expect(assertContext.mock.invocationCallOrder[0]).toBeLessThan(
      resolveAccountSigningKey.mock.invocationCallOrder[0]!,
    );
    expect(authorize).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();

    const approved = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });

    expect(approved.signed).toBe(true);
    expect(authorize).toHaveBeenCalledTimes(1);
    expect(authorize).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "sign_request_raw",
        domainTag: "example.test",
        byteLength: bytes.length,
        payloadPreviewHex: bytesToHex(bytes),
      }),
    );
    // Verified and re-read after approval, then signed once by the
    // off-chain key only.
    expect(assertContext).toHaveBeenCalledTimes(2);
    expect(resolveAccountSigningKey).toHaveBeenCalledTimes(2);
    expect(authorize.mock.invocationCallOrder[0]).toBeLessThan(
      assertContext.mock.invocationCallOrder[1]!,
    );
    expect(assertContext.mock.invocationCallOrder[1]).toBeLessThan(
      resolveAccountSigningKey.mock.invocationCallOrder[1]!,
    );
    expect(resolveAccountSigningKey.mock.invocationCallOrder[1]).toBeLessThan(
      signRaw.mock.invocationCallOrder[0]!,
    );
    expect(signRaw).toHaveBeenCalledTimes(1);
    expect(sign).not.toHaveBeenCalled();

    const signature = replySignature(
      decryptResponse(session, approved.frameBase64),
    );
    expect(
      sdkVerifiesRawReply({
        signature,
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        domainTag: "example.test",
        bytes,
      }),
    ).toBe(true);

    // Not a signature over the bare bytes by either key, and not a signature
    // the transaction key could have produced over the envelope.
    const signingPublicKey = hexToBytes(REGISTERED_SIGNING_KEY.publicKeyHex);
    expect(ed25519.verify(signature, bytes, signingPublicKey)).toBe(false);
    expect(ed25519.verify(signature, bytes, ACCOUNT_A_PUBLIC_KEY)).toBe(false);
    expect(bytesToHex(signature)).not.toBe(
      bytesToHex(ed25519.sign(bytes, ACCOUNT_A_PRIVATE_KEY)),
    );
    expect(
      sdkVerifiesRawReply({
        signature,
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        domainTag: "example.test",
        bytes,
        signingKey: {
          publicKeyHex: ACCOUNT_A_PUBLIC_KEY.toString("hex"),
          generation: REGISTERED_SIGNING_KEY.generation,
        },
      }),
    ).toBe(false);
    // Bound to its purpose and tag.
    expect(
      sdkVerifiesRawReply({
        signature,
        purpose: OffchainSignaturePurposeV1.TORII_CANONICAL_REQUEST,
        domainTag: "example.test",
        bytes,
      }),
    ).toBe(false);
    expect(
      sdkVerifiesRawReply({
        signature,
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        domainTag: "other.test",
        bytes,
      }),
    ).toBe(false);
  });

  it("refuses the reserved Torii canonical-request tag before any lookup or prompt", async () => {
    const {
      boundary,
      assertContext,
      authorize,
      sign,
      resolveAccountSigningKey,
      signRaw,
    } = createHarness();
    // Even a session that was granted the tag never gets it signed: the
    // wallet cannot check or show the Torii request it would authenticate.
    const session = await activateSession(boundary, {
      permissions: {
        methods: ["sign_raw", "sign_transaction"],
        events: [],
        resources: [TORII_CANONICAL_REQUEST_DOMAIN_TAG, "example.test"],
      },
    });
    assertContext.mockClear();
    authorize.mockClear();
    sign.mockClear();
    // Two different requests whose first 96 bytes, all a prompt shows, agree.
    const sharedPrefix = `GET\n/v1/accounts/${"a".repeat(96)}`;
    for (const suffix of ["/assets", "/transactions"]) {
      const refused = await sendPayload(
        boundary,
        session,
        rawPayload(
          TORII_CANONICAL_REQUEST_DOMAIN_TAG,
          new TextEncoder().encode(`${sharedPrefix}${suffix}`),
        ),
      );

      expect(refused.kind).toBe("response");
      if (refused.kind !== "response") return;
      expect(decryptResponse(session, refused.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "UNSUPPORTED_DOMAIN_TAG",
        message: expect.stringContaining("reserved Torii domain tag"),
      });
      expect(refused.error).toContain("reserved Torii domain tag");
    }
    expect(assertContext).not.toHaveBeenCalled();
    expect(resolveAccountSigningKey).not.toHaveBeenCalled();
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();

    // The slot stays free and ordinary tags still reach the user.
    const next = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(1)),
    );
    expect(next.kind).toBe("request");
  });

  it("never signs an invisible-character spelling of the reserved tag", async () => {
    const bomTag = `\uFEFF${TORII_CANONICAL_REQUEST_DOMAIN_TAG}`;
    const zeroWidthTag = "iroha:torii:\u200Bcanonical-request:v1";
    const cases: Array<{ resources: string[]; tag: string; code: string }> = [
      // Granted the plain spelling: the marked one is a different, ungranted
      // tag (the wire decoder no longer strips the mark).
      {
        resources: [TORII_CANONICAL_REQUEST_DOMAIN_TAG],
        tag: bomTag,
        code: "PERMISSION_DENIED",
      },
      // Granted a look-alike itself: it cannot be shown to the user exactly.
      {
        resources: [zeroWidthTag],
        tag: zeroWidthTag,
        code: "UNSUPPORTED_DOMAIN_TAG",
      },
    ];
    for (const { resources, tag, code } of cases) {
      const { boundary, authorize, resolveAccountSigningKey, signRaw } =
        createHarness();
      const session = await activateSession(boundary, {
        permissions: { methods: ["sign_raw"], events: [], resources },
      });
      authorize.mockClear();

      const refused = await sendPayload(
        boundary,
        session,
        rawPayload(tag, Uint8Array.of(1, 2, 3)),
      );

      expect(refused.kind).toBe("response");
      if (refused.kind !== "response") return;
      expect(decryptResponse(session, refused.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code,
      });
      expect(resolveAccountSigningKey).not.toHaveBeenCalled();
      expect(authorize).not.toHaveBeenCalled();
      expect(signRaw).not.toHaveBeenCalled();
    }

    // A session cannot even be granted the marked spelling.
    const { boundary } = createHarness();
    boundary.setContext(CONTEXT_A);
    const identity = exactSessionInput(generateConnectAppKeyPair(), 52);
    await expect(
      boundary.prepareSession({
        context: CONTEXT_A,
        ...identity.input,
        permissions: { methods: ["sign_raw"], events: [], resources: [bomTag] },
      }),
    ).rejects.toThrow("exact bounded permission manifest");
  });

  it("refuses an account without a registered signing key before asking the user", async () => {
    const { boundary, authorize, sign, resolveAccountSigningKey, signRaw } =
      createHarness({ resolveAccountSigningKey: async () => null });
    const session = await activateSession(boundary);
    authorize.mockClear();
    sign.mockClear();

    const refused = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(1, 2, 3)),
    );

    expect(refused.kind).toBe("response");
    if (refused.kind !== "response") return;
    expect(decryptResponse(session, refused.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "SIGNING_KEY_REQUIRED",
      message: expect.stringContaining("no registered off-chain signing key"),
    });
    expect(refused.error).toContain("no registered off-chain signing key");
    expect(resolveAccountSigningKey).toHaveBeenCalledTimes(1);
    expect(authorize).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();

    // The slot is free again; transactions still use the controller key.
    const next = await sendPayload(
      boundary,
      session,
      txPayload(Buffer.from("ok")),
    );
    expect(next.kind).toBe("request");
  });

  it("refuses a registered key that is not the wallet's signing key", async () => {
    const foreignKeys: RegisteredAccountSigningKey[] = [
      // Another wallet's derived signing key.
      registeredWalletSigningKey(Buffer.alloc(32, 0x42), 7),
      // The account's own transaction key is never a signing key.
      { publicKeyHex: ACCOUNT_A_PUBLIC_KEY.toString("hex"), generation: 1 },
    ];
    for (const foreignKey of foreignKeys) {
      const { boundary, authorize, sign, signRaw } = createHarness({
        resolveAccountSigningKey: async () => ({ ...foreignKey }),
      });
      const session = await activateSession(boundary);
      authorize.mockClear();
      sign.mockClear();

      const refused = await sendPayload(
        boundary,
        session,
        rawPayload("example.test", Uint8Array.of(4, 5)),
      );

      expect(refused.kind).toBe("response");
      if (refused.kind !== "response") return;
      expect(decryptResponse(session, refused.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "SIGNING_KEY_MISMATCH",
      });
      expect(authorize).not.toHaveBeenCalled();
      expect(sign).not.toHaveBeenCalled();
      expect(signRaw).not.toHaveBeenCalled();
    }
  });

  it("refuses when committed state cannot be read and keeps the cause inside the wallet", async () => {
    const failures: IrohaConnectBoundaryDependencies["resolveAccountSigningKey"][] =
      [
        async () => {
          throw new Error("Account signing key request failed with HTTP 503");
        },
        // A record the wallet cannot trust is not coerced.
        async () => ({
          publicKeyHex: REGISTERED_SIGNING_KEY.publicKeyHex.toUpperCase(),
          generation: 1,
        }),
        async () => ({ ...REGISTERED_SIGNING_KEY, generation: -1 }),
        // The first registered key is generation 1; 0 is never active.
        async () => ({ ...REGISTERED_SIGNING_KEY, generation: 0 }),
      ];
    for (const resolveAccountSigningKey of failures) {
      const { boundary, authorize, signRaw } = createHarness({
        resolveAccountSigningKey,
      });
      const session = await activateSession(boundary);
      authorize.mockClear();

      const refused = await sendPayload(
        boundary,
        session,
        rawPayload("example.test", Uint8Array.of(6)),
      );

      expect(refused.kind).toBe("response");
      if (refused.kind !== "response") return;
      const reply = decryptResponse(session, refused.frameBase64);
      expect(reply).toMatchObject({
        type: "sign_result_err",
        code: "SIGNING_KEY_UNAVAILABLE",
        message:
          "The wallet could not read this account's off-chain signing key.",
      });
      expect(refused.error).toContain("could not read");
      expect(authorize).not.toHaveBeenCalled();
      expect(signRaw).not.toHaveBeenCalled();
    }

    const { boundary } = createHarness({
      resolveAccountSigningKey: failures[0],
    });
    const session = await activateSession(boundary);
    const refused = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(6)),
    );
    if (refused.kind !== "response") throw new Error("Expected a refusal.");
    // The dApp gets the stable reason; only the wallet sees the cause.
    expect(refused.error).toContain("HTTP 503");
    expect(
      JSON.stringify(decryptResponse(session, refused.frameBase64)),
    ).not.toContain("503");
  });

  it("reads no committed state from an endpoint that fails verification", async () => {
    const {
      boundary,
      assertContext,
      authorize,
      resolveAccountSigningKey,
      signRaw,
    } = createHarness();
    const session = await activateSession(boundary);
    authorize.mockClear();
    const failures: Array<() => Promise<IrohaConnectWalletContext>> = [
      async () => {
        throw new Error("[endpoint_identity_changed] identity changed");
      },
      // A verified context for another account is not this session's.
      async () => ({ ...CONTEXT_B }),
    ];
    for (const failure of failures) {
      assertContext.mockImplementationOnce(failure);

      const refused = await sendPayload(
        boundary,
        session,
        rawPayload("example.test", Uint8Array.of(16)),
      );

      expect(refused.kind).toBe("response");
      if (refused.kind !== "response") return;
      expect(decryptResponse(session, refused.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "SIGNING_KEY_UNAVAILABLE",
      });
    }
    expect(resolveAccountSigningKey).not.toHaveBeenCalled();
    expect(authorize).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();
  });

  it("refuses to sign a record that differs from the one read before the prompt", async () => {
    // The same key at another generation is a transition the ledger forbids;
    // the wallet signs neither generation.
    let lookups = 0;
    const replayed = { ...REGISTERED_SIGNING_KEY, generation: 2 };
    const { boundary, authorize, sign, signRaw } = createHarness({
      resolveAccountSigningKey: async () => {
        lookups += 1;
        return lookups === 1 ? { ...REGISTERED_SIGNING_KEY } : { ...replayed };
      },
    });
    const session = await activateSession(boundary);
    authorize.mockClear();
    sign.mockClear();
    const processed = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(7, 8, 9)),
    );
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    const approved = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });

    expect(lookups).toBe(2);
    expect(approved.signed).toBe(false);
    expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "SIGNING_KEY_CHANGED",
    });
    expect(authorize).toHaveBeenCalledTimes(1);
    expect(sign).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();
  });

  it("refuses after approval when the verified context is no longer the approved one", async () => {
    const changed: Array<Partial<IrohaConnectWalletContext>> = [
      // A NetworkId observed after a network reset.
      {
        networkId:
          "hash:82531CE8EAE8BFF6BEECA4698BFD13A3BC8BEC5F0EE0D23D428C97FC17AB0F3B#3E94",
      },
      { accountId: ACCOUNT_B },
      { chainId: "00000000-0000-0000-0000-000000000000" },
    ];
    for (const change of changed) {
      const {
        boundary,
        assertContext,
        authorize,
        sign,
        resolveAccountSigningKey,
        signRaw,
      } = createHarness();
      const session = await activateSession(boundary);
      authorize.mockClear();
      sign.mockClear();
      const processed = await sendPayload(
        boundary,
        session,
        rawPayload("example.test", Uint8Array.of(17)),
      );
      if (processed.kind !== "request") {
        throw new Error("Expected an IrohaConnect signing request.");
      }
      resolveAccountSigningKey.mockClear();
      assertContext.mockImplementationOnce(async (context) => ({
        ...context,
        ...change,
      }));

      const approved = await boundary.approveRequest({
        sessionToken: session.sessionToken,
        requestToken: processed.requestToken,
      });

      expect(approved.signed).toBe(false);
      expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code: "SIGNING_FAILED",
      });
      // Nothing is read or signed for the changed context.
      expect(resolveAccountSigningKey).not.toHaveBeenCalled();
      expect(sign).not.toHaveBeenCalled();
      expect(signRaw).not.toHaveBeenCalled();
    }
  });

  it("requires a signer's re-verified context to equal the approved one exactly", () => {
    expect(
      requireSameIrohaConnectWalletContext(CONTEXT_A, { ...CONTEXT_A }),
    ).toEqual(CONTEXT_A);
    const changes: Array<[keyof IrohaConnectWalletContext, unknown]> = [
      [
        "networkId",
        "hash:82531CE8EAE8BFF6BEECA4698BFD13A3BC8BEC5F0EE0D23D428C97FC17AB0F3B#3E94",
      ],
      ["networkPrefix", 753],
      ["accountId", ACCOUNT_B],
      ["toriiUrl", "https://minamoto.sora.org"],
      ["chainId", "00000000-0000-0000-0000-000000000000"],
      ["networkId", undefined],
    ];
    for (const [field, value] of changes) {
      expect(() =>
        requireSameIrohaConnectWalletContext(CONTEXT_A, {
          ...CONTEXT_A,
          [field]: value,
        } as IrohaConnectWalletContext),
      ).toThrow(`no longer matches the approved session (${field})`);
    }
    // An approved context that is itself malformed never matches.
    expect(() =>
      requireSameIrohaConnectWalletContext(
        {
          ...CONTEXT_A,
          networkId: undefined,
        } as unknown as IrohaConnectWalletContext,
        {
          ...CONTEXT_A,
          networkId: undefined,
        } as unknown as IrohaConnectWalletContext,
      ),
    ).toThrow("no longer matches the approved session (networkId)");
  });

  it("refuses after approval when the key was revoked or replaced meanwhile", async () => {
    const cases: Array<{
      current: RegisteredAccountSigningKey | null;
      code: string;
    }> = [
      { current: null, code: "SIGNING_KEY_REQUIRED" },
      {
        current: registeredWalletSigningKey(Buffer.alloc(32, 0x42), 2),
        code: "SIGNING_KEY_MISMATCH",
      },
    ];
    for (const { current, code } of cases) {
      let lookups = 0;
      const { boundary, authorize, sign, signRaw } = createHarness({
        resolveAccountSigningKey: async () => {
          lookups += 1;
          return lookups === 1 ? { ...REGISTERED_SIGNING_KEY } : current;
        },
      });
      const session = await activateSession(boundary);
      authorize.mockClear();
      sign.mockClear();
      const processed = await sendPayload(
        boundary,
        session,
        rawPayload("example.test", Uint8Array.of(10)),
      );
      if (processed.kind !== "request") {
        throw new Error("Expected an IrohaConnect signing request.");
      }

      const approved = await boundary.approveRequest({
        sessionToken: session.sessionToken,
        requestToken: processed.requestToken,
      });

      expect(approved.signed).toBe(false);
      expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
        type: "sign_result_err",
        code,
      });
      expect(authorize).toHaveBeenCalledTimes(1);
      expect(sign).not.toHaveBeenCalled();
      expect(signRaw).not.toHaveBeenCalled();

      // The slot is free for the next request.
      lookups = 0;
      const next = await sendPayload(
        boundary,
        session,
        rawPayload("example.test", Uint8Array.of(11)),
      );
      expect(next.kind).toBe("request");
    }
  });

  it("lets the signer refuse a registered key the vault cannot derive", async () => {
    // The session believes another key is the wallet's; the signer, which
    // derives the key from the vault secret, has the last word.
    const foreignKey = registeredWalletSigningKey(Buffer.alloc(32, 0x42), 1);
    const { boundary, sign, walletSigningPublicKey, signRaw } = createHarness({
      resolveAccountSigningKey: async () => ({ ...foreignKey }),
    });
    walletSigningPublicKey.mockResolvedValueOnce(foreignKey.publicKeyHex);
    const session = await activateSession(boundary);
    sign.mockClear();
    const processed = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(12)),
    );
    if (processed.kind !== "request") {
      throw new Error("Expected an IrohaConnect signing request.");
    }

    const approved = await boundary.approveRequest({
      sessionToken: session.sessionToken,
      requestToken: processed.requestToken,
    });

    expect(signRaw).toHaveBeenCalledTimes(1);
    expect(approved.signed).toBe(false);
    expect(decryptResponse(session, approved.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "SIGNING_KEY_MISMATCH",
    });
    expect(sign).not.toHaveBeenCalled();
  });

  it("keeps the request slot occupied while the signing key is read", async () => {
    let releaseLookup!: (value: RegisteredAccountSigningKey | null) => void;
    const { boundary, authorize, resolveAccountSigningKey } = createHarness({
      resolveAccountSigningKey: () =>
        new Promise<RegisteredAccountSigningKey | null>((resolve) => {
          releaseLookup = resolve;
        }),
    });
    const session = await activateSession(boundary);
    authorize.mockClear();

    const first = sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(13)),
    );
    await vi.waitFor(() =>
      expect(resolveAccountSigningKey).toHaveBeenCalledTimes(1),
    );
    const overlapping = await sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(14)),
    );
    expect(overlapping.kind).toBe("response");
    if (overlapping.kind !== "response") return;
    expect(decryptResponse(session, overlapping.frameBase64)).toMatchObject({
      type: "sign_result_err",
      code: "REQUEST_IN_FLIGHT",
    });
    expect(resolveAccountSigningKey).toHaveBeenCalledTimes(1);

    releaseLookup({ ...REGISTERED_SIGNING_KEY });
    const processed = await first;
    expect(processed.kind).toBe("request");
    expect(authorize).not.toHaveBeenCalled();
  });

  it("answers nothing when the session closes while the signing key is read", async () => {
    let releaseLookup!: (value: RegisteredAccountSigningKey | null) => void;
    const { boundary, authorize, resolveAccountSigningKey, signRaw } =
      createHarness({
        resolveAccountSigningKey: () =>
          new Promise<RegisteredAccountSigningKey | null>((resolve) => {
            releaseLookup = resolve;
          }),
      });
    const session = await activateSession(boundary);
    authorize.mockClear();

    const pending = sendPayload(
      boundary,
      session,
      rawPayload("example.test", Uint8Array.of(15)),
    );
    await vi.waitFor(() =>
      expect(resolveAccountSigningKey).toHaveBeenCalledTimes(1),
    );
    boundary.closeSession(session.sessionToken);
    releaseLookup(null);

    await expect(pending).resolves.toEqual({ kind: "ignored" });
    expect(authorize).not.toHaveBeenCalled();
    expect(signRaw).not.toHaveBeenCalled();
  });

  it("derives the wallet signing key only for sessions that grant raw signing", async () => {
    const transactionsOnly = createHarness();
    await activateSession(transactionsOnly.boundary, {
      permissions: {
        methods: ["sign_transaction"],
        events: [],
        resources: null,
      },
    });
    expect(transactionsOnly.sign).toHaveBeenCalledTimes(1);
    expect(transactionsOnly.walletSigningPublicKey).not.toHaveBeenCalled();

    const rawSigning = createHarness();
    await activateSession(rawSigning.boundary);
    expect(rawSigning.walletSigningPublicKey).toHaveBeenCalledTimes(1);
    expect(rawSigning.walletSigningPublicKey).toHaveBeenCalledWith(CONTEXT_A);
    // After the user approved the session and the controller signed it.
    expect(rawSigning.sign.mock.invocationCallOrder[0]).toBeLessThan(
      rawSigning.walletSigningPublicKey.mock.invocationCallOrder[0]!,
    );
    expect(rawSigning.authorize.mock.invocationCallOrder[0]).toBeLessThan(
      rawSigning.sign.mock.invocationCallOrder[0]!,
    );
    // Pairing never reads committed state.
    expect(rawSigning.resolveAccountSigningKey).not.toHaveBeenCalled();
  });

  it("fails pairing when the wallet signing key is not a canonical public key", async () => {
    for (const malformed of [
      REGISTERED_SIGNING_KEY.publicKeyHex.toUpperCase(),
      REGISTERED_SIGNING_KEY.publicKeyHex.slice(2),
      "",
    ]) {
      const { boundary, walletSigningPublicKey } = createHarness();
      walletSigningPublicKey.mockResolvedValueOnce(malformed);
      boundary.setContext(CONTEXT_A);
      const identity = exactSessionInput(generateConnectAppKeyPair(), 51);
      const prepared = await boundary.prepareSession({
        context: CONTEXT_A,
        ...identity.input,
        permissions: PERMISSIONS,
      });

      await expect(boundary.approveSession(prepared)).rejects.toThrow(
        "32-byte lowercase-hex Ed25519 public key",
      );
      // No session exists, so a later frame has nothing to address.
      await expect(
        boundary.processFrame({
          sessionToken: prepared.approvalToken,
          frameBase64: "AA==",
        }),
      ).rejects.toThrow("session token is invalid or stale");
    }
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
      Array.from(sha256(payload)),
    );
  });
});
