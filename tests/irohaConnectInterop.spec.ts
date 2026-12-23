import { describe, expect, it, vi } from "vitest";
import { ed25519 } from "@noble/curves/ed25519";
import { AccountAddress, NetworkId } from "@iroha/iroha-js";
import {
  OffchainSignaturePurposeV1,
  createConnectAppSession,
  createConnectSessionPreview,
  verifyOffchainSignatureV1,
} from "@iroha/iroha-js/connect-browser";
import {
  assertConnectSigningPermission,
  base64ToBytes,
  buildApprovePreimage,
  bytesToBase64,
  bytesToHex,
  copyConnectPermissions,
  decodeConnectEnvelope,
  decodeConnectFrame,
  decryptConnectEnvelope,
  deriveConnectDirectionKeys,
  encodeApproveConnectFrame,
  encodeCiphertextConnectFrame,
  encodeConnectEnvelope,
  encryptConnectEnvelope,
  establishConnectWalletSession,
} from "@/utils/soraswapConnectWire";
import {
  IrohaConnectBoundary,
  type IrohaConnectWalletContext,
} from "../electron/irohaConnectBoundary";
import {
  decodeAccountSigningKeyResponse,
  signConnectRawRequestV1,
  type RegisteredAccountSigningKey,
} from "../electron/offchainSigningKey";
import {
  registeredWalletSigningKey,
  signingKeyResponseBody,
  walletRawSigningDependencies,
} from "./helpers/irohaConnectRawSigning";
import { generateConnectAppKeyPair } from "./helpers/irohaConnectSession";

const NETWORK_PREFIX = 369;
// The account's controller (transaction) key.
const ACCOUNT_PRIVATE_KEY = new Uint8Array(32).fill(0x77);
const ACCOUNT_PUBLIC_KEY = ed25519.getPublicKey(ACCOUNT_PRIVATE_KEY);
const ACCOUNT_ID = AccountAddress.fromAccount({
  publicKey: ACCOUNT_PUBLIC_KEY,
  algorithm: "ed25519",
}).toI105(NETWORK_PREFIX);

type SocketHandler = (event: Event | MessageEvent) => void;

class RecordingWebSocket {
  static instances: RecordingWebSocket[] = [];
  static readonly OPEN = 1;
  static readonly CLOSED = 3;

  readonly sent: Uint8Array[] = [];
  readonly listeners = new Map<string, SocketHandler[]>();
  readyState = 0;
  binaryType: BinaryType = "blob";

  constructor(
    readonly url: string | URL,
    readonly protocols?: string | string[],
  ) {
    RecordingWebSocket.instances.push(this);
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    const handler =
      typeof listener === "function"
        ? listener
        : (event: Event | MessageEvent) => listener.handleEvent(event);
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), handler]);
  }

  send(data: ArrayBuffer | ArrayBufferView) {
    this.sent.push(
      data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    );
  }

  open() {
    this.readyState = RecordingWebSocket.OPEN;
    this.emit("open", new Event("open"));
  }

  receive(data: Uint8Array) {
    this.emit("message", new MessageEvent("message", { data }));
  }

  close() {
    this.readyState = RecordingWebSocket.CLOSED;
    this.emit("close", new Event("close"));
  }

  private emit(type: string, event: Event | MessageEvent) {
    for (const handler of this.listeners.get(type) ?? []) {
      handler(event);
    }
  }
}

describe("IrohaConnect linked SDK interoperability", () => {
  it("encapsulates a fresh ML-KEM-768 secret per session that only the app key opens", () => {
    const sid = Buffer.alloc(32, 0x21).toString("base64url");
    const app = generateConnectAppKeyPair();
    const establish = () =>
      establishConnectWalletSession({
        sid,
        appPublicKeyHex: app.publicKeyHex,
      });
    const wallet = establish();
    expect(wallet.walletCiphertextHex).toMatch(/^[0-9a-f]{2176}$/u);
    expect(wallet.appKey).toHaveLength(32);
    expect(wallet.appKey).not.toEqual(wallet.walletKey);
    expect(
      deriveConnectDirectionKeys(
        { sid, privateKeyHex: app.privateKeyHex },
        wallet.walletCiphertextHex,
      ),
    ).toEqual({ appKey: wallet.appKey, walletKey: wallet.walletKey });

    const again = establish();
    expect(again.walletCiphertextHex).not.toBe(wallet.walletCiphertextHex);
    expect(again.appKey).not.toEqual(wallet.appKey);
    // ML-KEM rejects implicitly: a foreign key derives unrelated keys.
    expect(
      deriveConnectDirectionKeys(
        { sid, privateKeyHex: generateConnectAppKeyPair().privateKeyHex },
        wallet.walletCiphertextHex,
      ).appKey,
    ).not.toEqual(wallet.appKey);
  });

  it.each([
    ["an X25519-size key", "11".repeat(32), "1184"],
    ["an all-zero key", "00".repeat(1184), "must not be all zero"],
    ["unreduced coefficients", "ff".repeat(1184), "not a valid ML-KEM-768"],
  ])("refuses to encapsulate to %s", (_name, appPublicKeyHex, message) => {
    expect(() =>
      establishConnectWalletSession({
        sid: Buffer.alloc(32, 0x21).toString("base64url"),
        appPublicKeyHex,
      }),
    ).toThrow(message);
  });

  it("enforces exact first-release Open signing grants", () => {
    const permissions = {
      methods: ["sign_raw", "sign_transaction"],
      events: [],
      resources: ["domain:allowed"],
    };
    const copied = copyConnectPermissions(permissions);
    permissions.methods.length = 0;
    permissions.resources.length = 0;
    expect(copied).toEqual({
      methods: ["sign_raw", "sign_transaction"],
      events: [],
      resources: ["domain:allowed"],
    });

    expect(() =>
      assertConnectSigningPermission(copied, {
        type: "sign_request_raw",
        domainTag: "domain:allowed",
      }),
    ).not.toThrow();
    expect(() =>
      assertConnectSigningPermission(copied, {
        type: "sign_request_raw",
        domainTag: "domain:other",
      }),
    ).toThrow("do not grant raw-signing domain");
    expect(() =>
      assertConnectSigningPermission(null, {
        type: "sign_request_raw",
        domainTag: "domain:allowed",
      }),
    ).toThrow("do not grant sign_raw");
    expect(() =>
      assertConnectSigningPermission(
        {
          methods: ["sign_transaction"],
          events: [],
          resources: null,
        },
        { type: "sign_request_tx" },
      ),
    ).not.toThrow();
    // A session granting both methods signs transactions while raw signing
    // stays limited to the exact requested domains.
    expect(() =>
      assertConnectSigningPermission(copied, {
        type: "sign_request_tx",
      }),
    ).not.toThrow();
    expect(() =>
      assertConnectSigningPermission(
        { methods: ["sign_raw"], events: [], resources: ["domain:allowed"] },
        { type: "sign_request_tx" },
      ),
    ).toThrow("do not grant sign_transaction");
    expect(() =>
      assertConnectSigningPermission(
        {
          methods: ["sign_raw", "sign_transaction"],
          events: [],
          resources: null,
        },
        { type: "sign_request_raw", domainTag: "domain:allowed" },
      ),
    ).toThrow("do not grant raw-signing domain");
  });

  it("rejects foreign Norito version, schema, and layout header bytes", () => {
    const valid = encodeConnectEnvelope(1, {
      type: "display_request",
      title: "Review",
      body: "Exact header",
    });
    expect(decodeConnectEnvelope(valid)).toMatchObject({
      seq: 1,
      payload: { type: "display_request" },
    });

    const mutations = [
      { index: 4, value: 1, message: "unsupported Norito version" },
      { index: 5, value: 1, message: "unsupported Norito version" },
      { index: 6, value: valid[6] ^ 0xff, message: "schema mismatch" },
      {
        index: 22,
        value: 1,
        message: "unsupported Norito layout flags",
      },
      {
        index: 39,
        value: 1,
        message: "unsupported Norito layout flags",
      },
    ];
    for (const mutation of mutations) {
      const foreign = Uint8Array.from(valid);
      foreign[mutation.index] = mutation.value;
      expect(() => decodeConnectEnvelope(foreign)).toThrow(mutation.message);
    }
  });

  it("decodes Connect strings as exact UTF-8: a byte-order mark is kept and malformed bytes are rejected", () => {
    const reservedTag = "iroha:torii:canonical-request:v1";
    const message = Uint8Array.of(1, 2, 3);
    const rawRequest = (domainTag: string) =>
      encodeConnectEnvelope(2, {
        type: "sign_request_raw",
        domainTag,
        bytesHex: bytesToHex(message),
        bytesBase64: bytesToBase64(message),
        bytesLength: message.length,
      });
    const decodedTag = (bytes: Uint8Array) => {
      const { payload } = decodeConnectEnvelope(bytes);
      if (payload.type !== "sign_request_raw") {
        throw new Error("Expected a raw signing request.");
      }
      return payload.domainTag;
    };

    // A marked tag stays a different string: it is never permission-checked
    // or signed as its unmarked spelling.
    const markedTag = `\uFEFF${reservedTag}`;
    const marked = decodedTag(rawRequest(markedTag));
    expect(marked).toBe(markedTag);
    expect(marked).not.toBe(reservedTag);
    expect(marked.codePointAt(0)).toBe(0xfeff);
    expect(new TextEncoder().encode(marked)).toEqual(
      new TextEncoder().encode(markedTag),
    );
    expect(() =>
      assertConnectSigningPermission(
        { methods: ["sign_raw"], events: [], resources: [reservedTag] },
        { type: "sign_request_raw", domainTag: marked },
      ),
    ).toThrow("do not grant raw-signing domain");

    // Malformed UTF-8 in a tag is a decoding error, not a replacement
    // character. The envelope checksum is recomputed so only the string
    // decoding can reject the frame.
    const crc64Xz = (bytes: Uint8Array) => {
      let crc = 0xffff_ffff_ffff_ffffn;
      for (const byte of bytes) {
        crc ^= BigInt(byte);
        for (let bit = 0; bit < 8; bit += 1) {
          crc = crc & 1n ? (crc >> 1n) ^ 0xc96c_5795_d787_0f42n : crc >> 1n;
        }
      }
      return crc ^ 0xffff_ffff_ffff_ffffn;
    };
    const PAYLOAD_OFFSET = 40;
    const CHECKSUM_OFFSET = 31;
    const placeholder = "AAAAAAAA";
    const valid = rawRequest(placeholder);
    expect(
      new DataView(valid.buffer, valid.byteOffset).getBigUint64(
        CHECKSUM_OFFSET,
        true,
      ),
    ).toBe(crc64Xz(valid.subarray(PAYLOAD_OFFSET)));
    const tagOffset = Buffer.from(valid).indexOf(placeholder, PAYLOAD_OFFSET);
    expect(tagOffset).toBeGreaterThan(PAYLOAD_OFFSET);
    const withTagBytes = (tagBytes: number[]) => {
      const mutated = Uint8Array.from(valid);
      mutated.set(
        Uint8Array.from({ length: placeholder.length }, (_, index) =>
          index < tagBytes.length ? tagBytes[index] : 0x41,
        ),
        tagOffset,
      );
      new DataView(mutated.buffer).setBigUint64(
        CHECKSUM_OFFSET,
        crc64Xz(mutated.subarray(PAYLOAD_OFFSET)),
        true,
      );
      return mutated;
    };
    // The same mutation with valid bytes still decodes.
    expect(decodedTag(withTagBytes([0x42, 0x43]))).toBe("BCAAAAAA");
    for (const invalid of [
      [0xff],
      [0xc3, 0x28],
      [0xc0, 0x80],
      [0xed, 0xa0, 0x80],
      [0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0xe2, 0x82],
    ]) {
      expect(() => decodeConnectEnvelope(withTagBytes(invalid))).toThrow(
        "is not valid UTF-8",
      );
    }
  });

  /** Pair the SDK app session with a wallet built from the wire helpers. */
  const pairSdkAppSession = async (
    signingKeyAccess: Pick<
      Parameters<typeof createConnectAppSession>[0],
      "resolveAccountSigningKey" | "fetchImpl"
    >,
  ) => {
    RecordingWebSocket.instances = [];
    const networkId = NetworkId.fromBytes(
      Uint8Array.from({ length: 32 }, (_, index) =>
        index === 31 ? 0x13 : 0x11,
      ),
    );
    const relayToken = "relay-token-v1";
    const preview = createConnectSessionPreview({
      networkId,
      node: "https://taira.sora.org",
      nonce: new Uint8Array(16).fill(0x42),
    });
    const session = createConnectAppSession({
      baseUrl: "https://taira.sora.org",
      preview,
      session: {
        sid: preview.sidBase64Url,
        token_app: "app-token-v1",
        token_relay: relayToken,
      },
      permissions: {
        methods: ["sign_raw"],
        resources: ["interop:raw:v1"],
      },
      webSocketImpl: RecordingWebSocket as unknown as typeof WebSocket,
      ...signingKeyAccess,
    });
    const socket = RecordingWebSocket.instances[0];
    socket.open();

    const openFrame = decodeConnectFrame(socket.sent[0]);
    expect(openFrame).toMatchObject({
      sid: preview.sidBase64Url,
      direction: "app_to_wallet",
      seq: 1,
      kind: "control",
      control: {
        type: "open",
        appPublicKeyHex: bytesToHex(preview.appKeyPair.publicKey),
      },
    });

    const { walletCiphertextHex, ...keys } = establishConnectWalletSession({
      sid: preview.sidBase64Url,
      appPublicKeyHex: bytesToHex(preview.appKeyPair.publicKey),
    });
    const approvalPreimage = buildApprovePreimage({
      sid: preview.sidBase64Url,
      networkId: preview.networkId.toString(),
      appPublicKeyHex: bytesToHex(preview.appKeyPair.publicKey),
      walletCiphertextHex,
      accountId: ACCOUNT_ID,
      accountPublicKeyHex: bytesToHex(ACCOUNT_PUBLIC_KEY),
      relayToken,
      permissions: null,
      proof: null,
    });
    // The Connect approval stays with the account's controller key.
    const approvalSignature = ed25519.sign(
      approvalPreimage,
      ACCOUNT_PRIVATE_KEY,
    );
    const approvalPromise = session.waitForApproval();
    socket.receive(
      encodeApproveConnectFrame(preview.sidBase64Url, 1, {
        walletCiphertextHex,
        accountId: ACCOUNT_ID,
        accountPublicKeyHex: bytesToHex(ACCOUNT_PUBLIC_KEY),
        permissions: null,
        proof: null,
        signature: {
          algorithmCode: 0,
          algorithmLabel: "Ed25519",
          signatureHex: bytesToHex(approvalSignature),
          signatureBase64: bytesToBase64(approvalSignature),
        },
      }),
    );
    await expect(approvalPromise).resolves.toMatchObject({
      accountId: ACCOUNT_ID,
    });

    const replyWith = (signature: Uint8Array) => {
      const sequence = 2;
      socket.receive(
        encodeCiphertextConnectFrame({
          sid: preview.sidBase64Url,
          direction: "wallet_to_app",
          seq: sequence,
          aead: encryptConnectEnvelope(
            keys.walletKey,
            preview.sidBase64Url,
            "wallet_to_app",
            sequence,
            {
              type: "sign_result_ok",
              signature: {
                algorithmCode: 0,
                algorithmLabel: "Ed25519",
                signatureHex: bytesToHex(signature),
                signatureBase64: bytesToBase64(signature),
              },
            },
          ),
        }),
      );
    };
    /** Wait for the SDK's raw request frame and decrypt it as the wallet. */
    const takeRawRequest = async () => {
      await vi.waitFor(() => expect(socket.sent).toHaveLength(2));
      const requestFrame = decodeConnectFrame(socket.sent[1]);
      expect(requestFrame).toMatchObject({
        direction: "app_to_wallet",
        seq: 2,
        kind: "ciphertext",
      });
      if (!requestFrame.ciphertext) {
        throw new Error("Expected an encrypted SDK signing request.");
      }
      const request = decryptConnectEnvelope(
        keys.appKey,
        preview.sidBase64Url,
        requestFrame.direction,
        requestFrame.seq,
        base64ToBytes(
          Buffer.from(requestFrame.ciphertext.aeadHex, "hex").toString(
            "base64",
          ),
        ),
      );
      if (request.payload.type !== "sign_request_raw") {
        throw new Error("Expected a raw SDK signing request.");
      }
      return request.payload;
    };
    return { session, socket, preview, replyWith, takeRawRequest };
  };

  /** Serves Torii `GET /v1/accounts/{account_id}/signing-key`. */
  const signingKeyRoute = (body: unknown | null) => {
    const requests: string[] = [];
    const fetchImpl = (async (input: RequestInfo | URL) => {
      requests.push(String(input));
      return body === null
        ? { status: 404, ok: false, json: async () => ({}) }
        : { status: 200, ok: true, json: async () => body };
    }) as unknown as typeof fetch;
    return { requests, fetchImpl };
  };
  const SIGNING_KEY_URL = `https://taira.sora.org/v1/accounts/${encodeURIComponent(ACCOUNT_ID)}/signing-key`;

  it("establishes a current v1 SDK app session and completes a raw signature with the registered off-chain signing key", async () => {
    const registered = registeredWalletSigningKey(ACCOUNT_PRIVATE_KEY, 3);
    const body = signingKeyResponseBody(registered);
    // The wallet decodes the same committed-state body the SDK reads.
    expect(decodeAccountSigningKeyResponse(body)).toEqual(registered);
    const route = signingKeyRoute(body);
    const { session, preview, replyWith, takeRawRequest } =
      await pairSdkAppSession({ fetchImpl: route.fetchImpl });

    const message = new TextEncoder().encode("current SDK interop request");
    const signaturePromise = session.signRaw("interop:raw:v1", message);
    const request = await takeRawRequest();
    expect(route.requests).toEqual([SIGNING_KEY_URL]);
    expect(request).toMatchObject({
      type: "sign_request_raw",
      domainTag: "interop:raw:v1",
      bytesBase64: bytesToBase64(message),
    });

    // The wallet's production signer: the derived off-chain signing key over
    // the off-chain envelope, verified by the SDK's own verifier.
    const walletSignature = signConnectRawRequestV1({
      accountPrivateKey: ACCOUNT_PRIVATE_KEY,
      signingAlgorithm: "ed25519",
      networkId: preview.networkId.toString(),
      networkPrefix: NETWORK_PREFIX,
      accountId: ACCOUNT_ID,
      signingKey: registered,
      domainTag: request.domainTag,
      bytes: base64ToBytes(request.bytesBase64),
    });
    expect(
      verifyOffchainSignatureV1({
        signingKey: body,
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        networkId: preview.networkId,
        accountId: ACCOUNT_ID,
        domainTag: "interop:raw:v1",
        bytes: message,
        signature: walletSignature,
      }),
    ).toBe(true);
    replyWith(walletSignature);

    await expect(signaturePromise).resolves.toEqual(
      Uint8Array.from(walletSignature),
    );
    await expect(session.accountSigningKey()).resolves.toMatchObject({
      generation: 3,
    });
  }, 30_000);

  it("has the SDK refuse a transaction-key signature over the bare bytes", async () => {
    const registered = registeredWalletSigningKey(ACCOUNT_PRIVATE_KEY);
    const { session, replyWith, takeRawRequest } = await pairSdkAppSession({
      resolveAccountSigningKey: async () => signingKeyResponseBody(registered),
    });

    const message = new TextEncoder().encode("retired raw signing");
    const signaturePromise = session.signRaw("interop:raw:v1", message);
    await takeRawRequest();
    // What the wallet used to send: the controller key over the exact bytes.
    replyWith(ed25519.sign(message, ACCOUNT_PRIVATE_KEY));

    await expect(signaturePromise).rejects.toMatchObject({
      code: "INVALID_SIGNATURE",
    });
  }, 30_000);

  it("has the SDK refuse an account without a signing key before sending a request frame", async () => {
    const route = signingKeyRoute(null);
    const { session, socket } = await pairSdkAppSession({
      fetchImpl: route.fetchImpl,
    });

    await expect(
      session.signRaw("interop:raw:v1", Uint8Array.of(1, 2, 3)),
    ).rejects.toMatchObject({ code: "SIGNING_KEY_REQUIRED" });

    expect(route.requests).toEqual([SIGNING_KEY_URL]);
    // Only the Open frame was ever sent: the wallet is never asked.
    expect(socket.sent).toHaveLength(1);
    await expect(session.accountSigningKey()).rejects.toMatchObject({
      code: "SIGNING_KEY_REQUIRED",
    });
  }, 30_000);

  /**
   * The SDK app session against the wallet's own boundary: the wallet pairs
   * with the controller key, then answers raw requests only from the
   * registered off-chain signing key it reads from committed state.
   */
  const pairSdkAppWithWalletBoundary = async (
    walletCommittedState: () => RegisteredAccountSigningKey | null,
  ) => {
    RecordingWebSocket.instances = [];
    const registered = registeredWalletSigningKey(ACCOUNT_PRIVATE_KEY);
    const networkId = NetworkId.fromBytes(
      Uint8Array.from({ length: 32 }, (_, index) =>
        index === 31 ? 0x13 : 0x11,
      ),
    );
    const relayToken = "relay-token-v1";
    const nonce = new Uint8Array(16).fill(0x42);
    const preview = createConnectSessionPreview({
      networkId,
      node: "https://taira.sora.org",
      nonce,
    });
    const session = createConnectAppSession({
      baseUrl: "https://taira.sora.org",
      preview,
      session: {
        sid: preview.sidBase64Url,
        token_app: "app-token-v1",
        token_relay: relayToken,
      },
      permissions: {
        methods: ["sign_raw"],
        resources: ["interop:raw:v1"],
      },
      webSocketImpl: RecordingWebSocket as unknown as typeof WebSocket,
      // The dApp's view of committed state: the key is registered.
      resolveAccountSigningKey: async () => signingKeyResponseBody(registered),
    });
    const socket = RecordingWebSocket.instances[0];
    socket.open();
    const openFrame = decodeConnectFrame(socket.sent[0]);
    if (openFrame.control?.type !== "open") {
      throw new Error("Expected the SDK Open frame.");
    }

    const context: IrohaConnectWalletContext = {
      toriiUrl: "https://taira.sora.org",
      chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
      networkPrefix: NETWORK_PREFIX,
      networkId: networkId.toString(),
      accountId: ACCOUNT_ID,
    };
    const authorize = vi.fn(async () => true);
    const controllerSign = vi.fn(
      async (_context: IrohaConnectWalletContext, message: Uint8Array) => {
        const signature = ed25519.sign(message, ACCOUNT_PRIVATE_KEY);
        return {
          algorithmCode: 0,
          algorithmLabel: "Ed25519",
          signatureHex: bytesToHex(signature),
          signatureBase64: bytesToBase64(signature),
        };
      },
    );
    const boundary = new IrohaConnectBoundary({
      assertContext: async (input) => ({ ...input }),
      authorize,
      reviewTransaction: () => {
        throw new Error("This session signs no transactions.");
      },
      sign: controllerSign,
      accountPublicKey: async () => bytesToHex(ACCOUNT_PUBLIC_KEY),
      ...walletRawSigningDependencies({
        accountPrivateKey: ACCOUNT_PRIVATE_KEY,
        resolveAccountSigningKey: async () => walletCommittedState(),
      }),
    });
    boundary.setContext(context);
    const prepared = await boundary.prepareSession({
      context,
      sid: preview.sidBase64Url,
      appPublicKeyHex: openFrame.control.appPublicKeyHex,
      nonceBase64Url: Buffer.from(nonce).toString("base64url"),
      relayToken,
      requestedNetworkId: openFrame.control.constraints.networkId,
      permissions: openFrame.control.permissions,
    });
    const approved = await boundary.approveSession(prepared);
    const approval = session.waitForApproval();
    socket.receive(base64ToBytes(approved.frameBase64));
    await expect(approval).resolves.toMatchObject({ accountId: ACCOUNT_ID });
    // Pairing is the controller key's only signature.
    expect(controllerSign).toHaveBeenCalledTimes(1);
    authorize.mockClear();

    /** Hand the SDK's next frame to the wallet boundary. */
    const deliverRawRequest = async () => {
      await vi.waitFor(() => expect(socket.sent).toHaveLength(2));
      return boundary.processFrame({
        sessionToken: approved.sessionToken,
        frameBase64: bytesToBase64(socket.sent[1]),
      });
    };
    return {
      session,
      socket,
      boundary,
      sessionToken: approved.sessionToken,
      registered,
      authorize,
      controllerSign,
      deliverRawRequest,
    };
  };

  it("completes an SDK raw signature through the wallet boundary", async () => {
    const wallet = await pairSdkAppWithWalletBoundary(() =>
      registeredWalletSigningKey(ACCOUNT_PRIVATE_KEY),
    );
    const message = new TextEncoder().encode("boundary interop request");

    const signaturePromise = wallet.session.signRaw("interop:raw:v1", message);
    const processed = await wallet.deliverRawRequest();
    if (processed.kind !== "request") {
      throw new Error("Expected a wallet signing request.");
    }
    expect(wallet.authorize).not.toHaveBeenCalled();
    const result = await wallet.boundary.approveRequest({
      sessionToken: wallet.sessionToken,
      requestToken: processed.requestToken,
    });
    expect(result.signed).toBe(true);
    wallet.socket.receive(base64ToBytes(result.frameBase64));

    // The SDK resolves only after its own verifier accepted the signature.
    const signature = await signaturePromise;
    expect(signature).toHaveLength(64);
    expect(wallet.authorize).toHaveBeenCalledTimes(1);
    expect(wallet.controllerSign).toHaveBeenCalledTimes(1);
    expect(
      ed25519.verify(
        signature,
        message,
        ed25519.getPublicKey(ACCOUNT_PRIVATE_KEY),
      ),
    ).toBe(false);
  }, 30_000);

  it("has the wallet boundary refuse an unregistered account in-band without prompting", async () => {
    // The wallet's own read of committed state finds no signing key.
    const wallet = await pairSdkAppWithWalletBoundary(() => null);

    const signaturePromise = wallet.session.signRaw(
      "interop:raw:v1",
      Uint8Array.of(1, 2, 3),
    );
    const rejection = expect(signaturePromise).rejects.toMatchObject({
      code: "SIGNING_KEY_REQUIRED",
    });
    const processed = await wallet.deliverRawRequest();
    if (processed.kind !== "response") {
      throw new Error("Expected an in-band wallet refusal.");
    }
    wallet.socket.receive(base64ToBytes(processed.frameBase64));

    await rejection;
    expect(wallet.authorize).not.toHaveBeenCalled();
    expect(wallet.controllerSign).toHaveBeenCalledTimes(1);
  }, 30_000);
});
