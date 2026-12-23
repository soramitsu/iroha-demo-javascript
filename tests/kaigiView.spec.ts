import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import KaigiView from "@/views/KaigiView.vue";
import { useEndpointStore } from "@/stores/endpoint";
import { KAIGI_STORAGE_KEY, KAIGI_STORAGE_SCHEMA } from "@/stores/kaigi";
import { useSessionStore } from "@/stores/session";
import { buildEndpointIdentityScope } from "@/utils/endpointScope";
import {
  buildKaigiSignalEnvelope,
  stringifyKaigiSignalEnvelope,
} from "@/utils/kaigi";
import {
  buildKaigiInvite,
  buildKaigiInviteDeepLink,
  buildKaigiInviteHashRoute,
} from "@/utils/kaigiInvite";
import { TAIRA_CHAIN_ID } from "@/constants/chains";
import { TAIRA_NETWORK_ID } from "./helpers/inspectedTaira";

const KAIGI_INVITE_SECRET = "MDEyMzQ1Njc4OWFiY2RlZmdoaWprbG1u";
const HOST_PUBLIC_KEY = Buffer.alloc(32, 1).toString("base64url");
const HOST_PRIVATE_KEY = Buffer.alloc(32, 2).toString("base64url");
const createKaigiMeetingMock = vi.fn();
const getKaigiCallMock = vi.fn();
const joinKaigiMeetingMock = vi.fn();
const pollKaigiMeetingSignalsMock = vi.fn();
const generateKaigiSignalKeyPairMock = vi.fn();
const endKaigiMeetingMock = vi.fn();
const isSecureVaultAvailableMock = vi.fn();
const storeKaigiHostSessionSecretMock = vi.fn();
const getKaigiHostSessionSecretMock = vi.fn();
const deleteKaigiHostSessionSecretMock = vi.fn();
const kaigiVaultSecrets = new Map<
  string,
  {
    inviteSecretBase64Url: string;
    hostKaigiKeys: {
      publicKeyBase64Url: string;
      privateKeyBase64Url: string;
    };
  }
>();
const finalizedTransaction = (hashCharacter: string) => {
  const hash = hashCharacter.repeat(64);
  return {
    hash,
    finality: {
      status: "finalized" as const,
      transactionHash: hash,
      blockHeight: 17,
      blockHash: "f".repeat(64),
      finalizedBlockHeight: 19,
    },
  };
};
const getUserMediaMock = vi.fn();
const enumerateDevicesMock = vi.fn();
const writeTextMock = vi.fn();
const readTextMock = vi.fn();
const originalReadyStateDescriptor = Object.getOwnPropertyDescriptor(
  HTMLMediaElement.prototype,
  "readyState",
);
const originalVideoWidthDescriptor = Object.getOwnPropertyDescriptor(
  HTMLVideoElement.prototype,
  "videoWidth",
);
const originalVideoHeightDescriptor = Object.getOwnPropertyDescriptor(
  HTMLVideoElement.prototype,
  "videoHeight",
);

vi.mock("@/services/iroha", async () => ({
  ...(await import("./helpers/accountAddressBridge")).accountAddressBridge,
  createKaigiMeeting: (input: unknown) => createKaigiMeetingMock(input),
  getKaigiCall: (input: unknown) => getKaigiCallMock(input),
  joinKaigiMeeting: (input: unknown) => joinKaigiMeetingMock(input),
  pollKaigiMeetingSignals: (input: unknown) =>
    pollKaigiMeetingSignalsMock(input),
  generateKaigiSignalKeyPair: () => generateKaigiSignalKeyPairMock(),
  endKaigiMeeting: (input: unknown) => endKaigiMeetingMock(input),
  isSecureVaultAvailable: () => isSecureVaultAvailableMock(),
  storeKaigiHostSessionSecret: (input: unknown) =>
    storeKaigiHostSessionSecretMock(input),
  getKaigiHostSessionSecret: (input: unknown) =>
    getKaigiHostSessionSecretMock(input),
  deleteKaigiHostSessionSecret: (input: unknown) =>
    deleteKaigiHostSessionSecretMock(input),
}));

class FakeMediaTrack {
  kind: "audio" | "video";
  enabled = true;
  stopped = false;
  id: string;

  constructor(kind: "audio" | "video", id: string) {
    this.kind = kind;
    this.id = id;
  }

  stop() {
    this.stopped = true;
  }
}

class FakeMediaStream {
  private tracks: FakeMediaTrack[];

  constructor(tracks: FakeMediaTrack[] = []) {
    this.tracks = [...tracks];
  }

  getTracks() {
    return [...this.tracks];
  }

  getAudioTracks() {
    return this.tracks.filter((track) => track.kind === "audio");
  }

  getVideoTracks() {
    return this.tracks.filter((track) => track.kind === "video");
  }

  addTrack(track: FakeMediaTrack) {
    this.tracks.push(track);
  }
}

type FakeSender = {
  track: FakeMediaTrack | null;
  replaceTrack: ReturnType<typeof vi.fn>;
};

class FakeTransceiver {
  mid: string | null = null;
  currentDirection: RTCRtpTransceiverDirection | null = null;
  direction: RTCRtpTransceiverDirection;
  sender: FakeSender;
  receiver: { track: { kind: "audio" | "video" } };

  constructor(
    kind: "audio" | "video",
    track: FakeMediaTrack | null,
    direction: RTCRtpTransceiverDirection = "sendrecv",
  ) {
    this.direction = direction;
    const sender: FakeSender = {
      track,
      replaceTrack: vi.fn(async (next: FakeMediaTrack | null) => {
        sender.track = next;
      }),
    };
    this.sender = sender;
    this.receiver = { track: { kind } };
  }
}

class FakePeerConnection {
  static instances: FakePeerConnection[] = [];
  static emitStreamlessTrackEvents = false;

  localDescription: RTCSessionDescriptionInit | null = null;
  remoteDescription: RTCSessionDescriptionInit | null = null;
  connectionState: RTCPeerConnectionState = "new";
  iceConnectionState: RTCIceConnectionState = "new";
  iceGatheringState: RTCIceGatheringState = "new";
  signalingState: RTCSignalingState = "stable";
  onicecandidate: ((event: RTCPeerConnectionIceEvent) => void) | null = null;
  oniceconnectionstatechange: (() => void) | null = null;
  onicegatheringstatechange: (() => void) | null = null;
  onsignalingstatechange: (() => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  ontrack: ((event: RTCTrackEvent) => void) | null = null;
  readonly transceivers: FakeTransceiver[] = [];
  private listeners = new Map<string, Set<() => void>>();

  constructor() {
    FakePeerConnection.instances.push(this);
  }

  addTrack(track: FakeMediaTrack, stream: FakeMediaStream) {
    void stream;
    const transceiver = new FakeTransceiver(track.kind, track);
    this.transceivers.push(transceiver);
    return transceiver.sender;
  }

  addTransceiver(kind: "audio" | "video", init?: RTCRtpTransceiverInit) {
    const transceiver = new FakeTransceiver(kind, null, init?.direction);
    this.transceivers.push(transceiver);
    return transceiver;
  }

  getTransceivers() {
    return [...this.transceivers];
  }

  getSenders() {
    return this.transceivers.map((transceiver) => transceiver.sender);
  }

  videoTransceiver() {
    return this.transceivers.find(
      (transceiver) => transceiver.receiver.track.kind === "video",
    );
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return { type: "offer", sdp: "offer-sdp" };
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return { type: "answer", sdp: "answer-sdp" };
  }

  async setLocalDescription(
    description: RTCSessionDescriptionInit | null,
  ): Promise<void> {
    this.localDescription = description;
    this.iceGatheringState = "complete";
    this.signalingState =
      description?.type === "offer" ? "have-local-offer" : "stable";
    this.dispatch("icegatheringstatechange");
    this.onsignalingstatechange?.();
  }

  async setRemoteDescription(
    description: RTCSessionDescriptionInit,
  ): Promise<void> {
    this.remoteDescription = description;
    this.signalingState =
      description.type === "offer" ? "have-remote-offer" : "stable";
    this.onsignalingstatechange?.();

    if (description.type === "answer") {
      this.connectionState = "connected";
      this.iceConnectionState = "connected";
      const remoteAudioTrack = new FakeMediaTrack("audio", "remote-audio");
      const remoteVideoTrack = new FakeMediaTrack("video", "remote-video");
      if (FakePeerConnection.emitStreamlessTrackEvents) {
        this.ontrack?.({
          streams: [],
          track: remoteAudioTrack,
        } as unknown as RTCTrackEvent);
        this.ontrack?.({
          streams: [],
          track: remoteVideoTrack,
        } as unknown as RTCTrackEvent);
      } else {
        const stream = new FakeMediaStream([
          remoteAudioTrack,
          remoteVideoTrack,
        ]);
        this.ontrack?.({
          streams: [stream],
          track: remoteVideoTrack,
        } as unknown as RTCTrackEvent);
      }
      this.onconnectionstatechange?.();
      this.oniceconnectionstatechange?.();
    }
  }

  addEventListener(type: string, handler: () => void) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)?.add(handler);
  }

  removeEventListener(type: string, handler: () => void) {
    this.listeners.get(type)?.delete(handler);
  }

  close() {
    this.connectionState = "closed";
    this.iceConnectionState = "closed";
  }

  private dispatch(type: string) {
    this.listeners.get(type)?.forEach((handler) => handler());
    if (type === "icegatheringstatechange") {
      this.onicegatheringstatechange?.();
    }
  }
}

const getButtonByText = (wrapper: ReturnType<typeof mount>, text: string) => {
  const matches = wrapper
    .findAll("button")
    .filter((node) => node.text().includes(text));
  const button = matches[matches.length - 1];
  if (!button) {
    throw new Error(`Button not found: ${text}`);
  }
  return button;
};

const getButtonByLabel = (wrapper: ReturnType<typeof mount>, label: string) =>
  wrapper.get(`button[aria-label="${label}"]`);

const isAdvancedOpen = (wrapper: ReturnType<typeof mount>) =>
  (wrapper.get(".kaigi-advanced").element as HTMLDetailsElement).open;

const outgoingPacketValue = (wrapper: ReturnType<typeof mount>) =>
  (
    wrapper.get('textarea[name="kaigiOutgoingPacket"]')
      .element as HTMLTextAreaElement
  ).value;

const buildInviteHash = () => {
  const invite = buildKaigiInvite(
    "kaigi.universal:kaigi-testroom",
    KAIGI_INVITE_SECRET,
  );
  return `#${buildKaigiInviteHashRoute(invite)}`;
};

const buildAnswerPacket = (roomId: string) =>
  stringifyKaigiSignalEnvelope(
    buildKaigiSignalEnvelope({
      kind: "answer",
      roomId,
      participantId: "Bob",
      participantName: "Bob",
      walletIdentity: "bob@wonderland",
      createdAtMs: Date.now(),
      description: {
        type: "answer",
        sdp: "manual-answer-sdp",
      },
    }),
  );

describe("KaigiView", () => {
  let activeWrapper: ReturnType<typeof mount> | null = null;

  beforeEach(() => {
    createKaigiMeetingMock.mockReset();
    getKaigiCallMock.mockReset();
    joinKaigiMeetingMock.mockReset();
    pollKaigiMeetingSignalsMock.mockReset();
    generateKaigiSignalKeyPairMock.mockReset();
    endKaigiMeetingMock.mockReset();
    isSecureVaultAvailableMock.mockReset();
    storeKaigiHostSessionSecretMock.mockReset();
    getKaigiHostSessionSecretMock.mockReset();
    deleteKaigiHostSessionSecretMock.mockReset();
    kaigiVaultSecrets.clear();
    getUserMediaMock.mockReset();
    enumerateDevicesMock.mockReset();
    writeTextMock.mockReset();
    readTextMock.mockReset();
    FakePeerConnection.instances = [];
    FakePeerConnection.emitStreamlessTrackEvents = false;
    window.location.hash = "";
    localStorage.clear();

    generateKaigiSignalKeyPairMock.mockReturnValue({
      publicKeyBase64Url: HOST_PUBLIC_KEY,
      privateKeyBase64Url: HOST_PRIVATE_KEY,
    });
    isSecureVaultAvailableMock.mockResolvedValue(true);
    storeKaigiHostSessionSecretMock.mockImplementation(
      async (input: {
        secretId: string;
        material: {
          inviteSecretBase64Url: string;
          hostKaigiKeys: {
            publicKeyBase64Url: string;
            privateKeyBase64Url: string;
          };
        };
      }) => {
        kaigiVaultSecrets.set(input.secretId, structuredClone(input.material));
      },
    );
    getKaigiHostSessionSecretMock.mockImplementation(
      async ({ secretId }: { secretId: string }) =>
        structuredClone(kaigiVaultSecrets.get(secretId) ?? null),
    );
    deleteKaigiHostSessionSecretMock.mockImplementation(
      async ({ secretId }: { secretId: string }) => {
        kaigiVaultSecrets.delete(secretId);
      },
    );
    createKaigiMeetingMock.mockResolvedValue(finalizedTransaction("a"));
    getKaigiCallMock.mockResolvedValue({
      callId: "kaigi.universal:kaigi-testroom",
      meetingCode: "testroom",
      title: "Demo Call",
      hostAccountId: "alice@wonderland",
      hostDisplayName: "Alice",
      hostParticipantId: "alice",
      hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
      scheduledStartMs: Date.now() + 60_000,
      expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
      createdAtMs: Date.now(),
      live: true,
      ended: false,
      privacyMode: "transparent",
      peerIdentityReveal: "RevealAfterJoin",
      offerDescription: {
        type: "offer",
        sdp: "offer-sdp",
      },
    });
    joinKaigiMeetingMock.mockResolvedValue(finalizedTransaction("b"));
    pollKaigiMeetingSignalsMock.mockResolvedValue({ items: [] });
    endKaigiMeetingMock.mockResolvedValue(finalizedTransaction("c"));

    vi.stubGlobal("MediaStream", FakeMediaStream);
    vi.stubGlobal("RTCPeerConnection", FakePeerConnection);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", {
      configurable: true,
      get: () => HTMLMediaElement.HAVE_ENOUGH_DATA,
    });
    Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", {
      configurable: true,
      get: () => 640,
    });
    Object.defineProperty(HTMLVideoElement.prototype, "videoHeight", {
      configurable: true,
      get: () => 360,
    });

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: getUserMediaMock,
        enumerateDevices: enumerateDevicesMock,
      },
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: writeTextMock,
        readText: readTextMock,
      },
    });

    getUserMediaMock.mockImplementation(
      async ({ audio, video }: MediaStreamConstraints) =>
        new FakeMediaStream([
          ...(audio ? [new FakeMediaTrack("audio", "local-audio")] : []),
          ...(video ? [new FakeMediaTrack("video", "local-video")] : []),
        ]),
    );
    enumerateDevicesMock.mockResolvedValue([
      {
        kind: "videoinput",
        deviceId: "camera-1",
        label: "FaceTime HD Camera",
      },
      {
        kind: "audioinput",
        deviceId: "mic-1",
        label: "Built-in Microphone",
      },
    ]);

    setActivePinia(createPinia());
  });

  afterEach(() => {
    activeWrapper?.unmount();
    vi.useRealTimers();
    activeWrapper = null;
    document.body.innerHTML = "";
    window.location.hash = "";
    vi.restoreAllMocks();
    if (originalReadyStateDescriptor) {
      Object.defineProperty(
        HTMLMediaElement.prototype,
        "readyState",
        originalReadyStateDescriptor,
      );
    } else {
      delete (HTMLMediaElement.prototype as { readyState?: number }).readyState;
    }
    if (originalVideoWidthDescriptor) {
      Object.defineProperty(
        HTMLVideoElement.prototype,
        "videoWidth",
        originalVideoWidthDescriptor,
      );
    } else {
      delete (HTMLVideoElement.prototype as { videoWidth?: number }).videoWidth;
    }
    if (originalVideoHeightDescriptor) {
      Object.defineProperty(
        HTMLVideoElement.prototype,
        "videoHeight",
        originalVideoHeightDescriptor,
      );
    } else {
      delete (HTMLVideoElement.prototype as { videoHeight?: number })
        .videoHeight;
    }
  });

  const mountView = (options?: {
    localOnly?: boolean;
    kaigiSupported?: boolean;
    writeAllowed?: boolean;
  }) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const session = useSessionStore();
    session.$patch({
      connection: {
        toriiUrl: "http://localhost:8080",
        chainId: TAIRA_CHAIN_ID,
        networkId: TAIRA_NETWORK_ID,
        assetDefinitionId: "",
        networkPrefix: 369,
      },
      accounts: [
        {
          displayName: "Alice",
          domain: "wonderland",
          accountId: "alice@wonderland",
          publicKeyHex: "ab".repeat(32),
          localOnly: Boolean(options?.localOnly),
        },
      ],
      activeAccountId: "alice@wonderland",
    });
    useEndpointStore().$patch({
      state: "ready",
      inspection: {
        schema: "iroha.wallet.endpoint-inspection.v1",
        toriiUrl: "http://localhost:8080",
        expected: {
          chainId: TAIRA_CHAIN_ID,
          networkId: TAIRA_NETWORK_ID,
          networkPrefix: 369,
        },
        observed: {
          chainId: TAIRA_CHAIN_ID,
          networkId: TAIRA_NETWORK_ID,
          networkPrefix: 369,
        },
        identityStatus:
          options?.writeAllowed === false ? "unverified" : "matched",
        accessMode:
          options?.writeAllowed === false ? "read-only" : "read-write",
        checkedAtMs: 1,
        evidence:
          options?.writeAllowed === false
            ? []
            : [
                {
                  source: "account-capabilities-v1",
                  identity: {
                    chainId: TAIRA_CHAIN_ID,
                    networkId: TAIRA_NETWORK_ID,
                    networkPrefix: 369,
                  },
                  observedAtMs: 1,
                },
              ],
        diagnostic: {
          code:
            options?.writeAllowed === false
              ? "endpoint_identity_unverified"
              : "endpoint_identity_matched",
          message:
            options?.writeAllowed === false
              ? "Endpoint identity is not verified."
              : "Endpoint identity matched.",
        },
        features: {
          kaigiMeetings: {
            supported: options?.kaigiSupported ?? true,
            source: "openapi",
            requiredOperations: [
              "POST /v1/pipeline/transactions",
              "POST /v1/pipeline/transaction-entrypoints",
            ],
            missingOperations:
              options?.kaigiSupported === false
                ? ["POST /v1/pipeline/transaction-entrypoints"]
                : [],
          },
        },
      },
    } as any);
    activeWrapper = mount(KaigiView, {
      attachTo: document.body,
      global: {
        plugins: [pinia],
      },
    });
    return activeWrapper;
  };

  const startMeeting = async (wrapper: ReturnType<typeof mount>) => {
    await getButtonByText(wrapper, "New meeting").trigger("click");
    await flushPromises();
  };

  const openReplacementInvite = async () => {
    window.history.replaceState(
      null,
      "",
      `#${buildKaigiInviteHashRoute(
        buildKaigiInvite(
          "kaigi.universal:kaigi-replacement",
          KAIGI_INVITE_SECRET,
        ),
      )}`,
    );
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    await flushPromises();
  };

  it("opens on a simple lobby with manual connection collapsed", () => {
    const wrapper = mountView();

    expect(wrapper.find(".kaigi-precall").exists()).toBe(true);
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.text()).toContain("Meet with anyone");
    expect(wrapper.text()).toContain("Join with an invite link");
    expect(isAdvancedOpen(wrapper)).toBe(false);
    expect(wrapper.text()).toContain("Connect manually");
    expect(getUserMediaMock).not.toHaveBeenCalled();
  });

  it("starts a live meeting in one click and shares the invite link", async () => {
    const wrapper = mountView();

    await startMeeting(wrapper);

    expect(getUserMediaMock.mock.calls).toEqual([
      [{ audio: true, video: false }],
    ]);
    expect(createKaigiMeetingMock).toHaveBeenCalledTimes(1);
    expect(createKaigiMeetingMock.mock.calls[0]?.[0]).toMatchObject({
      toriiUrl: "http://localhost:8080",
      chainId: TAIRA_CHAIN_ID,
      networkId: TAIRA_NETWORK_ID,
      hostAccountId: "alice@wonderland",
      hostDisplayName: "Alice",
      hostParticipantId: "alice",
      hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
      meetingCode: expect.any(String),
      inviteSecretBase64Url: expect.any(String),
      offerDescription: {
        type: "offer",
        sdp: "offer-sdp",
      },
    });
    expect(createKaigiMeetingMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "assetDefinitionId",
    );
    expect(createKaigiMeetingMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "privateKeyHex",
    );
    expect(
      String(createKaigiMeetingMock.mock.calls[0]?.[0]?.callId ?? ""),
    ).toMatch(/^kaigi\.universal:kaigi-[a-z0-9-]+$/);

    // Straight into the call: no checklist dialog, the invite is on stage.
    expect(document.body.querySelector(".ui-dialog[open]")).toBeFalsy();
    expect(wrapper.find(".kaigi-stage").exists()).toBe(true);
    expect(wrapper.find(".kaigi-precall").exists()).toBe(false);
    expect(wrapper.get(".kaigi-invite-card").text()).toContain(
      "Your meeting is ready",
    );
    expect(wrapper.get(".kaigi-stage-status").text()).toBe("Waiting");
    await getButtonByText(wrapper, "Settings").trigger("click");
    expect(wrapper.get(".kaigi-stage-settings").text()).toContain(
      "Meeting creation finalized in block 17",
    );
    const inviteLink = (
      wrapper.get('input[name="kaigiInviteLink"]').element as HTMLInputElement
    ).value;
    expect(inviteLink).toMatch(
      /^iroha:\/\/kaigi\/join\?call=.*&secret=[A-Za-z0-9_-]+$/,
    );

    await getButtonByText(wrapper, "Copy invite link").trigger("click");
    await flushPromises();

    expect(writeTextMock).toHaveBeenCalledWith(inviteLink);
    expect(wrapper.get(".kaigi-copy-link").text()).toContain("Link copied");
  });

  it("uses the meeting options for the title and a scheduled start", async () => {
    vi.useFakeTimers({
      now: Date.parse("2030-01-02T09:00"),
      toFake: ["Date"],
    });
    const wrapper = mountView();

    await wrapper
      .get('input[name="kaigiMeetingTitle"]')
      .setValue("Design review");
    await wrapper.get('.kaigi-options input[type="checkbox"]').setValue(true);
    await wrapper
      .get('input[name="kaigiScheduledStart"]')
      .setValue("2030-01-02T09:30");
    await startMeeting(wrapper);

    expect(createKaigiMeetingMock.mock.calls[0]?.[0]).toMatchObject({
      title: "Design review",
      scheduledStartMs: Date.parse("2030-01-02T09:30"),
    });
    expect(wrapper.get(".kaigi-stage-title").text()).toContain("Design review");
  });

  it("refuses a scheduled start the ledger would expire before anyone could join", async () => {
    vi.useFakeTimers({
      now: Date.parse("2030-01-02T09:00"),
      toFake: ["Date"],
    });
    const wrapper = mountView();
    await wrapper.get('.kaigi-options input[type="checkbox"]').setValue(true);
    const startInput = wrapper.get('input[name="kaigiScheduledStart"]');
    expect(startInput.attributes("max")).toBe("2030-01-03T08:59");

    await startInput.setValue("2030-01-03T09:00");
    await startMeeting(wrapper);

    expect(createKaigiMeetingMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Scheduled start is invalid.");
  });

  it("disables one-click meetings on unsupported endpoints and offers a manual connection", async () => {
    const wrapper = mountView({ kaigiSupported: false });
    await flushPromises();

    expect(wrapper.text()).toContain(
      "Meeting links are unavailable on this network",
    );
    expect(
      getButtonByText(wrapper, "New meeting").attributes("disabled"),
    ).toBeDefined();

    await wrapper.get(".kaigi-availability").get("button").trigger("click");
    await flushPromises();
    expect(isAdvancedOpen(wrapper)).toBe(true);

    await getButtonByText(wrapper, "Create manual offer packet").trigger(
      "click",
    );
    await flushPromises();

    expect(createKaigiMeetingMock).not.toHaveBeenCalled();
    expect(wrapper.find(".kaigi-invite-card").exists()).toBe(false);
    expect(outgoingPacketValue(wrapper)).toContain("offer-sdp");
    expect(wrapper.text()).toContain(
      "Manual offer packet ready below. Send it to the other person.",
    );
  });

  it("lets users choose camera and microphone devices before opening media", async () => {
    enumerateDevicesMock.mockResolvedValue([
      {
        kind: "videoinput",
        deviceId: "camera-default",
        label: "Default Camera",
      },
      {
        kind: "videoinput",
        deviceId: "camera-facetime",
        label: "FaceTime HD Camera",
      },
      {
        kind: "audioinput",
        deviceId: "mic-default",
        label: "Default Microphone",
      },
      {
        kind: "audioinput",
        deviceId: "mic-built-in",
        label: "Built-in Microphone",
      },
    ]);
    const wrapper = mountView();
    await flushPromises();

    await getButtonByLabel(wrapper, "Settings").trigger("click");
    expect(wrapper.text()).toContain("FaceTime HD Camera");
    expect(wrapper.text()).toContain("Built-in Microphone");

    const [cameraSelect, microphoneSelect] = wrapper
      .get(".kaigi-device-grid")
      .findAll("select");
    if (!cameraSelect || !microphoneSelect) {
      throw new Error("Kaigi device selectors were not rendered.");
    }
    await cameraSelect.setValue("camera-facetime");
    await microphoneSelect.setValue("mic-built-in");
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();

    expect(getUserMediaMock).toHaveBeenCalledWith({
      audio: {
        deviceId: { exact: "mic-built-in" },
      },
      video: {
        deviceId: { exact: "camera-facetime" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 24, max: 30 },
      },
    });
    expect(wrapper.find(".kaigi-preview-frame.is-live").exists()).toBe(true);
    expect(wrapper.get(".kaigi-status-copy").text()).toBe(
      "Local media is ready.",
    );
  });

  it("shows direct recovery guidance when camera permission is denied", async () => {
    getUserMediaMock.mockRejectedValueOnce(
      Object.assign(new Error("denied"), { name: "NotAllowedError" }),
    );
    const wrapper = mountView();

    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();

    expect(wrapper.get(".kaigi-media-notice").text()).toContain(
      "Allow Camera and Microphone for this app in System Settings, then retry.",
    );
    expect(wrapper.get(".kaigi-error").text()).toContain(
      "Camera or microphone permission was denied.",
    );
    expect(getButtonByText(wrapper, "Try again").exists()).toBe(true);
  });

  it("warns when a camera opens but the preview never receives frames", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(
      () => new Promise(() => {}) as Promise<void>,
    );
    Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", {
      configurable: true,
      get: () => 0,
    });
    Object.defineProperty(HTMLVideoElement.prototype, "videoHeight", {
      configurable: true,
      get: () => 0,
    });
    vi.useFakeTimers();
    const wrapper = mountView();

    try {
      const mediaPromise = getButtonByText(wrapper, "Start video").trigger(
        "click",
      );
      await vi.advanceTimersByTimeAsync(4_900);
      await mediaPromise;
      await flushPromises();
    } finally {
      vi.useRealTimers();
    }

    expect(wrapper.text()).toContain(
      "No working camera produced video. Close apps using the camera, then find a working camera again.",
    );
    expect(wrapper.text()).toContain(
      "Camera opened but no video frames arrived. Choose another camera, close apps using the camera, then retry.",
    );
  });

  it("automatically tries the next camera when the default camera has no frames", async () => {
    enumerateDevicesMock.mockResolvedValue([
      {
        kind: "videoinput",
        deviceId: "camera-eos",
        label: "EOS Webcam Utility",
      },
      {
        kind: "videoinput",
        deviceId: "camera-facetime",
        label: "FaceTime HD Camera",
      },
      {
        kind: "audioinput",
        deviceId: "mic-built-in",
        label: "Built-in Microphone",
      },
    ]);
    let previewReady = false;
    getUserMediaMock.mockImplementation(async () => {
      if (getUserMediaMock.mock.calls.length >= 2) {
        previewReady = true;
      }
      return new FakeMediaStream([
        new FakeMediaTrack("audio", "local-audio"),
        new FakeMediaTrack("video", "local-video"),
      ]);
    });
    Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", {
      configurable: true,
      get: () => (previewReady ? 640 : 0),
    });
    Object.defineProperty(HTMLVideoElement.prototype, "videoHeight", {
      configurable: true,
      get: () => (previewReady ? 360 : 0),
    });
    vi.useFakeTimers();
    const wrapper = mountView();

    try {
      const mediaPromise = getButtonByText(wrapper, "Start video").trigger(
        "click",
      );
      await vi.advanceTimersByTimeAsync(4_100);
      await mediaPromise;
      await flushPromises();
    } finally {
      vi.useRealTimers();
    }

    expect(getUserMediaMock).toHaveBeenCalledTimes(2);
    expect(getUserMediaMock.mock.calls[0]?.[0]).toMatchObject({
      video: expect.not.objectContaining({
        deviceId: expect.anything(),
      }),
    });
    expect(getUserMediaMock.mock.calls[1]?.[0]).toMatchObject({
      video: {
        deviceId: { exact: "camera-facetime" },
      },
    });
    await getButtonByLabel(wrapper, "Settings").trigger("click");
    const cameraSelect = wrapper.get(".kaigi-device-grid").get("select");
    expect((cameraSelect.element as HTMLSelectElement).value).toBe(
      "camera-facetime",
    );
    expect(wrapper.find(".kaigi-preview-frame.is-live").exists()).toBe(true);
  });

  it("reports a missing camera without interrupting the meeting", async () => {
    enumerateDevicesMock.mockResolvedValue([
      {
        kind: "audioinput",
        deviceId: "mic-built-in",
        label: "Built-in Microphone",
      },
    ]);
    const localAudio = new FakeMediaTrack("audio", "local-audio");
    getUserMediaMock.mockResolvedValueOnce(new FakeMediaStream([localAudio]));
    const wrapper = mountView();
    await flushPromises();
    await startMeeting(wrapper);

    getUserMediaMock.mockRejectedValueOnce(
      Object.assign(new Error("none"), { name: "NotFoundError" }),
    );
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();

    expect(wrapper.get(".kaigi-error").text()).toContain(
      "No camera or microphone device is available.",
    );
    expect(wrapper.find(".kaigi-stage").exists()).toBe(true);
    expect(localAudio.stopped).toBe(false);
    expect(getButtonByText(wrapper, "Start video").exists()).toBe(true);
  });

  it("turns the camera on and off mid-call without renegotiating", async () => {
    const localAudio = new FakeMediaTrack("audio", "local-audio");
    getUserMediaMock.mockResolvedValueOnce(new FakeMediaStream([localAudio]));
    const wrapper = mountView();
    await startMeeting(wrapper);

    const peer = FakePeerConnection.instances[0];
    const videoSender = peer?.videoTransceiver()?.sender;
    expect(peer?.videoTransceiver()?.direction).toBe("sendrecv");
    expect(videoSender?.track).toBeNull();

    for (const id of ["local-video", "local-video-2"]) {
      const localVideo = new FakeMediaTrack("video", id);
      getUserMediaMock.mockResolvedValueOnce(new FakeMediaStream([localVideo]));
      await getButtonByText(wrapper, "Start video").trigger("click");
      await flushPromises();

      expect(getUserMediaMock).toHaveBeenLastCalledWith({
        audio: false,
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 24, max: 30 },
        },
      });
      expect(videoSender?.replaceTrack).toHaveBeenLastCalledWith(localVideo);
      expect(localVideo.enabled).toBe(true);
      // Turning on the camera must not unmute the microphone.
      expect(localAudio.enabled).toBe(false);

      await getButtonByText(wrapper, "Stop video").trigger("click");
      await flushPromises();

      expect(localVideo.stopped).toBe(true);
      expect(localAudio.stopped).toBe(false);
      expect(videoSender?.replaceTrack).toHaveBeenLastCalledWith(null);
    }
    expect(FakePeerConnection.instances).toHaveLength(1);
    expect(createKaigiMeetingMock).toHaveBeenCalledTimes(1);
  });

  it("tries the next camera when the default one has no frames mid-call", async () => {
    enumerateDevicesMock.mockResolvedValue([
      { kind: "videoinput", deviceId: "camera-eos", label: "EOS Webcam" },
      { kind: "videoinput", deviceId: "camera-facetime", label: "FaceTime HD" },
      { kind: "audioinput", deviceId: "mic-1", label: "Built-in Microphone" },
    ]);
    const localAudio = new FakeMediaTrack("audio", "local-audio");
    const blankVideo = new FakeMediaTrack("video", "blank-video");
    const workingVideo = new FakeMediaTrack("video", "working-video");
    getUserMediaMock
      .mockResolvedValueOnce(new FakeMediaStream([localAudio]))
      .mockResolvedValueOnce(new FakeMediaStream([blankVideo]))
      .mockResolvedValueOnce(new FakeMediaStream([workingVideo]));
    const wrapper = mountView();
    await flushPromises();
    await startMeeting(wrapper);
    Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", {
      configurable: true,
      get: () => (getUserMediaMock.mock.calls.length > 2 ? 640 : 0),
    });

    vi.useFakeTimers();
    await getButtonByText(wrapper, "Start video").trigger("click");
    await vi.advanceTimersByTimeAsync(4_100);
    vi.useRealTimers();
    await flushPromises();

    expect(getUserMediaMock).toHaveBeenLastCalledWith({
      audio: false,
      video: expect.objectContaining({
        deviceId: { exact: "camera-facetime" },
      }),
    });
    expect(blankVideo.stopped).toBe(true);
    expect(localAudio.stopped).toBe(false);
    expect(
      FakePeerConnection.instances[0]?.videoTransceiver()?.sender.track,
    ).toBe(workingVideo);
  });

  it("starts each meeting muted and keeps the microphone open to unmute", async () => {
    const tracks = ["first", "second"].map(
      (id) => new FakeMediaTrack("audio", id),
    );
    tracks.forEach((track) =>
      getUserMediaMock.mockResolvedValueOnce(new FakeMediaStream([track])),
    );
    const wrapper = mountView();

    for (const track of tracks) {
      await startMeeting(wrapper);
      expect(track.enabled).toBe(false);
      expect(track.stopped).toBe(false);

      await getButtonByText(wrapper, "Unmute").trigger("click");
      expect(track.enabled).toBe(true);
      expect(getButtonByText(wrapper, "Mute").exists()).toBe(true);

      await getButtonByText(wrapper, "End meeting").trigger("click");
      await flushPromises();
      expect(track.stopped).toBe(true);
    }
  });

  it.each(["create", "join"] as const)(
    "turns a lobby camera preview off on %s",
    async (action) => {
      const previewVideo = new FakeMediaTrack("video", "preview-video");
      getUserMediaMock.mockResolvedValueOnce(
        new FakeMediaStream([
          new FakeMediaTrack("audio", "preview-audio"),
          previewVideo,
        ]),
      );
      if (action === "join") window.location.hash = buildInviteHash();
      const wrapper = mountView();
      await flushPromises();
      await getButtonByText(wrapper, "Start video").trigger("click");
      await flushPromises();
      expect(wrapper.find(".kaigi-preview-frame.is-live").exists()).toBe(true);

      await getButtonByText(
        wrapper,
        action === "join" ? "Join now" : "New meeting",
      ).trigger("click");
      await flushPromises();

      expect(wrapper.find(".kaigi-stage").exists()).toBe(true);
      expect(previewVideo.stopped).toBe(true);
      expect(getUserMediaMock).toHaveBeenLastCalledWith({
        audio: true,
        video: false,
      });
      const senders = FakePeerConnection.instances[0]?.getSenders() ?? [];
      expect(
        senders.some(
          ({ track }) => track && (track.kind === "video" || track.enabled),
        ),
      ).toBe(false);
      expect(getButtonByText(wrapper, "Unmute").exists()).toBe(true);
      expect(getButtonByText(wrapper, "Start video").exists()).toBe(true);
    },
  );

  it("closes the microphone with the camera when a lobby preview stops", async () => {
    const audio = new FakeMediaTrack("audio", "preview-audio");
    const video = new FakeMediaTrack("video", "preview-video");
    getUserMediaMock.mockResolvedValueOnce(new FakeMediaStream([audio, video]));
    const wrapper = mountView();
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();
    expect(audio.enabled).toBe(false);

    await getButtonByLabel(wrapper, "Stop video").trigger("click");
    await flushPromises();

    expect(audio.stopped).toBe(true);
    expect(video.stopped).toBe(true);
    expect(getButtonByText(wrapper, "Start video").exists()).toBe(true);
  });

  it("never creates a share link when live registration fails", async () => {
    createKaigiMeetingMock.mockRejectedValueOnce(
      new Error("proof helper unavailable"),
    );
    const wrapper = mountView();

    await startMeeting(wrapper);

    expect(wrapper.text()).toContain(
      "The meeting could not be created, so there is no invite link to share.",
    );
    expect(wrapper.get(".kaigi-error").text()).toContain(
      "proof helper unavailable",
    );
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.find(".kaigi-invite-card").exists()).toBe(false);
    expect(isAdvancedOpen(wrapper)).toBe(true);
    expect(outgoingPacketValue(wrapper)).toContain("offer-sdp");
  });

  it("rejects legacy invite tokens instead of loading embedded session data", async () => {
    window.location.hash = "#/kaigi?invite=legacy-sdp-bearing-token";
    const wrapper = mountView();
    await flushPromises();

    expect(getKaigiCallMock).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain("Ready to join?");
    expect(wrapper.text()).not.toContain("legacy-sdp-bearing-token");
  });

  it.each([
    ["private", "RevealAfterJoin"],
    ["transparent", "Hidden"],
  ])(
    "rejects the retired %s/%s meeting profile",
    async (privacyMode, peerIdentityReveal) => {
      getKaigiCallMock.mockResolvedValue({
        callId: "kaigi.universal:kaigi-testroom",
        meetingCode: "testroom",
        hostAccountId: "alice@wonderland",
        hostDisplayName: "Alice",
        hostParticipantId: "alice",
        hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
        scheduledStartMs: Date.now() + 60_000,
        expiresAtMs: Date.now() + 24 * 60 * 60 * 1000,
        createdAtMs: Date.now(),
        live: true,
        ended: false,
        privacyMode,
        peerIdentityReveal,
        offerDescription: { type: "offer", sdp: "offer-sdp" },
      });
      window.location.hash = buildInviteHash();

      const wrapper = mountView();
      await flushPromises();

      expect(wrapper.text()).not.toContain("Ready to join?");
      expect(wrapper.text()).toContain(
        "Kaigi invite must use the transparent RevealAfterJoin meeting profile.",
      );
    },
  );

  it("opens an invite link on a ready-to-join screen and joins through the live path", async () => {
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();

    expect(getKaigiCallMock).toHaveBeenCalledWith({
      toriiUrl: "http://localhost:8080",
      callId: "kaigi.universal:kaigi-testroom",
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
    });
    expect(wrapper.text()).toContain("Ready to join?");
    expect(wrapper.get(".kaigi-green-room-title").text()).toBe("Demo Call");
    expect(wrapper.text()).toContain("Hosted by Alice");
    expect(wrapper.text()).toContain("Host wallet");
    // Opening an invite touches neither the camera nor the microphone.
    expect(getUserMediaMock).not.toHaveBeenCalled();

    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();

    expect(joinKaigiMeetingMock).toHaveBeenCalledTimes(1);
    expect(joinKaigiMeetingMock.mock.calls[0]?.[0]).toMatchObject({
      toriiUrl: "http://localhost:8080",
      chainId: TAIRA_CHAIN_ID,
      networkId: TAIRA_NETWORK_ID,
      participantAccountId: "alice@wonderland",
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
      answerDescription: {
        type: "answer",
        sdp: "answer-sdp",
      },
    });
    expect(joinKaigiMeetingMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "assetDefinitionId",
    );
    expect(getUserMediaMock.mock.calls).toEqual([
      [{ audio: true, video: false }],
    ]);
    expect(wrapper.find(".kaigi-stage").exists()).toBe(true);
    expect(wrapper.find(".kaigi-signal-card").exists()).toBe(false);
    expect(wrapper.text()).toContain("Connecting to Alice…");
    expect(getButtonByText(wrapper, "Leave").exists()).toBe(true);
    await getButtonByText(wrapper, "Settings").trigger("click");
    expect(wrapper.text()).toContain(
      "Your encrypted answer was posted on-chain for the host to apply automatically.",
    );
  });

  it("opens a pasted invite link without an extra click", async () => {
    const wrapper = mountView();
    const input = wrapper.get('input[name="kaigiInvite"]');
    const pasteEvent = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(pasteEvent, "clipboardData", {
      value: {
        getData: () =>
          `  ${buildKaigiInviteDeepLink(
            buildKaigiInvite(
              "kaigi.universal:kaigi-testroom",
              KAIGI_INVITE_SECRET,
            ),
          )}\n`,
      },
    });

    input.element.dispatchEvent(pasteEvent);
    await flushPromises();

    expect(getKaigiCallMock).toHaveBeenCalledWith({
      toriiUrl: "http://localhost:8080",
      callId: "kaigi.universal:kaigi-testroom",
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
    });
    expect(wrapper.text()).toContain("Ready to join?");
  });

  it("keeps the newest invite when an earlier lookup returns late", async () => {
    const originalMeeting = await getKaigiCallMock();
    const replacementCallId = "kaigi.universal:kaigi-replacement";
    let resolveOldInvite!: (meeting: unknown) => void;
    getKaigiCallMock.mockImplementation(({ callId }: { callId: string }) => {
      if (callId === replacementCallId) {
        return Promise.resolve({
          ...originalMeeting,
          callId,
          title: "Replacement meeting",
        });
      }
      return new Promise((resolve) => {
        resolveOldInvite = resolve;
      });
    });
    window.history.replaceState(null, "", buildInviteHash());
    const wrapper = mountView();
    await flushPromises();
    window.history.replaceState(
      null,
      "",
      `#${buildKaigiInviteHashRoute(
        buildKaigiInvite(replacementCallId, KAIGI_INVITE_SECRET),
      )}`,
    );
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    await flushPromises();
    expect(wrapper.get(".kaigi-green-room-title").text()).toBe(
      "Replacement meeting",
    );
    resolveOldInvite(originalMeeting);
    await flushPromises();
    expect(wrapper.get(".kaigi-green-room-title").text()).toBe(
      "Replacement meeting",
    );
  });

  it("returns to the lobby and turns the camera off when the guest cancels", async () => {
    const localVideo = new FakeMediaTrack("video", "local-video");
    getUserMediaMock.mockResolvedValueOnce(
      new FakeMediaStream([
        new FakeMediaTrack("audio", "local-audio"),
        localVideo,
      ]),
    );
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();

    await getButtonByText(wrapper, "Cancel").trigger("click");
    await flushPromises();

    expect(localVideo.stopped).toBe(true);
    expect(wrapper.text()).toContain("Meet with anyone");
    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
  });

  it.each(["cancel", "unmount", "context"] as const)(
    "stops late preview tracks after %s without reviving the camera",
    async (action) => {
      let resolveMedia!: (stream: FakeMediaStream) => void;
      getUserMediaMock.mockReturnValueOnce(
        new Promise<FakeMediaStream>((resolve) => {
          resolveMedia = resolve;
        }),
      );
      const audio = new FakeMediaTrack("audio", "late-audio");
      const video = new FakeMediaTrack("video", "late-video");
      window.location.hash = buildInviteHash();
      const wrapper = mountView();
      await flushPromises();
      await getButtonByText(wrapper, "Start video").trigger("click");
      await flushPromises();
      expect(getUserMediaMock).toHaveBeenCalledTimes(1);

      if (action === "cancel") {
        await getButtonByText(wrapper, "Cancel").trigger("click");
      } else if (action === "unmount") {
        wrapper.unmount();
        activeWrapper = null;
      } else {
        useSessionStore().connection.toriiUrl = "http://localhost:8081";
        await flushPromises();
      }
      resolveMedia(new FakeMediaStream([audio, video]));
      await flushPromises();

      expect(audio.stopped).toBe(true);
      expect(video.stopped).toBe(true);
      expect(FakePeerConnection.instances).toHaveLength(0);
      expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
      if (action !== "unmount") {
        expect(wrapper.find(".kaigi-preview-frame.is-live").exists()).toBe(
          false,
        );
        expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
        expect(wrapper.find(".kaigi-error").exists()).toBe(false);
        expect(wrapper.text()).toContain("Meet with anyone");
      }
    },
  );

  it("keeps a replacement preview running when the canceled camera request finishes", async () => {
    let resolveOldMedia!: (stream: FakeMediaStream) => void;
    getUserMediaMock.mockReturnValueOnce(
      new Promise<FakeMediaStream>((resolve) => {
        resolveOldMedia = resolve;
      }),
    );
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();
    await getButtonByText(wrapper, "Cancel").trigger("click");
    const currentVideo = new FakeMediaTrack("video", "current-preview");
    getUserMediaMock.mockResolvedValueOnce(
      new FakeMediaStream([
        new FakeMediaTrack("audio", "current-audio"),
        currentVideo,
      ]),
    );
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();
    const staleVideo = new FakeMediaTrack("video", "canceled-preview");
    resolveOldMedia(new FakeMediaStream([staleVideo]));
    await flushPromises();
    expect(staleVideo.stopped).toBe(true);
    expect(currentVideo.stopped).toBe(false);
    expect(wrapper.find(".kaigi-preview-frame.is-live").exists()).toBe(true);
    expect(wrapper.get(".kaigi-status-copy").text()).toBe(
      "Local media is ready.",
    );
  });

  it("does not submit a meeting after its media request outlives the wallet context", async () => {
    let resolveMedia!: (stream: FakeMediaStream) => void;
    getUserMediaMock.mockReturnValueOnce(
      new Promise<FakeMediaStream>((resolve) => {
        resolveMedia = resolve;
      }),
    );
    const wrapper = mountView();
    await startMeeting(wrapper);
    expect(getUserMediaMock).toHaveBeenCalledTimes(1);
    useSessionStore().connection.toriiUrl = "http://localhost:8081";
    await flushPromises();
    const track = new FakeMediaTrack("audio", "canceled-start");
    resolveMedia(new FakeMediaStream([track]));
    await flushPromises();
    expect(track.stopped).toBe(true);
    expect(createKaigiMeetingMock).not.toHaveBeenCalled();
    expect(FakePeerConnection.instances).toHaveLength(0);
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Starting meeting…");
  });

  it("ignores a finalized create response after the wallet context changes", async () => {
    let resolveCreate!: (
      value: ReturnType<typeof finalizedTransaction>,
    ) => void;
    createKaigiMeetingMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCreate = resolve;
      }),
    );
    const wrapper = mountView();
    await startMeeting(wrapper);
    expect(createKaigiMeetingMock).toHaveBeenCalledTimes(1);
    useSessionStore().connection.toriiUrl = "http://localhost:8081";
    await flushPromises();
    resolveCreate(finalizedTransaction("a"));
    await flushPromises();
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.find(".kaigi-invite-card").exists()).toBe(false);
    expect(storeKaigiHostSessionSecretMock).not.toHaveBeenCalled();
    expect(pollKaigiMeetingSignalsMock).not.toHaveBeenCalled();
  });

  it("preserves a submitted meeting creation when another invite is opened", async () => {
    let resolveCreate!: (
      value: ReturnType<typeof finalizedTransaction>,
    ) => void;
    createKaigiMeetingMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveCreate = resolve;
      }),
    );
    const wrapper = mountView();
    await startMeeting(wrapper);
    const peer = FakePeerConnection.instances[0];
    const created = createKaigiMeetingMock.mock.calls[0][0];
    await openReplacementInvite();
    expect(getKaigiCallMock).not.toHaveBeenCalled();
    expect(peer.connectionState).not.toBe("closed");
    expect(wrapper.get(".kaigi-stage-status").text()).toBe("Starting meeting…");

    resolveCreate(finalizedTransaction("a"));
    await flushPromises();
    expect(storeKaigiHostSessionSecretMock).toHaveBeenCalledOnce();
    expect(
      (wrapper.get('input[name="kaigiInviteLink"]').element as HTMLInputElement)
        .value,
    ).toBe(
      buildKaigiInviteDeepLink(
        buildKaigiInvite(created.callId, created.inviteSecretBase64Url),
      ),
    );
    expect(peer.connectionState).not.toBe("closed");
    expect(endKaigiMeetingMock).not.toHaveBeenCalled();
  });

  it("preserves a submitted join when another invite is opened", async () => {
    let resolveJoin!: (value: ReturnType<typeof finalizedTransaction>) => void;
    joinKaigiMeetingMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveJoin = resolve;
      }),
    );
    window.history.replaceState(null, "", buildInviteHash());
    const wrapper = mountView();
    await flushPromises();
    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();
    expect(joinKaigiMeetingMock).toHaveBeenCalledOnce();
    const inviteReads = getKaigiCallMock.mock.calls.length;
    const peer = FakePeerConnection.instances[0];
    await openReplacementInvite();
    expect(getKaigiCallMock).toHaveBeenCalledTimes(inviteReads);
    expect(peer.connectionState).not.toBe("closed");
    expect(wrapper.get(".kaigi-stage-title strong").text()).toBe("Demo Call");

    resolveJoin(finalizedTransaction("b"));
    await flushPromises();
    expect(joinKaigiMeetingMock).toHaveBeenCalledOnce();
    expect(peer.connectionState).not.toBe("closed");
    expect(wrapper.find(".kaigi-stage").exists()).toBe(true);
    await getButtonByText(wrapper, "Settings").trigger("click");
    expect(wrapper.get(".kaigi-stage-settings").text()).toContain(
      "Meeting join finalized in block 17",
    );
  });

  it("keeps a connected host and its media when another invite is opened", async () => {
    const wrapper = mountView();
    await startMeeting(wrapper);
    const peer = FakePeerConnection.instances[0];
    await peer.setRemoteDescription({ type: "answer", sdp: "remote-answer" });
    await flushPromises();
    await getButtonByText(wrapper, "Start video").trigger("click");
    await flushPromises();
    const localTracks = peer.getSenders().map((sender) => sender.track);
    await openReplacementInvite();
    expect(getKaigiCallMock).not.toHaveBeenCalled();
    expect(peer.connectionState).toBe("connected");
    expect(localTracks.every((track) => track && !track.stopped)).toBe(true);
    expect(deleteKaigiHostSessionSecretMock).not.toHaveBeenCalled();
    expect(endKaigiMeetingMock).not.toHaveBeenCalled();

    await getButtonByText(wrapper, "End meeting").trigger("click");
    await flushPromises();
    expect(endKaigiMeetingMock).toHaveBeenCalledOnce();
    await openReplacementInvite();
    expect(getKaigiCallMock).toHaveBeenCalledWith(
      expect.objectContaining({
        callId: "kaigi.universal:kaigi-replacement",
      }),
    );
    expect(wrapper.text()).toContain("Ready to join?");
  });

  it("keeps a new meeting disabled until delayed hangup cleanup finishes", async () => {
    const wrapper = mountView();
    await startMeeting(wrapper);
    let resolveDelete!: () => void;
    deleteKaigiHostSessionSecretMock.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        resolveDelete = resolve;
      }),
    );
    await getButtonByText(wrapper, "End meeting").trigger("click");
    await flushPromises();
    expect(deleteKaigiHostSessionSecretMock).toHaveBeenCalledTimes(1);
    expect(
      getButtonByText(wrapper, "New meeting").attributes("disabled"),
    ).toBeDefined();
    await openReplacementInvite();
    expect(getKaigiCallMock).not.toHaveBeenCalled();
    await startMeeting(wrapper);
    expect(createKaigiMeetingMock).toHaveBeenCalledTimes(1);
    resolveDelete();
    await flushPromises();
    expect(endKaigiMeetingMock).toHaveBeenCalledTimes(1);
    expect(
      getButtonByText(wrapper, "New meeting").attributes("disabled"),
    ).toBeUndefined();
    await startMeeting(wrapper);
    expect(createKaigiMeetingMock).toHaveBeenCalledTimes(2);
    expect(wrapper.get('p[role="status"]').text()).toContain(
      "Meeting link ready.",
    );
  });

  it("ignores a finalized join response after leaving the wallet context", async () => {
    let resolveJoin!: (value: ReturnType<typeof finalizedTransaction>) => void;
    joinKaigiMeetingMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveJoin = resolve;
      }),
    );
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();
    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();
    expect(joinKaigiMeetingMock).toHaveBeenCalledTimes(1);
    useSessionStore().connection.toriiUrl = "http://localhost:8081";
    await flushPromises();
    resolveJoin(finalizedTransaction("b"));
    await flushPromises();
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.text()).toContain("Meet with anyone");
    expect(wrapper.text()).not.toContain("Joined the meeting.");
  });

  it("updates an open invite when it expires and disables joining", async () => {
    vi.useFakeTimers();
    const meeting = await getKaigiCallMock();
    getKaigiCallMock.mockResolvedValue({
      ...meeting,
      expiresAtMs: Date.now() + 2_000,
    });
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();
    expect(
      getButtonByText(wrapper, "Join now").attributes("disabled"),
    ).toBeUndefined();
    await vi.advanceTimersByTimeAsync(3_000);
    await flushPromises();
    expect(wrapper.text()).toContain("This meeting invite has expired.");
    expect(
      getButtonByText(wrapper, "Join now").attributes("disabled"),
    ).toBeDefined();
    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
  });

  it("offers no way to join a call the ledger already reports as expired", async () => {
    const meeting = await getKaigiCallMock();
    getKaigiCallMock.mockResolvedValue({ ...meeting, live: false });
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();

    expect(
      wrapper.findAll("button").map((button) => button.text()),
    ).not.toContain("Join now");
    expect(wrapper.text()).toContain("This meeting is not active.");
    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
  });

  it("rechecks invite expiry at join time even before the next clock tick", async () => {
    vi.useFakeTimers();
    const meeting = await getKaigiCallMock();
    const expiresAtMs = Date.now() + 2_000;
    getKaigiCallMock.mockResolvedValue({ ...meeting, expiresAtMs });
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();
    expect(
      getButtonByText(wrapper, "Join now").attributes("disabled"),
    ).toBeUndefined();
    vi.setSystemTime(expiresAtMs + 1);
    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();
    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
    expect(FakePeerConnection.instances).toHaveLength(0);
    expect(wrapper.text()).toContain("This meeting invite has expired.");
  });

  it("does not submit a join if the invite expires while the answer is being prepared", async () => {
    vi.useFakeTimers();
    const meeting = await getKaigiCallMock();
    const expiresAtMs = Date.now() + 2_000;
    getKaigiCallMock.mockResolvedValue({ ...meeting, expiresAtMs });
    let resolveAnswer!: (answer: RTCSessionDescriptionInit) => void;
    vi.spyOn(FakePeerConnection.prototype, "createAnswer").mockReturnValueOnce(
      new Promise((resolve) => {
        resolveAnswer = resolve;
      }),
    );
    window.location.hash = buildInviteHash();
    const wrapper = mountView();
    await flushPromises();
    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();
    vi.setSystemTime(expiresAtMs + 1);
    resolveAnswer({ type: "answer", sdp: "late-answer" });
    await flushPromises();
    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("This meeting invite has expired.");
  });

  it("keeps live-invite joining manual while endpoint identity is read-only", async () => {
    window.location.hash = buildInviteHash();
    const wrapper = mountView({ writeAllowed: false });
    await flushPromises();

    expect(wrapper.text()).toContain("Network not verified");
    expect(wrapper.text()).toContain("Endpoint identity is not verified.");
    expect(
      getButtonByText(wrapper, "Join now").attributes("disabled"),
    ).toBeDefined();

    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();
    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();

    await wrapper.get(".kaigi-availability").get("button").trigger("click");
    await flushPromises();

    expect(isAdvancedOpen(wrapper)).toBe(true);
    expect(outgoingPacketValue(wrapper)).toBe("");
  });

  it("falls back to a manual answer when automatic join fails", async () => {
    window.location.hash = buildInviteHash();
    joinKaigiMeetingMock.mockRejectedValueOnce(
      new Error("join proof rejected"),
    );
    const wrapper = mountView();
    await flushPromises();

    await getButtonByText(wrapper, "Join now").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain(
      "Answer packet ready. Automatic join failed, so send the manual answer packet to the host.",
    );
    expect(wrapper.get(".kaigi-error").text()).toContain(
      "Automatic join failed: join proof rejected",
    );
    const peer = FakePeerConnection.instances.at(-1);
    peer?.ontrack?.({
      streams: [
        new FakeMediaStream([
          new FakeMediaTrack("audio", "remote-offer-audio"),
        ]),
      ],
      track: new FakeMediaTrack("audio", "remote-offer-audio"),
    } as unknown as RTCTrackEvent);
    await flushPromises();
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.find(".kaigi-precall").exists()).toBe(true);
    expect(isAdvancedOpen(wrapper)).toBe(true);
    expect(outgoingPacketValue(wrapper)).not.toBe("");
    expect(
      getButtonByText(wrapper, "Copy packet").attributes("disabled"),
    ).toBeUndefined();
  });

  it("falls back to the manual answer path for local-only wallets", async () => {
    window.location.hash = buildInviteHash();
    const wrapper = mountView({ localOnly: true });
    await flushPromises();

    expect(wrapper.text()).toContain("Meeting links need a live wallet");
    expect(
      getButtonByText(wrapper, "Join now").attributes("disabled"),
    ).toBeDefined();

    await wrapper.get(".kaigi-availability").get("button").trigger("click");
    await flushPromises();

    expect(joinKaigiMeetingMock).not.toHaveBeenCalled();
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(isAdvancedOpen(wrapper)).toBe(true);
    expect(outgoingPacketValue(wrapper)).toBe("");

    await getButtonByText(wrapper, "Create manual answer packet").trigger(
      "click",
    );
    await flushPromises();

    expect(outgoingPacketValue(wrapper)).toContain("answer-sdp");
    expect(
      getButtonByText(wrapper, "Copy packet").attributes("disabled"),
    ).toBeUndefined();
  });

  it("answers a pasted offer packet from the lobby", async () => {
    const wrapper = mountView({ localOnly: true });
    await flushPromises();
    await wrapper.get(".kaigi-availability").get("button").trigger("click");
    await wrapper.get('textarea[name="kaigiIncomingPacket"]').setValue(
      stringifyKaigiSignalEnvelope(
        buildKaigiSignalEnvelope({
          kind: "offer",
          roomId: "kaigi.universal:kaigi-manualroom",
          participantId: "carol",
          participantName: "Carol",
          createdAtMs: Date.now(),
          description: { type: "offer", sdp: "manual-offer-sdp" },
        }),
      ),
    );

    await getButtonByText(wrapper, "Create manual answer packet").trigger(
      "click",
    );
    await flushPromises();

    expect(FakePeerConnection.instances.at(-1)?.remoteDescription).toEqual({
      type: "offer",
      sdp: "manual-offer-sdp",
    });
    expect(outgoingPacketValue(wrapper)).toContain(
      "kaigi.universal:kaigi-manualroom",
    );
    expect(wrapper.find(".kaigi-error").exists()).toBe(false);
  });

  it("auto-applies a polled participant answer after host meeting creation", async () => {
    pollKaigiMeetingSignalsMock.mockImplementation(
      async (input: { callId: string }) => ({
        items: [
          {
            entrypointHash: "0xanswer",
            callId: input.callId,
            participantId: "bob",
            participantName: "Bob",
            createdAtMs: 1_700_000_010_000,
            answerDescription: {
              type: "answer",
              sdp: "remote-answer-sdp",
            },
          },
        ],
        nextCursor: "signal-cursor-1",
      }),
    );

    const wrapper = mountView();

    await startMeeting(wrapper);

    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(1);
    expect(FakePeerConnection.instances[0]?.remoteDescription).toEqual({
      type: "answer",
      sdp: "remote-answer-sdp",
    });
    expect(wrapper.text()).toContain(
      "Participant answer detected and applied automatically.",
    );
    expect(wrapper.find(".kaigi-invite-card").exists()).toBe(false);
    expect(wrapper.get(".kaigi-remote-label").text()).toBe("Bob");
    expect(wrapper.get(".kaigi-stage-status").text()).toBe("Connected");
    expect(wrapper.get(".kaigi-self-view").classes()).toContain("is-pip");

    await getButtonByText(wrapper, "End meeting").trigger("click");
    await flushPromises();

    expect(endKaigiMeetingMock).toHaveBeenCalledWith(
      expect.objectContaining({
        chainId: TAIRA_CHAIN_ID,
        networkId: TAIRA_NETWORK_ID,
        hostAccountId: "alice@wonderland",
      }),
    );
    expect(endKaigiMeetingMock.mock.calls[0]?.[0]).not.toHaveProperty(
      "assetDefinitionId",
    );
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.text()).toContain("Meeting ended.");
    expect(wrapper.text()).toContain("Meeting end finalized in block 17");
  });

  it("checks for signals again on the bounded polling interval", async () => {
    vi.useFakeTimers();
    let signalPollCount = 0;
    pollKaigiMeetingSignalsMock.mockImplementation(
      async (input: { callId: string }) => {
        signalPollCount += 1;
        if (signalPollCount === 1) {
          return { items: [], nextCursor: "signal-cursor-1" };
        }
        return {
          items: [
            {
              entrypointHash: "0xanswer-2",
              callId: input.callId,
              participantId: "bob",
              participantName: "Bob",
              createdAtMs: 1_700_000_020_000,
              answerDescription: {
                type: "answer",
                sdp: "stream-answer-sdp",
              },
            },
          ],
        };
      },
    );
    const wrapper = mountView();

    await startMeeting(wrapper);

    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5_000);
    await flushPromises();

    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(2);
    expect(pollKaigiMeetingSignalsMock.mock.calls[1]?.[0]).toMatchObject({
      cursor: "signal-cursor-1",
    });
    expect(FakePeerConnection.instances[0]?.remoteDescription).toEqual({
      type: "answer",
      sdp: "stream-answer-sdp",
    });
    expect(wrapper.text()).toContain(
      "Participant answer detected and applied automatically.",
    );
  });

  it("polls periodically while the host context is active and stops after a wallet context change", async () => {
    vi.useFakeTimers();
    const wrapper = mountView();

    await startMeeting(wrapper);
    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(5_000);
    await flushPromises();
    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(2);

    const session = useSessionStore();
    session.$patch({
      accounts: [
        ...session.accounts,
        {
          displayName: "Bob",
          domain: "wonderland",
          accountId: "bob@wonderland",
          publicKeyHex: "ef".repeat(32),
          localOnly: false,
        },
      ],
      activeAccountId: "bob@wonderland",
    });
    await flushPromises();

    await vi.advanceTimersByTimeAsync(15_000);
    await flushPromises();
    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(2);
    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
  });

  it("retries bounded polling after a temporary signal read failure", async () => {
    vi.useFakeTimers();
    pollKaigiMeetingSignalsMock
      .mockRejectedValueOnce(new Error("temporary signal read failure"))
      .mockResolvedValue({ items: [] });
    const wrapper = mountView();

    await startMeeting(wrapper);
    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("Connection error");
    expect(wrapper.text()).not.toContain("temporary signal read failure");

    await vi.advanceTimersByTimeAsync(5_000);
    await flushPromises();
    expect(pollKaigiMeetingSignalsMock).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).not.toContain("Connection error");
  });

  it("restores the latest live host meeting from persisted state", async () => {
    const nowMs = Date.now();
    const secretId = "ab".repeat(16);
    kaigiVaultSecrets.set(secretId, {
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
      hostKaigiKeys: {
        publicKeyBase64Url: HOST_PUBLIC_KEY,
        privateKeyBase64Url: HOST_PRIVATE_KEY,
      },
    });
    localStorage.setItem(
      KAIGI_STORAGE_KEY,
      JSON.stringify({
        schema: KAIGI_STORAGE_SCHEMA,
        hostSessions: [
          {
            endpointScope: buildEndpointIdentityScope({
              toriiUrl: "http://localhost:8080",
              observedNetworkId: TAIRA_NETWORK_ID,
              observedNetworkPrefix: 369,
            }),
            accountId: "alice@wonderland",
            callId: "kaigi.universal:kaigi-testroom",
            meetingCode: "testroom",
            secretId,
            hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
            createdAtMs: nowMs,
            scheduledStartMs: nowMs + 60_000,
            expiresAtMs: nowMs + 24 * 60 * 60 * 1000,
            title: null,
            live: true,
          },
        ],
      }),
    );

    const wrapper = mountView();
    await flushPromises();

    expect(getKaigiCallMock).toHaveBeenCalledWith({
      toriiUrl: "http://localhost:8080",
      callId: "kaigi.universal:kaigi-testroom",
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
    });
    expect(wrapper.text()).toContain("Resumed active meeting link.");
    expect(wrapper.get(".kaigi-invite-card").text()).toContain(
      "Your meeting is ready",
    );
    expect(wrapper.get(".kaigi-stage-title").text()).toContain("Demo Call");
  });

  it("drops a persisted host meeting that can no longer be restored", async () => {
    const nowMs = Date.now();
    const secretId = "cd".repeat(16);
    kaigiVaultSecrets.set(secretId, {
      inviteSecretBase64Url: KAIGI_INVITE_SECRET,
      hostKaigiKeys: {
        publicKeyBase64Url: HOST_PUBLIC_KEY,
        privateKeyBase64Url: HOST_PRIVATE_KEY,
      },
    });
    localStorage.setItem(
      KAIGI_STORAGE_KEY,
      JSON.stringify({
        schema: KAIGI_STORAGE_SCHEMA,
        hostSessions: [
          {
            endpointScope: buildEndpointIdentityScope({
              toriiUrl: "http://localhost:8080",
              observedNetworkId: TAIRA_NETWORK_ID,
              observedNetworkPrefix: 369,
            }),
            accountId: "alice@wonderland",
            callId: "kaigi.universal:kaigi-testroom",
            meetingCode: "testroom",
            secretId,
            hostKaigiPublicKeyBase64Url: HOST_PUBLIC_KEY,
            createdAtMs: nowMs,
            scheduledStartMs: nowMs + 60_000,
            expiresAtMs: nowMs + 24 * 60 * 60 * 1000,
            title: null,
            live: true,
          },
        ],
      }),
    );
    vi.spyOn(
      FakePeerConnection.prototype,
      "setLocalDescription",
    ).mockRejectedValueOnce(new Error("stale offer"));

    const wrapper = mountView();
    await flushPromises();

    expect(wrapper.find(".kaigi-stage").exists()).toBe(false);
    expect(wrapper.text()).toContain("Meet with anyone");
    expect(pollKaigiMeetingSignalsMock).not.toHaveBeenCalled();
    expect(deleteKaigiHostSessionSecretMock).toHaveBeenCalled();
  });

  it("renders remote media when the browser emits streamless track events", async () => {
    FakePeerConnection.emitStreamlessTrackEvents = true;
    pollKaigiMeetingSignalsMock.mockImplementation(
      async (input: { callId: string }) => ({
        items: [
          {
            entrypointHash: "0xanswer",
            callId: input.callId,
            participantId: "bob",
            participantName: "Bob",
            createdAtMs: 1_700_000_010_000,
            answerDescription: {
              type: "answer",
              sdp: "remote-answer-sdp",
            },
          },
        ],
      }),
    );

    const wrapper = mountView();

    await startMeeting(wrapper);

    expect(FakePeerConnection.instances[0]?.connectionState).toBe("connected");
    expect(wrapper.find(".kaigi-remote-video.is-visible").exists()).toBe(true);
    expect(wrapper.find(".kaigi-remote-placeholder").exists()).toBe(false);
  });

  it("connects as soon as a manual answer packet is pasted", async () => {
    const wrapper = mountView({ kaigiSupported: false });
    await flushPromises();
    await wrapper.get(".kaigi-availability").get("button").trigger("click");
    await getButtonByText(wrapper, "Create manual offer packet").trigger(
      "click",
    );
    await flushPromises();

    const roomId = JSON.parse(outgoingPacketValue(wrapper)).roomId as string;
    readTextMock.mockResolvedValueOnce(buildAnswerPacket(roomId));

    await getButtonByText(wrapper, "Paste from clipboard").trigger("click");
    await flushPromises();

    expect(document.body.querySelector(".ui-dialog[open]")).toBeFalsy();
    expect(FakePeerConnection.instances[0]?.remoteDescription).toEqual({
      type: "answer",
      sdp: "manual-answer-sdp",
    });
    expect(wrapper.find(".kaigi-stage").exists()).toBe(true);
    expect(wrapper.get(".kaigi-remote-label").text()).toBe("Bob");
  });
});
