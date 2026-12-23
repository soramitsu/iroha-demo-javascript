export const GAME_SETTLEMENT_CAPTURE_SCHEMA: "iroha.wallet.game-settlement-capture.v1";
export const GAME_SETTLEMENT_FIXTURE_SCHEMA: "iroha.wallet.game-settlement-fixture.v1";
export const DEFAULT_GAME_SETTLEMENT_MANIFEST: string;
export const GAME_SETTLEMENT_PUBLIC_TRANSPORT_KEY_HEX: string;
export const GAME_SETTLEMENT_REQUEST_SEQUENCE: 2;
export const GAME_SETTLEMENT_DISPLAY_FIELD_KEYS: readonly [
  "session",
  "profile",
  "outcomeCommitment",
  "winners",
  "feePayer",
  "feeAsset",
  "maximumFee",
];

export type GameSettlementDisplayFieldKey =
  (typeof GAME_SETTLEMENT_DISPLAY_FIELD_KEYS)[number];

export interface GameSettlementCaptureFile {
  path: string;
  sha256: string;
  bytes?: number;
}

/** Fields shared by the evidence manifest and the committed fixture. */
export interface GameSettlementCaptureManifest {
  schema:
    | typeof GAME_SETTLEMENT_CAPTURE_SCHEMA
    | typeof GAME_SETTLEMENT_FIXTURE_SCHEMA;
  wireSource: "torii-wallet-egress";
  openFrame: GameSettlementCaptureFile;
  requestFrame: GameSettlementCaptureFile & { committed?: false };
  unsignedPayload: GameSettlementCaptureFile & {
    compression?: { format: "brotli"; [parameter: string]: unknown };
    decoded?: { path: string; bytes: number; sha256: string };
  };
  relayReceipt: GameSettlementCaptureFile;
  payloadHashHex: string;
  networkPrefix: number;
  networkId: string;
  authority: string;
  wrongAuthority: string;
  wrongNetworkId: string;
  displayFields: Record<
    GameSettlementDisplayFieldKey,
    { label: string; value: string }
  >;
  publicTestVectors?: Record<string, string>;
  provenance?: Record<string, unknown>;
  [field: string]: unknown;
}

export interface GameSettlementCapture {
  manifestFile: string;
  manifest: GameSettlementCaptureManifest;
  relayReceipt: {
    validator_source: string;
    relayed: Record<string, string>;
    [field: string]: unknown;
  };
  open: Buffer;
  payload: Buffer;
  /** Captured Torii egress bytes, or null when the gate must derive them. */
  requestFrame: Buffer | null;
  requestFrameBytes: number;
  requestFrameSha256: string;
  walletTransportPrivateKeyHex: string;
  /** Null for v1 captures, which predate ML-KEM-768 Connect sessions. */
  connectSession: GameSettlementConnectSession | null;
}

/** What an app holds after a wallet approves: enough to derive both keys. */
export interface GameSettlementConnectSession {
  appPrivateKeyHex: string;
  walletCiphertextHex: string;
}

/** The subset of `src/utils/soraswapConnectWire.ts` the gate calls. */
export type GameSettlementWireModule = Pick<
  typeof import("../src/utils/soraswapConnectWire"),
  | "decodeConnectFrame"
  | "readIrohaConnectRelayFrame"
  | "deriveConnectDirectionKeys"
  | "encryptConnectEnvelope"
  | "encodeCiphertextConnectFrame"
  | "decryptConnectEnvelope"
  | "hexToBytes"
>;

/**
 * The production reviewer: `reviewConnectTransactionWithSdk` from
 * electron/connectTransactionReviewWorkerCore.ts (the SDK's
 * `reviewTransactionPayload`), or a stand-in with its input and review shape.
 */
export interface GameSettlementReviewerModule {
  reviewConnectTransactionPayload(input: {
    payloadBytes: Uint8Array;
    expectedAuthority: string;
    expectedNetworkId: string;
  }): { review: unknown };
}

export interface GameSettlementReviewUiModule {
  isConnectTransactionReview(value: unknown): boolean;
}

export type GameSettlementCheckResult =
  | { passed: true }
  | { passed: false; message: string };

export interface GameSettlementQualification {
  passed: boolean;
  results: Record<string, GameSettlementCheckResult>;
  artifacts: {
    requestFrame: Buffer | null;
    decryptedPayload: Buffer | null;
    boundaryCases: Record<string, unknown>;
  };
}

export function loadGameSettlementCapture(
  manifestFile?: string,
): GameSettlementCapture;

export function deriveRelayedSettlementRequestFrame(
  wire: GameSettlementWireModule,
  input: {
    open: Uint8Array;
    payload: Uint8Array;
    connectSession: GameSettlementConnectSession | null;
    sequence?: number;
  },
): Uint8Array;

export function decryptRelayedSettlementRequestFrame(
  wire: GameSettlementWireModule,
  input: {
    open: Uint8Array;
    frame: Uint8Array;
    connectSession: GameSettlementConnectSession | null;
  },
): Buffer;

export function qualifyGameSettlementReview(input: {
  capture: GameSettlementCapture;
  wire: GameSettlementWireModule;
  reviewer: GameSettlementReviewerModule;
  ui: GameSettlementReviewUiModule;
  /** electron/irohaConnectBoundary.ts; enables the boundary-level cases. */
  boundaryModule?: unknown;
  /** @iroha/iroha-js/connect-browser (session preview and NetworkId). */
  connect?: unknown;
  /** @noble/curves ed25519. */
  ed25519?: unknown;
}): Promise<GameSettlementQualification>;

export const GAME_SETTLEMENT_FIXTURE_CHAIN_ID: string;
export const GAME_SETTLEMENT_FIXTURE_TORII_URL: string;

export function exerciseSettlementThroughWalletBoundary(input: {
  wire: unknown;
  reviewer: GameSettlementReviewerModule;
  boundaryModule: unknown;
  connect: unknown;
  ed25519: unknown;
  manifest: Record<string, unknown>;
  payload: Uint8Array;
  context?: Record<string, unknown>;
  decision?: "approve" | "reject";
  frameBytesOverride?: Uint8Array | null;
}): Promise<{
  frameBytes: number;
  admitted: boolean | null;
  refusal: string | null;
  review: unknown;
  response: Record<string, unknown> | null;
  signedMessageHex: string | null;
  signatureVerifies: boolean | null;
  transactionConfirmations: number;
}>;
