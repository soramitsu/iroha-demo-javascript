import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import HeaderIrohaConnectButton from "@/components/HeaderIrohaConnectButton.vue";
import { AccountAddress } from "@iroha/iroha-js/address";
import { NetworkId } from "@iroha/iroha-js/browser";
import { createConnectSessionPreview } from "@iroha/iroha-js/connect-browser";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";
import { translate } from "@/i18n/messages";
import { useSessionStore } from "@/stores/session";
import { buildIrohaConnectTokenProtocol } from "@/utils/irohaConnect";
import {
  IrohaConnectBoundary,
  type IrohaConnectWalletContext,
} from "../electron/irohaConnectBoundary";
import {
  decodeConnectFrame,
  decryptConnectEnvelope,
  deriveConnectDirectionKeys,
  encodeCiphertextConnectFrame,
  encodeControlConnectFrame,
  encodeServerEventConnectFrame,
  encryptConnectEnvelope,
  hexToBytes,
  IROHA_CONNECT_MAX_FRAME_BYTES,
  type ConnectPermissions,
} from "@/utils/soraswapConnectWire";
import {
  TEST_TAIRA_NETWORK_ID as TAIRA_NETWORK_ID,
  accountIdentityEvidence,
} from "./helpers/networkIdentityFixture";
import { generateConnectAppKeyPair } from "./helpers/irohaConnectSession";
import { sha256 } from "@noble/hashes/sha256";
import type { ConnectTransactionReview } from "@/types/connectTransactionReview";

const INVALID_TRANSACTION_TEXT = "not a canonical transaction";

/**
 * UI-level stand-in for the SDK's typed settlement review; the fee terms come
 * from the review's common fee-payment section.
 */
const SETTLEMENT_TEST_FIELDS: [string, string][] = [
  [
    "Game session",
    "hash:CF969B09346F659A2E72ED4F37B734BB3A82AD6E0A36DDA0FCD58BABA78E0597#68BC",
  ],
  [
    "Execution profile",
    "hash:D0061F99990BEA3327C8AA7A107470377A7C1AA300639D0108FFA2DD1DA23B87#A48A",
  ],
  [
    "Outcome commitment",
    "game384:B5809037C4B62FE2B48B380983A355B9AEB56DF341B39E30E8A777FCC6F356AEEE42B5271B11EC4C3C4EE968654CD2EC",
  ],
  ["Winning slots", "0, 1"],
];
const SETTLEMENT_FEE_LIMIT = {
  kind: "nexus" as const,
  assetDefinitionId: "744SHRoY9Z4T8PBbqLay2nJwVv5K",
  maxAmount: "0.25",
};

/** Holds transaction reviews open while a test inspects the UI. */
let reviewGate: Promise<void> = Promise.resolve();

const fakeTransactionReview = (
  context: IrohaConnectWalletContext,
  payloadBytes: Uint8Array,
): { review: ConnectTransactionReview; payloadHash: Uint8Array } => {
  if (Buffer.from(payloadBytes).toString("utf8") === INVALID_TRANSACTION_TEXT) {
    throw new Error(
      "transaction payload authority does not match the requested signer",
    );
  }
  const payloadHash = sha256(payloadBytes);
  if (payloadBytes.length >= IROHA_CONNECT_MAX_FRAME_BYTES) {
    return {
      payloadHash,
      review: {
        schema: "iroha.connect-transaction-review.v1",
        networkId: context.networkId,
        authority: context.accountId,
        payloadHashHex: Buffer.from(payloadHash).toString("hex"),
        payloadByteLength: payloadBytes.length,
        creationTimeMs: "1",
        ttlMs: "120000",
        metadata: "{}",
        feePayment: {
          payer: "authority",
          sponsorProgram: null,
          gasLimit: null,
          chargeLimits: [{ ...SETTLEMENT_FEE_LIMIT }],
        },
        instructions: [
          {
            index: 1,
            kind: "game_settlement",
            title: "Settle game session",
            fields: SETTLEMENT_TEST_FIELDS.map(([label, value]) => ({
              label,
              value,
            })),
            json: null,
          },
        ],
        warnings: [],
      },
    };
  }
  return {
    payloadHash,
    review: {
      schema: "iroha.connect-transaction-review.v1",
      networkId: context.networkId,
      authority: context.accountId,
      payloadHashHex: Buffer.from(payloadHash).toString("hex"),
      payloadByteLength: payloadBytes.length,
      creationTimeMs: "1791861265764",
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

          kind: "transfer",
          title: "Transfer asset",
          fields: [
            { label: "Amount", value: "10" },
            { label: "Asset", value: "6TEAJqbb8oEPmLncoNiMRbLEK6tw" },
            { label: "From", value: context.accountId },
            { label: "To", value: "bond-escrow" },
          ],
          json: null,
        },
      ],
      warnings: [],
    },
  };
};

const CONTRACT_CALL_SIGN_SCHEMA =
  "uranai.irohaconnect.contract-call-signature.v1";
const RAW_DOMAIN = "example:signing:v1";
const EXAMPLE_ACCOUNT_PUBLIC_KEY_HEX =
  "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
const SECOND_ACCOUNT_PUBLIC_KEY_HEX =
  "3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c";
const accountIdOf = (publicKeyHex: string) =>
  AccountAddress.fromAccount({
    publicKey: Uint8Array.from(Buffer.from(publicKeyHex, "hex")),
    algorithm: "ed25519",
  }).toI105(TAIRA_CHAIN_PRESET.connection.networkPrefix);
const EXAMPLE_ACCOUNT_ID = accountIdOf(EXAMPLE_ACCOUNT_PUBLIC_KEY_HEX);
const SECOND_ACCOUNT_ID = accountIdOf(SECOND_ACCOUNT_PUBLIC_KEY_HEX);
const CONNECT_APP_KEY_PAIR = generateConnectAppKeyPair();
const CONNECT_NONCE = new Uint8Array(16).fill(0x42);
const CONNECT_NETWORK_ID = NetworkId.parse(TAIRA_NETWORK_ID);
const CONNECT_PREVIEW = createConnectSessionPreview({
  networkId: CONNECT_NETWORK_ID,
  node: TAIRA_CHAIN_PRESET.connection.toriiUrl,
  nonce: CONNECT_NONCE,
  appKeyPair: {
    publicKey: hexToBytes(CONNECT_APP_KEY_PAIR.publicKeyHex),
    privateKey: hexToBytes(CONNECT_APP_KEY_PAIR.privateKeyHex),
  },
});
const VALID_CONNECT_SID = CONNECT_PREVIEW.sidBase64Url;
const VALID_WALLET_TOKEN = Buffer.alloc(32, 0xa1).toString("base64url");
const VALID_RELAY_TOKEN = Buffer.alloc(32, 0xa2).toString("base64url");
const VALID_CONNECT_WALLET_URI = `${CONNECT_PREVIEW.walletUri}&token=${VALID_WALLET_TOKEN}&relay=${VALID_RELAY_TOKEN}`;
const FOREIGN_NETWORK_ID = NetworkId.fromBytes(
  Uint8Array.from({ length: 32 }, (_, index) => (index === 31 ? 0x13 : 0x11)),
);
const buildConnectWalletUri = (input: {
  networkId?: NetworkId;
  node?: string;
}) => {
  const preview = createConnectSessionPreview({
    networkId: input.networkId ?? CONNECT_NETWORK_ID,
    node: input.node ?? TAIRA_CHAIN_PRESET.connection.toriiUrl,
    nonce: CONNECT_NONCE,
    appKeyPair: {
      publicKey: hexToBytes(CONNECT_APP_KEY_PAIR.publicKeyHex),
      privateKey: hexToBytes(CONNECT_APP_KEY_PAIR.privateKeyHex),
    },
  });
  return `${preview.walletUri}&token=${VALID_WALLET_TOKEN}&relay=${VALID_RELAY_TOKEN}`;
};
const signIrohaConnectMessageMock = vi.fn();

const REGISTERED_SIGNING_KEY = {
  publicKeyHex: "cd".repeat(32),
  generation: 1,
};
/** Committed state of the paired account's off-chain signing key. */
const accountSigningKeyMock = vi.fn();

/** Routes controller and off-chain signing through the bridge double. */
const bridgeSignature = async (
  context: IrohaConnectWalletContext,
  message: Uint8Array,
) => {
  const result = (await signIrohaConnectMessageMock({
    ...context,
    signingMessageB64: Buffer.from(message).toString("base64"),
  })) as {
    signatureB64: string;
    algorithmCode?: number;
    algorithmLabel?: string;
  };
  return {
    algorithmCode: result.algorithmCode ?? 0,
    algorithmLabel: result.algorithmLabel || "Ed25519",
    signatureHex: Buffer.from(result.signatureB64, "base64").toString("hex"),
    signatureBase64: result.signatureB64,
  };
};
const inspectEndpointMock = vi.fn();
const takePendingDeepLinkMock = vi.fn(async (): Promise<string | null> => null);
let testIrohaConnectBoundary: IrohaConnectBoundary;
type QrDecodeHandler = (payload: string) => void;
let connectQrDecodeHandler: QrDecodeHandler | null = null;
const t = (key: string) => translate("en-US", key);

type FakeWebSocketListener = {
  callback: (event: Event | MessageEvent) => void;
  once: boolean;
};

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readonly sent: unknown[] = [];
  readonly listeners = new Map<string, FakeWebSocketListener[]>();
  binaryType: BinaryType = "blob";
  readyState = FakeWebSocket.CONNECTING;
  closeCode: number | null = null;
  closeReason = "";

  constructor(
    readonly url: string | URL,
    readonly protocols?: string | string[],
  ) {
    FakeWebSocket.instances.push(this);
  }

  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean,
  ) {
    const callback =
      typeof listener === "function"
        ? listener
        : (event: Event | MessageEvent) => listener.handleEvent(event);
    const once = typeof options === "object" && Boolean(options.once);
    const current = this.listeners.get(type) ?? [];
    current.push({ callback, once });
    this.listeners.set(type, current);
  }

  send(data: unknown) {
    this.sent.push(data);
  }

  close(code?: number, reason?: string) {
    this.readyState = FakeWebSocket.CLOSED;
    this.closeCode = code ?? null;
    this.closeReason = reason ?? "";
  }

  emit(type: string, event: Event | MessageEvent = new Event(type)) {
    if (type === "open") {
      this.readyState = FakeWebSocket.OPEN;
    }
    const current = this.listeners.get(type) ?? [];
    for (const entry of current) {
      entry.callback(event);
    }
    this.listeners.set(
      type,
      current.filter((entry) => !entry.once),
    );
  }
}

vi.mock("@/services/iroha", () => ({
  inspectEndpoint: (input: unknown) => inspectEndpointMock(input),
  setIrohaConnectContext: (input: IrohaConnectWalletContext) =>
    testIrohaConnectBoundary.setContext(input),
  resetIrohaConnectBoundary: () => testIrohaConnectBoundary.reset(),
  prepareIrohaConnectSession: (
    input: Parameters<IrohaConnectBoundary["prepareSession"]>[0],
  ) => testIrohaConnectBoundary.prepareSession(input),
  approveIrohaConnectSession: (
    input: Parameters<IrohaConnectBoundary["approveSession"]>[0],
  ) => testIrohaConnectBoundary.approveSession(input),
  processIrohaConnectFrame: (
    input: Parameters<IrohaConnectBoundary["processFrame"]>[0],
  ) => testIrohaConnectBoundary.processFrame(input),
  approveIrohaConnectRequest: (
    input: Parameters<IrohaConnectBoundary["approveRequest"]>[0],
  ) => testIrohaConnectBoundary.approveRequest(input),
  rejectIrohaConnectRequest: (
    input: Parameters<IrohaConnectBoundary["rejectRequest"]>[0],
  ) => testIrohaConnectBoundary.rejectRequest(input),
  closeIrohaConnectSession: (input: { sessionToken: string }) =>
    testIrohaConnectBoundary.closeSession(input.sessionToken),
  takePendingIrohaConnectDeepLink: () => takePendingDeepLinkMock(),
  IROHA_CONNECT_DEEP_LINK_EVENT: "iroha-connect-deep-link",
}));

vi.mock("@/composables/useQrScanner", async () => {
  const { ref } = await vi.importActual<typeof import("vue")>("vue");
  return {
    useQrScanner: (onDecode: QrDecodeHandler) => {
      connectQrDecodeHandler = onDecode;
      return {
        scanning: ref(false),
        screenScanning: ref(false),
        message: ref(""),
        videoRef: ref<HTMLVideoElement | null>(null),
        fileInputRef: ref<HTMLInputElement | null>(null),
        start: vi.fn(),
        stop: vi.fn(),
        openFilePicker: vi.fn(),
        decodeScreen: vi.fn(),
        decodeFile: vi.fn(),
      };
    },
  };
});

describe("HeaderIrohaConnectButton", () => {
  const mountedWrappers: Array<ReturnType<typeof mount>> = [];

  beforeEach(() => {
    connectQrDecodeHandler = null;
    reviewGate = Promise.resolve();
    takePendingDeepLinkMock.mockReset().mockResolvedValue(null);
    FakeWebSocket.instances = [];
    vi.stubGlobal("WebSocket", FakeWebSocket);
    signIrohaConnectMessageMock.mockReset().mockResolvedValue({
      publicKeyHex: "ab".repeat(32),
      signatureB64: Buffer.alloc(64, 0x5a).toString("base64"),
      signingAlgorithm: "ed25519",
      algorithmCode: 0,
      algorithmLabel: "Ed25519",
    });
    accountSigningKeyMock
      .mockReset()
      .mockResolvedValue({ ...REGISTERED_SIGNING_KEY });
    testIrohaConnectBoundary = new IrohaConnectBoundary({
      assertContext: async (context) => ({ ...context }),
      authorize: async () => true,
      // Asynchronous, as in preload, where the review runs in main's worker.
      reviewTransaction: async (context, payloadBytes) => {
        await reviewGate;
        return fakeTransactionReview(context, payloadBytes);
      },
      sign: bridgeSignature,
      accountPublicKey: async (context) =>
        context.accountId === SECOND_ACCOUNT_ID
          ? SECOND_ACCOUNT_PUBLIC_KEY_HEX
          : EXAMPLE_ACCOUNT_PUBLIC_KEY_HEX,
      // The paired account's off-chain signing key is registered; the bridge
      // double receives the exact outer bytes the off-chain signer signs.
      resolveAccountSigningKey: () => accountSigningKeyMock(),
      walletSigningPublicKey: async () => REGISTERED_SIGNING_KEY.publicKeyHex,
      signRaw: (context, request) => bridgeSignature(context, request.bytes),
    });
    inspectEndpointMock
      .mockReset()
      .mockImplementation(
        (input: {
          toriiUrl: string;
          chainId: string;
          networkPrefix: number;
        }) => ({
          schema: "iroha.wallet.endpoint-inspection.v1",
          toriiUrl: input.toriiUrl,
          expected: input,
          observed: {
            chainId: input.chainId,
            networkPrefix: input.networkPrefix,
            networkId: TAIRA_NETWORK_ID,
          },
          identityStatus: "matched",
          accessMode: "read-write",
          checkedAtMs: 1,
          evidence: accountIdentityEvidence(),
          features: {
            irohaConnectSessions: {
              supported: true,
              source: "openapi",
              requiredOperations: ["POST /v1/connect/session"],
              missingOperations: [],
            },
          },
          diagnostic: {
            code: "endpoint_identity_matched",
            message: "Endpoint identity matches the configured network.",
          },
        }),
      );
    setActivePinia(createPinia());
  });

  afterEach(() => {
    for (const wrapper of mountedWrappers.splice(0)) {
      wrapper.unmount();
    }
    vi.unstubAllGlobals();
  });

  const mountComponent = (
    connection: Partial<(typeof TAIRA_CHAIN_PRESET)["connection"]> = {},
  ) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        ...TAIRA_CHAIN_PRESET.connection,
        ...connection,
      },
      accounts: [
        {
          displayName: "Alice",
          domain: "wonderland",
          accountId: EXAMPLE_ACCOUNT_ID,
          publicKeyHex: "ab".repeat(32),
          hasStoredSecret: true,
          localOnly: false,
        },
      ],
      activeAccountId: EXAMPLE_ACCOUNT_ID,
    });
    const wrapper = mount(HeaderIrohaConnectButton, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    mountedWrappers.push(wrapper);
    return wrapper;
  };

  const scanConnectQr = async (payload: string) => {
    if (!connectQrDecodeHandler) {
      throw new Error("IrohaConnect QR decode handler was not registered.");
    }
    connectQrDecodeHandler(payload);
    await flushPromises();
  };

  const getOpenDialog = () =>
    document.body.querySelector<HTMLDialogElement>("dialog.ui-dialog[open]");

  const getDialogButtonByText = (label: string) => {
    const button = Array.from(
      getOpenDialog()?.querySelectorAll<HTMLButtonElement>("button") ?? [],
    ).find((node) => node.textContent?.trim() === label);
    if (!button) {
      throw new Error(`Dialog button not found: ${label}`);
    }
    return button;
  };

  const emitBinaryMessage = (socket: FakeWebSocket, bytes: Uint8Array) => {
    socket.emit(
      "message",
      new MessageEvent("message", {
        data: bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ),
      }),
    );
  };

  const encodeSignRequestFrame = (
    appKey: Uint8Array,
    input: {
      sequence?: number;
      signingMessageB64: string;
      type?: "sign_request_raw" | "sign_request_tx";
      domainTag?: string;
    },
  ) => {
    const sequence = input.sequence ?? 2;
    const request =
      input.type === "sign_request_tx"
        ? {
            type: "sign_request_tx" as const,
            txBytesHex: Buffer.from(input.signingMessageB64, "base64").toString(
              "hex",
            ),
            txBytesBase64: input.signingMessageB64,
            txBytesLength: Buffer.from(input.signingMessageB64, "base64")
              .length,
          }
        : {
            type: "sign_request_raw" as const,
            domainTag: input.domainTag ?? RAW_DOMAIN,
            bytesHex: Buffer.from(input.signingMessageB64, "base64").toString(
              "hex",
            ),
            bytesBase64: input.signingMessageB64,
            bytesLength: Buffer.from(input.signingMessageB64, "base64").length,
          };
    const aead = encryptConnectEnvelope(
      appKey,
      VALID_CONNECT_SID,
      "app_to_wallet",
      sequence,
      request,
    );
    return encodeCiphertextConnectFrame({
      sid: VALID_CONNECT_SID,
      direction: "app_to_wallet",
      seq: sequence,
      aead,
    });
  };

  const decodeLatestWalletEnvelope = (
    socket: FakeWebSocket,
    walletKey: Uint8Array,
  ) => {
    const responseFrame = decodeConnectFrame(socket.sent.at(-1) as Uint8Array);
    expect(responseFrame.kind).toBe("ciphertext");
    if (!responseFrame.ciphertext) {
      throw new Error("Expected response ciphertext frame.");
    }
    return decryptConnectEnvelope(
      walletKey,
      VALID_CONNECT_SID,
      responseFrame.direction,
      responseFrame.seq,
      hexToBytes(responseFrame.ciphertext.aeadHex),
    );
  };

  const approveConnection = async (
    permissions: ConnectPermissions | null = {
      methods: ["sign_raw"],
      events: [],
      resources: [RAW_DOMAIN],
    },
  ) => {
    const walletToken = VALID_WALLET_TOKEN;
    await scanConnectQr(VALID_CONNECT_WALLET_URI);

    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(getOpenDialog()).not.toBeNull();
    expect(document.activeElement).toBe(
      document.querySelector('[data-testid="header-connect-reject"]'),
    );
    getDialogButtonByText(t("Approve connection")).click();
    await flushPromises();
    expect(FakeWebSocket.instances).toHaveLength(1);

    const socket = FakeWebSocket.instances[0];
    expect(String(socket.url)).toBe(
      `wss://taira.sora.org/v1/connect/ws?sid=${VALID_CONNECT_SID}&role=wallet`,
    );
    expect(socket.protocols).toEqual([
      buildIrohaConnectTokenProtocol(walletToken),
    ]);
    socket.emit("open");
    await flushPromises();
    expect(socket.sent).toHaveLength(0);
    emitBinaryMessage(
      socket,
      encodeControlConnectFrame({
        sid: VALID_CONNECT_SID,
        direction: "app_to_wallet",
        seq: 1,
        control: {
          type: "open",
          appPublicKeyHex: CONNECT_APP_KEY_PAIR.publicKeyHex,
          constraints: {
            networkId: TAIRA_NETWORK_ID,
          },
          appMeta: null,
          permissions,
        },
      }),
    );
    await flushPromises();
    expect(socket.sent).toHaveLength(1);
    const approvalFrame = decodeConnectFrame(socket.sent[0] as Uint8Array);
    if (approvalFrame.control?.type !== "approve") {
      throw new Error("Expected IrohaConnect approval control frame.");
    }
    const keys = deriveConnectDirectionKeys(
      {
        sid: VALID_CONNECT_SID,
        privateKeyHex: CONNECT_APP_KEY_PAIR.privateKeyHex,
      },
      approvalFrame.control.walletCiphertextHex,
    );
    signIrohaConnectMessageMock.mockClear();
    return { socket, approvalFrame, keys };
  };

  it("opens a connection approval modal before sending the approval frame", async () => {
    const wrapper = mountComponent();

    const { approvalFrame } = await approveConnection();

    expect(approvalFrame.kind).toBe("control");
    expect(approvalFrame.direction).toBe("wallet_to_app");
    expect(approvalFrame.seq).toBe(1);
    expect(approvalFrame.control).toMatchObject({
      type: "approve",
      accountId: EXAMPLE_ACCOUNT_ID,
    });
    expect(wrapper.text()).toContain(t("IrohaConnect approved."));
  });

  it("closes when the first app frame is not Open sequence 1", async () => {
    const wrapper = mountComponent();
    await scanConnectQr(VALID_CONNECT_WALLET_URI);
    getDialogButtonByText(t("Approve connection")).click();
    await flushPromises();
    const socket = FakeWebSocket.instances[0];
    socket.emit("open");
    emitBinaryMessage(
      socket,
      encodeControlConnectFrame({
        sid: VALID_CONNECT_SID,
        direction: "app_to_wallet",
        seq: 1,
        control: { type: "ping", nonce: 9 },
      }),
    );
    await flushPromises();

    expect(socket.sent).toHaveLength(0);
    expect(socket.closeCode).toBe(1000);
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("first app frame must be Open");
  });

  it("closes on an out-of-order app frame after approval", async () => {
    const wrapper = mountComponent();
    const { socket } = await approveConnection();
    emitBinaryMessage(
      socket,
      encodeControlConnectFrame({
        sid: VALID_CONNECT_SID,
        direction: "app_to_wallet",
        seq: 3,
        control: { type: "ping", nonce: 10 },
      }),
    );
    await flushPromises();

    expect(socket.closeCode).toBe(1000);
    expect(wrapper.text()).toContain("app sent sequence 3; expected 2");
  });

  it("rejects a duplicate Open while the first approval signature is pending", async () => {
    let resolveSignature!: (value: {
      publicKeyHex: string;
      signatureB64: string;
      signingAlgorithm: string;
      algorithmCode: number;
      algorithmLabel: string;
    }) => void;
    signIrohaConnectMessageMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSignature = resolve;
      }),
    );
    mountComponent();
    await scanConnectQr(VALID_CONNECT_WALLET_URI);
    getDialogButtonByText(t("Approve connection")).click();
    await flushPromises();
    const socket = FakeWebSocket.instances[0];
    socket.emit("open");
    const firstAppKey = CONNECT_APP_KEY_PAIR;
    const secondAppKey = generateConnectAppKeyPair();
    for (const [index, appKey] of [firstAppKey, secondAppKey].entries()) {
      emitBinaryMessage(
        socket,
        encodeControlConnectFrame({
          sid: VALID_CONNECT_SID,
          direction: "app_to_wallet",
          seq: index + 1,
          control: {
            type: "open",
            appPublicKeyHex: appKey.publicKeyHex,
            constraints: {
              networkId: TAIRA_NETWORK_ID,
            },
            appMeta: null,
            permissions: {
              methods: ["sign_raw"],
              events: [],
              resources: [RAW_DOMAIN],
            },
          },
        }),
      );
      await flushPromises();
    }

    expect(signIrohaConnectMessageMock).toHaveBeenCalledTimes(1);
    expect(socket.closeCode).toBe(1000);
    expect(socket.sent).toHaveLength(0);
    resolveSignature({
      publicKeyHex: "ab".repeat(32),
      signatureB64: Buffer.alloc(64, 0x5a).toString("base64"),
      signingAlgorithm: "ed25519",
      algorithmCode: 0,
      algorithmLabel: "Ed25519",
    });
    await flushPromises();
    expect(socket.sent).toHaveLength(0);
  });

  it.each([
    {
      label: "NetworkId",
      uri: buildConnectWalletUri({ networkId: FOREIGN_NETWORK_ID }),
      connection: {},
      error: "different NetworkId",
    },
    {
      label: "endpoint",
      uri: buildConnectWalletUri({ node: "https://other.example" }),
      connection: {},
      error: "different endpoint",
    },
  ])(
    "rejects a pairing QR for a different $label before opening its relay",
    async ({ uri, connection, error }) => {
      const wrapper = mountComponent(connection);
      await scanConnectQr(uri);

      getDialogButtonByText(t("Approve connection")).click();
      await flushPromises();

      expect(FakeWebSocket.instances).toHaveLength(0);
      expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain(error);
    },
  );

  it("rejects a pairing when endpoint identity is not write-authorized", async () => {
    const wrapper = mountComponent();
    inspectEndpointMock.mockResolvedValueOnce({
      accessMode: "read-only",
      features: {
        irohaConnectSessions: {
          supported: true,
        },
      },
      diagnostic: {
        message: "Endpoint identity does not match the active wallet network.",
      },
    });
    await scanConnectQr(VALID_CONNECT_WALLET_URI);

    getDialogButtonByText(t("Approve connection")).click();
    await flushPromises();

    expect(inspectEndpointMock).toHaveBeenCalledTimes(1);
    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("does not match");
  });

  it("rejects a relay Open frame for another NetworkId before generating a wallet key or signing", async () => {
    const wrapper = mountComponent();
    const randomValuesSpy = vi.spyOn(globalThis.crypto, "getRandomValues");
    await scanConnectQr(VALID_CONNECT_WALLET_URI);

    getDialogButtonByText(t("Approve connection")).click();
    await flushPromises();
    const socket = FakeWebSocket.instances[0];
    socket.emit("open");
    await flushPromises();
    randomValuesSpy.mockClear();
    emitBinaryMessage(
      socket,
      encodeControlConnectFrame({
        sid: VALID_CONNECT_SID,
        direction: "app_to_wallet",
        seq: 1,
        control: {
          type: "open",
          appPublicKeyHex: CONNECT_APP_KEY_PAIR.publicKeyHex,
          constraints: {
            networkId: FOREIGN_NETWORK_ID.toString(),
          },
          appMeta: null,
          permissions: {
            methods: ["sign"],
            events: [],
            resources: null,
          },
        },
      }),
    );
    await flushPromises();

    expect(randomValuesSpy).not.toHaveBeenCalled();
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(socket.sent).toHaveLength(0);
    expect(wrapper.text()).toContain("does not match the scanned session");
    randomValuesSpy.mockRestore();
  });

  it("opens the pairing approval for an iroha://connect deep link waiting at mount", async () => {
    takePendingDeepLinkMock.mockResolvedValueOnce(VALID_CONNECT_WALLET_URI);
    const wrapper = mountComponent();
    await flushPromises();

    expect(takePendingDeepLinkMock).toHaveBeenCalled();
    const dialog = getOpenDialog();
    expect(dialog?.textContent).toContain(VALID_CONNECT_SID);
    // Deep links get the same explicit approval as scanned QRs.
    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(inspectEndpointMock).not.toHaveBeenCalled();
    getDialogButtonByText(t("Approve connection")).click();
    await flushPromises();
    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(wrapper.text()).not.toContain("not canonical");
  });

  it("takes a deep link announced after mount and validates it like a QR", async () => {
    const wrapper = mountComponent();
    await flushPromises();
    takePendingDeepLinkMock.mockResolvedValueOnce(
      VALID_CONNECT_WALLET_URI.replace("role=wallet", "role=app"),
    );
    window.dispatchEvent(new Event("iroha-connect-deep-link"));
    await flushPromises();

    expect(getOpenDialog()).toBeNull();
    expect(wrapper.text()).toContain("role=wallet");

    takePendingDeepLinkMock.mockResolvedValueOnce(VALID_CONNECT_WALLET_URI);
    window.dispatchEvent(new Event("iroha-connect-deep-link"));
    await flushPromises();
    expect(getOpenDialog()?.textContent).toContain(VALID_CONNECT_SID);
  });

  it("rejects connection approval on Escape and returns focus", async () => {
    const wrapper = mountComponent();
    const panel = wrapper.get("details.header-connect")
      .element as HTMLDetailsElement;
    panel.open = true;
    const scanButton = wrapper.get('[data-testid="header-connect-scan-screen"]')
      .element as HTMLButtonElement;
    scanButton.focus();
    expect(document.activeElement).toBe(scanButton);

    await scanConnectQr(VALID_CONNECT_WALLET_URI);

    const dialog = getOpenDialog();
    expect(dialog).not.toBeNull();
    expect(document.activeElement).toBe(
      document.querySelector('[data-testid="header-connect-reject"]'),
    );
    dialog?.dispatchEvent(new Event("cancel", { cancelable: true }));
    await flushPromises();

    expect(getOpenDialog()).toBeNull();
    expect(document.activeElement).toBe(scanButton);
    expect(wrapper.text()).toContain(t("IrohaConnect connection rejected."));
    expect(FakeWebSocket.instances).toHaveLength(0);
  });

  it("does not sign an IrohaConnect transaction request until the user approves it", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();
    const signingMessageB64 = Buffer.from("transfer 10 XOR").toString("base64");

    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64,
      }),
    );
    await flushPromises();

    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(getOpenDialog()?.textContent).toContain(
      t("Approve transaction signature?"),
    );
    expect(getOpenDialog()?.textContent).toContain("transfer 10 XOR");
    expect(getOpenDialog()?.textContent).toContain(RAW_DOMAIN);
    expect(document.activeElement).toBe(
      document.querySelector('[data-testid="header-connect-request-reject"]'),
    );

    getDialogButtonByText(t("Approve and sign")).click();
    await flushPromises();

    expect(signIrohaConnectMessageMock).toHaveBeenCalledWith({
      toriiUrl: "https://taira.sora.org",
      chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
      networkPrefix: 369,
      networkId: TAIRA_NETWORK_ID,
      accountId: EXAMPLE_ACCOUNT_ID,
      signingMessageB64,
    });
    expect(
      decodeLatestWalletEnvelope(socket, keys.walletKey).payload.type,
    ).toBe("sign_result_ok");
  });

  it("keeps the first modal active and answers an overlapping relay request in-band", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64: Buffer.from("first request").toString("base64"),
      }),
    );
    await flushPromises();
    const firstDialog = getOpenDialog();
    expect(firstDialog?.textContent).toContain("first request");

    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        sequence: 3,
        signingMessageB64: Buffer.from("overlapping request").toString(
          "base64",
        ),
      }),
    );
    await flushPromises();

    expect(socket.closeCode).toBeNull();
    expect(getOpenDialog()).toBe(firstDialog);
    expect(getOpenDialog()?.textContent).toContain("first request");
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(
      decodeLatestWalletEnvelope(socket, keys.walletKey).payload,
    ).toMatchObject({
      type: "sign_result_err",
      code: "REQUEST_IN_FLIGHT",
    });
  });

  it("signs the exact outer SignRequestRaw bytes without reinterpreting nested contract JSON", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();
    const innerMessageB64 = Buffer.from("do not sign me").toString("base64");
    const outerMessageB64 = Buffer.from(
      JSON.stringify({
        schema: CONTRACT_CALL_SIGN_SCHEMA,
        kind: "contract_call_signature_request",
        requestId: "legacy-nested-request",
        signingMessageB64: innerMessageB64,
      }),
    ).toString("base64");

    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64: outerMessageB64,
      }),
    );
    await flushPromises();
    getDialogButtonByText(t("Approve and sign")).click();
    await flushPromises();

    expect(signIrohaConnectMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        signingMessageB64: outerMessageB64,
      }),
    );
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalledWith(
      expect.objectContaining({
        signingMessageB64: innerMessageB64,
      }),
    );
  });

  it.each([
    {
      label: "null grants",
      permissions: null,
      requestType: "sign_request_raw" as const,
      domainTag: RAW_DOMAIN,
    },
    {
      label: "non-current method names",
      permissions: {
        methods: ["sign"],
        events: [],
        resources: [RAW_DOMAIN],
      },
      requestType: "sign_request_raw" as const,
      domainTag: RAW_DOMAIN,
    },
    {
      label: "a different raw domain",
      permissions: {
        methods: ["sign_raw"],
        events: [],
        resources: ["other:domain:v1"],
      },
      requestType: "sign_request_raw" as const,
      domainTag: RAW_DOMAIN,
    },
    {
      label: "transaction requests without a sign_transaction grant",
      permissions: {
        methods: ["sign_raw"],
        events: [],
        resources: [RAW_DOMAIN],
      },
      requestType: "sign_request_tx" as const,
      domainTag: undefined,
    },
  ])(
    "rejects $label before vault signing",
    async ({ permissions, requestType, domainTag }) => {
      mountComponent();
      const { socket, keys } = await approveConnection(permissions);
      emitBinaryMessage(
        socket,
        encodeSignRequestFrame(keys.appKey, {
          type: requestType,
          domainTag,
          signingMessageB64: Buffer.from("permission probe").toString("base64"),
        }),
      );
      await flushPromises();

      expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
      expect(getOpenDialog()).toBeNull();
      expect(
        decodeLatestWalletEnvelope(socket, keys.walletKey).payload,
      ).toMatchObject({
        type: "sign_result_err",
        code: "PERMISSION_DENIED",
      });
    },
  );

  it.each([
    {
      label: "an unscoped sign_transaction grant",
      permissions: {
        methods: ["sign_transaction"],
        events: [],
        resources: null,
      },
    },
    {
      label: "a session that also grants scoped raw signing",
      permissions: {
        methods: ["sign_raw", "sign_transaction"],
        events: [],
        resources: [RAW_DOMAIN],
      },
    },
  ])(
    "signs only the reviewed payload hash for $label",
    async ({ permissions }) => {
      mountComponent();
      const { socket, keys } = await approveConnection(permissions);
      const payload = Buffer.from("unsigned transaction payload");
      emitBinaryMessage(
        socket,
        encodeSignRequestFrame(keys.appKey, {
          type: "sign_request_tx",
          signingMessageB64: payload.toString("base64"),
        }),
      );
      await flushPromises();
      const expectedHash = Buffer.from(sha256(Uint8Array.from(payload)));
      const dialogText = getOpenDialog()?.textContent ?? "";
      expect(dialogText).toContain("1. Transfer asset");
      expect(dialogText).toContain("Amount: 10");
      expect(dialogText).toContain("To: bond-escrow");
      expect(dialogText).toContain(expectedHash.toString("hex"));
      expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();

      getDialogButtonByText(t("Approve and sign")).click();
      await flushPromises();

      expect(signIrohaConnectMessageMock).toHaveBeenCalledTimes(1);
      expect(signIrohaConnectMessageMock).toHaveBeenCalledWith(
        expect.objectContaining({
          signingMessageB64: expectedHash.toString("base64"),
        }),
      );
      expect(
        decodeLatestWalletEnvelope(socket, keys.walletKey).payload.type,
      ).toBe("sign_result_ok");
    },
  );

  it("shows an execution-size game settlement in the normal modal and signs only after approval", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection({
      methods: ["sign_transaction"],
      events: [],
      resources: null,
    });
    const payload = new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES).fill(0x47);
    const frame = encodeSignRequestFrame(keys.appKey, {
      type: "sign_request_tx",
      signingMessageB64: Buffer.from(payload).toString("base64"),
    });
    expect(frame.length).toBeGreaterThan(IROHA_CONNECT_MAX_FRAME_BYTES);
    emitBinaryMessage(socket, frame);
    await flushPromises();

    const text = getOpenDialog()?.textContent ?? "";
    expect(text).toContain(t("Approve transaction signature?"));
    expect(text).toContain("Settle game session");
    for (const [label, value] of SETTLEMENT_TEST_FIELDS) {
      expect(text).toContain(label);
      expect(text).toContain(value);
    }
    expect(text).toContain(
      `${SETTLEMENT_FEE_LIMIT.maxAmount} ${SETTLEMENT_FEE_LIMIT.assetDefinitionId} (${SETTLEMENT_FEE_LIMIT.kind})`,
    );
    expect(text).toContain(Buffer.from(sha256(payload)).toString("hex"));
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();

    getDialogButtonByText(t("Approve and sign")).click();
    await flushPromises();

    expect(signIrohaConnectMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: EXAMPLE_ACCOUNT_ID,
        networkId: TAIRA_NETWORK_ID,
        signingMessageB64: Buffer.from(sha256(payload)).toString("base64"),
      }),
    );
    expect(
      decodeLatestWalletEnvelope(socket, keys.walletKey).payload.type,
    ).toBe("sign_result_ok");
  });

  it("shows a reviewing state while a settlement is reviewed and keeps answering the relay", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection({
      methods: ["sign_transaction"],
      events: [],
      resources: null,
    });
    let releaseReview!: () => void;
    reviewGate = new Promise<void>((resolve) => {
      releaseReview = resolve;
    });
    const payload = new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES).fill(0x47);
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        type: "sign_request_tx",
        signingMessageB64: Buffer.from(payload).toString("base64"),
      }),
    );
    const reviewing = document.body.querySelector<HTMLDialogElement>(
      '[data-testid="header-connect-request-reviewing"]',
    );
    // Shown once the review has run for 200 ms; a loaded host can take longer
    // to reach the review at all.
    await vi.waitFor(() => expect(reviewing?.open).toBe(true), {
      timeout: 60_000,
    });
    expect(reviewing?.getAttribute("aria-busy")).toBe("true");
    expect(reviewing?.textContent).toContain(t("Reviewing request..."));
    expect(reviewing?.querySelectorAll("button")).toHaveLength(0);
    expect(getOpenDialog()?.textContent).not.toContain("Settle game session");

    // The window is not blocked: a ping that arrives during the review is
    // answered at once, in sequence.
    const sentBefore = socket.sent.length;
    emitBinaryMessage(
      socket,
      encodeControlConnectFrame({
        sid: VALID_CONNECT_SID,
        direction: "app_to_wallet",
        seq: 3,
        control: { type: "ping", nonce: 7 },
      }),
    );
    await flushPromises();
    expect(socket.sent).toHaveLength(sentBefore + 1);
    expect(
      decodeConnectFrame(socket.sent.at(-1) as Uint8Array).control,
    ).toEqual({ type: "pong", nonce: 7 });

    releaseReview();
    await flushPromises();
    expect(reviewing?.open).toBe(false);
    expect(getOpenDialog()?.textContent).toContain("Settle game session");
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    getDialogButtonByText(t("Reject")).click();
    await flushPromises();
    expect(
      decodeLatestWalletEnvelope(socket, keys.walletKey).payload,
    ).toMatchObject({ type: "sign_result_err", code: "USER_REJECTED" });
  });

  it("does not show the reviewing state for a request reviewed promptly", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection({
      methods: ["sign_transaction"],
      events: [],
      resources: null,
    });
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        type: "sign_request_tx",
        signingMessageB64: Buffer.from("prompt").toString("base64"),
      }),
    );
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(
      document.body.querySelector<HTMLDialogElement>(
        '[data-testid="header-connect-request-reviewing"]',
      )?.open,
    ).toBe(false);
    expect(getOpenDialog()?.textContent).toContain(
      t("Approve transaction signature?"),
    );
  });

  it("closes the relay instead of buffering a second execution-size request while one awaits approval", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection({
      methods: ["sign_transaction"],
      events: [],
      resources: null,
    });
    const payload = new Uint8Array(IROHA_CONNECT_MAX_FRAME_BYTES).fill(0x47);
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        type: "sign_request_tx",
        signingMessageB64: Buffer.from(payload).toString("base64"),
      }),
    );
    await flushPromises();
    expect(getOpenDialog()?.textContent).toContain("Settle game session");
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        sequence: 3,
        type: "sign_request_tx",
        signingMessageB64: Buffer.from(payload).toString("base64"),
      }),
    );
    await flushPromises();
    expect(socket.readyState).toBe(FakeWebSocket.CLOSED);
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
  });

  it("refuses an undecodable transaction without opening an approval", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection({
      methods: ["sign_transaction"],
      events: [],
      resources: null,
    });
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        type: "sign_request_tx",
        signingMessageB64: Buffer.from(INVALID_TRANSACTION_TEXT).toString(
          "base64",
        ),
      }),
    );
    await flushPromises();

    expect(getOpenDialog()).toBeNull();
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(
      decodeLatestWalletEnvelope(socket, keys.walletKey).payload,
    ).toMatchObject({
      type: "sign_result_err",
      code: "INVALID_TRANSACTION",
    });
  });

  it("tracks relay server events separately from the peer app sequence", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();
    emitBinaryMessage(
      socket,
      encodeServerEventConnectFrame({
        sid: VALID_CONNECT_SID,
        direction: "app_to_wallet",
        seq: 1,
        height: 9,
        entryHash: "block-hash",
        proofsJson: "{}",
      }),
    );
    await flushPromises();
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        sequence: 2,
        signingMessageB64: Buffer.from("after server event").toString("base64"),
      }),
    );
    await flushPromises();

    expect(socket.closeCode).toBeNull();
    expect(getOpenDialog()?.textContent).toContain("after server event");
  });

  it("does not send a stale signature after the relay socket closes during vault signing", async () => {
    let resolveSignature!: (value: {
      publicKeyHex: string;
      signatureB64: string;
      signingAlgorithm: string;
      algorithmCode: number;
      algorithmLabel: string;
    }) => void;
    mountComponent();
    const { socket, keys } = await approveConnection();
    signIrohaConnectMessageMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSignature = resolve;
      }),
    );
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64: Buffer.from("stale signature").toString("base64"),
      }),
    );
    await flushPromises();
    getDialogButtonByText(t("Approve and sign")).click();
    await flushPromises();
    expect(signIrohaConnectMessageMock).toHaveBeenCalledTimes(1);

    socket.emit("close");
    resolveSignature({
      publicKeyHex: "ab".repeat(32),
      signatureB64: Buffer.alloc(64, 0x5a).toString("base64"),
      signingAlgorithm: "ed25519",
      algorithmCode: 0,
      algorithmLabel: "Ed25519",
    });
    await flushPromises();

    expect(socket.sent).toHaveLength(1);
    expect(getOpenDialog()).toBeNull();
  });

  it("fails closed when the bridge returns a non-Ed25519 signature", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();
    const signingMessageB64 =
      Buffer.from("transfer with secp").toString("base64");
    signIrohaConnectMessageMock.mockResolvedValueOnce({
      publicKeyHex: "02" + "ab".repeat(32),
      signatureB64: Buffer.alloc(64, 0x6b).toString("base64"),
      signingAlgorithm: "secp256k1",
      algorithmCode: 1,
      algorithmLabel: "Secp256k1",
    });

    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64,
      }),
    );
    await flushPromises();
    getDialogButtonByText(t("Approve and sign")).click();
    await flushPromises();

    const envelope = decodeLatestWalletEnvelope(socket, keys.walletKey);
    expect(envelope.payload.type).toBe("sign_result_err");
  });

  it("rejects an IrohaConnect transaction request without signing", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();

    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64: Buffer.from("stake 5 XOR").toString("base64"),
      }),
    );
    await flushPromises();

    getDialogButtonByText(t("Reject")).click();
    await flushPromises();

    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    const envelope = decodeLatestWalletEnvelope(socket, keys.walletKey);
    expect(envelope.payload).toMatchObject({
      type: "sign_result_err",
      code: "USER_REJECTED",
      message: "Rejected by user.",
    });
  });

  it("closes a pending signing request when the wallet context changes", async () => {
    mountComponent();
    const { socket, keys } = await approveConnection();
    const signingMessageB64 = Buffer.from("transfer after switch").toString(
      "base64",
    );
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64,
      }),
    );
    await flushPromises();
    const approveButton = getDialogButtonByText(t("Approve and sign"));

    const session = useSessionStore();
    session.$patch({
      accounts: [
        ...session.accounts,
        {
          displayName: "Bob",
          domain: "wonderland",
          accountId: SECOND_ACCOUNT_ID,
          publicKeyHex: "cd".repeat(32),
          hasStoredSecret: true,
          localOnly: false,
        },
      ],
      activeAccountId: SECOND_ACCOUNT_ID,
    });
    await flushPromises();
    approveButton.click();
    await flushPromises();

    expect(socket.closeCode).toBe(1000);
    expect(getOpenDialog()).toBeNull();
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
  });

  it("refuses a raw request in-band without an approval when the account has no signing key", async () => {
    const wrapper = mountComponent();
    const { socket, keys } = await approveConnection();
    accountSigningKeyMock.mockResolvedValueOnce(null);

    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64: Buffer.from("raw without a key").toString("base64"),
      }),
    );
    await flushPromises();

    expect(accountSigningKeyMock).toHaveBeenCalledTimes(1);
    expect(getOpenDialog()).toBeNull();
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    expect(
      decodeLatestWalletEnvelope(socket, keys.walletKey).payload,
    ).toMatchObject({
      type: "sign_result_err",
      code: "SIGNING_KEY_REQUIRED",
    });
    expect(wrapper.text()).toContain("no registered off-chain signing key");
    // The session stays usable for the next request.
    expect(socket.closeCode).toBeNull();
  });

  it("reports nothing when the relay socket closes while the signing key is read", async () => {
    let resolveSigningKey!: (value: unknown) => void;
    const wrapper = mountComponent();
    const { socket, keys } = await approveConnection();
    accountSigningKeyMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSigningKey = resolve;
      }),
    );
    emitBinaryMessage(
      socket,
      encodeSignRequestFrame(keys.appKey, {
        signingMessageB64: Buffer.from("stale lookup").toString("base64"),
      }),
    );
    await flushPromises();
    expect(accountSigningKeyMock).toHaveBeenCalledTimes(1);
    expect(getOpenDialog()).toBeNull();

    socket.emit("close");
    await flushPromises();
    const statusAfterClose = wrapper.text();
    resolveSigningKey({ ...REGISTERED_SIGNING_KEY });
    await flushPromises();

    expect(socket.sent).toHaveLength(1);
    expect(getOpenDialog()).toBeNull();
    expect(signIrohaConnectMessageMock).not.toHaveBeenCalled();
    // The late lookup result changes nothing the user sees.
    expect(wrapper.text()).toBe(statusAfterClose);
    expect(wrapper.text()).not.toContain("closed or stale");
  });
});
