import { requireClipboardText } from "./clipboard";
import { fetchRegisteredAccountSigningKey } from "./accountSigningKeyLookup";
import { requireSameIrohaConnectWalletContext } from "./irohaConnectBoundary";
import {
  signConnectRawRequestV1,
  walletOffchainSigningPublicKeyHexV1,
  type RegisteredAccountSigningKey,
} from "./offchainSigningKey";
import { parseIrohaConnectDeepLink } from "./deepLink";
import {
  IROHA_CONNECT_TAKE_DEEP_LINK_CHANNEL,
  IROHA_CONNECT_DEEP_LINK_AVAILABLE_CHANNEL,
  IROHA_CONNECT_DEEP_LINK_DOM_EVENT,
} from "./irohaConnectDeepLinkChannels";
import type { OfflineBridge } from "../src/types/offline";
import {
  createOfflineWalletReadClient,
  readOfflineWalletOriginal,
} from "./offlineWalletRead";
import { readSccpSnapshot } from "./sccpRead";
import type { SccpBridge } from "../src/types/sccp";
import { resolveWalletSigningCapabilities } from "./walletSigningCapabilities";
import type { WalletSigningContext } from "../src/types/iroha";
import { BackupReviewBoundary } from "./backupReview";
import type {
  BackupBridge,
  EncryptedBackupExportResult,
} from "../src/types/backup";
import {
  readAccountActivity,
  projectTransactionDetail,
} from "./accountActivity";
import type { ActivityBridge } from "../src/types/activity";
import { appearanceBridge } from "./appearancePreload";
import type { AppearanceBridge } from "../src/types/appearance";
import { contextBridge, ipcRenderer } from "electron";
import {
  AssetTransferReviewBoundary,
  AssetTransferRejectedError,
} from "./assetTransferReview";
import type {
  AssetTransferContext,
  PendingAssetTransfer,
  PrepareAssetTransferInput,
  PreparedAssetTransfer,
  ConfirmAssetTransferInput,
  AssetTransferConfirmation,
  CancelAssetTransferInput,
} from "../src/types/assetTransfer";
import {
  assembleSoracloudHfSharedLeaseJoinRequest,
  buildSoracloudHfSharedLeaseJoinDraft,
  LocalSigningContext,
  NetworkId,
  ToriiClient,
  buildCreateKaigiInstruction,
  buildEndKaigiInstruction,
  buildJoinKaigiInstruction,
  buildRegisterAccountInstruction,
  buildTransferAssetInstruction,
  encodeAssetDefinitionIdNoritoValue,
  encodeQuantityNoritoValue,
  hashSignedTransaction,
  inspectSubscriptionTriggerAction,
  noritoDecodeInstruction,
  normalizeAssetDefinitionId,
  normalizeAssetHoldingId,
  signQuotedTransactionPayload,
  type KaigiCallView,
  type Page,
  type ToriiAccountAssetRow,
  type ToriiTransactionRow,
} from "@iroha/iroha-js";
import { buildCanonicalJsonRequest } from "@iroha/iroha-js/canonical-request";
import {
  generateKeyPair as generateSdkKeyPair,
  normalizeCryptoAlgorithm,
  publicKeyFromPrivate,
  publicKeyMultihash,
  sign,
  supportedCryptoAlgorithms,
} from "@iroha/iroha-js/crypto";
import {
  DEFAULT_SIGNING_ALGORITHM,
  signingAlgorithmLabel,
} from "../src/utils/signingAlgorithms";
import {
  mnemonicToPrivateKeyHex,
  normalizeMnemonicPhrase,
} from "../src/utils/mnemonic";
import {
  normalizeBaseUrl,
  assertExplorerAccountQrMatchesRequestedAccount,
  parseNexusLifecycleJson,
  normalizePublicLaneRewardsPayload,
  normalizePublicLaneStakePayload,
  normalizePublicLaneValidatorsPayload,
  readApiErrorDetail,
  type ExplorerAccountQrResponse,
  type NexusLifecycleView,
  type PublicLaneRewardsResponseView,
  type PublicLaneStakeResponseView,
  type PublicLaneValidatorsResponseView,
} from "./preload-utils";
import {
  extractGovernanceStats,
  extractRuntimeStatsFromExplorerMetrics,
  normalizeExplorerAssetDefinitionEconometricsPayload,
  normalizeExplorerAssetDefinitionSnapshotPayload,
} from "./networkStats";
import { buildAssetHoldingIdLiteral } from "../src/utils/assetId";
import {
  buildSoraCloudHfLeaseStatusQuery,
  normalizeSoraCloudHfLeaseSelector,
  normalizeSoraCloudHfLeaseStatusPayload,
} from "../src/utils/soracloud";
import type {
  AccountAddressView,
  NetworkStatsResponse,
  RecoveryAccountInput,
  SoraCloudHfLeaseStatusResponseView,
  SoraCloudStorageClassView,
} from "../src/types/iroha";
import {
  readTransactionFee,
  type TransactionFeeLike,
} from "../src/utils/transactionFee";
import {
  extractExplorerTransactionRejectionReason,
  assertFinalizedTransactionEvidence,
  parseGlobalPipelineStatus,
  waitForFinalizedTransaction,
  type TransactionFinalityProof,
} from "./transactionFinality";
import { nodeFetch } from "./nodeFetch";
import {
  fetchCanonicalExplorerJson,
  type CanonicalExplorerReadAuth,
} from "./canonicalExplorerRead";
import {
  ENDPOINT_IDENTITY_TIMEOUT_MS,
  assertEndpointFeatureOperationSupported,
  assertEndpointFeatureSupported,
  assertEndpointWriteAuthorized,
  inspectEndpoint as inspectEndpointIdentity,
} from "./endpointInspector";
import type {
  EndpointFeature,
  EndpointInspection,
  EndpointNetworkContext,
} from "../src/types/endpointInspection";
import { createOffThreadConnectTransactionReviewer } from "./connectTransactionReviewClient";
import {
  IROHA_CONNECT_CONFIRMATION_CHANNEL,
  IrohaConnectBoundary,
  type IrohaConnectProcessedFrame,
  type IrohaConnectWalletContext,
} from "./irohaConnectBoundary";
import { SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL } from "./soraCloudLeaseJoinBoundary";
import {
  deriveAccountAddressView,
  normalizeCanonicalAccountIdLiteral,
} from "./accountAddress";
import {
  buildCanonicalInstructionFeeQuoteRequest,
  resolveCanonicalInstructionWireInput,
} from "./transactionFeeQuote";
import {
  decryptKaigiPayload,
  decryptKaigiPayloadWithSecret,
  encryptKaigiPayload,
  encryptKaigiPayloadWithSecret,
  generateKaigiX25519KeyPair,
  KAIGI_SEALED_BOX_SCHEMA,
  KAIGI_SECRET_BOX_SCHEMA,
  type KaigiSealedBox,
  type KaigiSecretBox,
  type KaigiX25519KeyPair,
} from "./kaigiCrypto";
import {
  requireKaigiCallId,
  requireKaigiInviteSecretBase64Url,
} from "../src/utils/kaigiInvite";
import { installGlobalIrohaJsNativeBinding } from "./irohaJsNativeDir";
import {
  parseRetryAfterMs,
  withBoundedHttpGetFetchRetry,
  withBoundedHttpGetRetry,
} from "./httpReadRetry";
import {
  runLocalVpnRepair,
  runVpnConnectAfterProfileCheck,
  runVpnDisconnectWithLocalFallback,
} from "./vpnPreloadGuard";
import {
  ACCOUNT_ASSETS_MAX_BYTES,
  validateAccountAssetsPage,
} from "./accountAssets";
import { normalizeCanonicalAssetDefinitionId } from "./assetDefinitionId";
import { parseCanonicalQuantity } from "../src/utils/quantity";
import {
  parseGovernanceCapabilitiesV1,
  type GovernanceCapabilitiesV1,
} from "./governanceCapabilities";
import {
  classifySubscriptionStateConfirmation,
  decodeSubscriptionActionMutationDraft,
  decodeSubscriptionCreateMutationDraft,
  subscriptionPlanSnapshotsMatch,
  subscriptionStateSnapshotsMatch,
  type SubscriptionActionDraftName,
  type SubscriptionActionMutationDraft,
  type SubscriptionCancelMode,
  type SubscriptionCreateMutationDraft,
  type SubscriptionStateDraft,
} from "./subscriptionMutationDraft";
import {
  decodeSubscriptionListItemResponse,
  decodeSubscriptionListResponse,
  decodeSubscriptionPlanListResponse,
  normalizeCanonicalSubscriptionId,
} from "./subscriptionResponses";

installGlobalIrohaJsNativeBinding(import.meta.url);

type ToriiConfig = {
  toriiUrl: string;
};

type SigningAlgorithmOption = {
  id: string;
  label: string;
  isDefault: boolean;
};
const trimString = (value: unknown): string => String(value ?? "").trim();
const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const requirePositiveCanonicalQuantity = (value: unknown): string => {
  if (typeof value !== "string") {
    throw new Error("quantity must be an exact canonical Quantity string.");
  }
  let quantity;
  try {
    quantity = parseCanonicalQuantity(value);
  } catch {
    throw new Error("quantity must be an exact canonical Quantity string.");
  }
  if (quantity.mantissa <= 0n) {
    throw new Error("quantity must be greater than zero.");
  }
  return quantity.literal;
};

const isSecureVaultAvailable = async (): Promise<boolean> =>
  Boolean(await ipcRenderer.invoke("vault:isAvailable"));

const storeAccountSecretInVault = async (input: {
  accountId: string;
  privateKeyHex: string;
  signingAlgorithm?: string;
}): Promise<void> => {
  await ipcRenderer.invoke("vault:storeAccountSecret", input);
};

type AccountSecretMaterial = {
  privateKeyHex: string;
  signingAlgorithm: string;
};

type KaigiHostSessionSecretMaterial = {
  inviteSecretBase64Url: string;
  hostKaigiKeys: KaigiSignalKeyPair;
};

const getAccountSecretMaterialFromVault = async (
  accountId: string,
): Promise<AccountSecretMaterial | null> =>
  (await ipcRenderer.invoke("vault:getAccountSecretMaterial", {
    accountId,
  })) as AccountSecretMaterial | null;

const listAccountSecretFlagsFromVault = async (
  accountIds: string[],
): Promise<Record<string, boolean>> =>
  (await ipcRenderer.invoke("vault:listAccountSecretFlags", {
    accountIds,
  })) as Record<string, boolean>;

const storeKaigiHostSessionSecretInVault = async (input: {
  secretId: string;
  material: KaigiHostSessionSecretMaterial;
}): Promise<void> => {
  await ipcRenderer.invoke("vault:storeKaigiHostSessionSecret", input);
};

const getKaigiHostSessionSecretFromVault = async (
  secretId: string,
): Promise<KaigiHostSessionSecretMaterial | null> =>
  (await ipcRenderer.invoke("vault:getKaigiHostSessionSecret", {
    secretId,
  })) as KaigiHostSessionSecretMaterial | null;

const deleteKaigiHostSessionSecretFromVault = async (
  secretId: string,
): Promise<void> => {
  await ipcRenderer.invoke("vault:deleteKaigiHostSessionSecret", {
    secretId,
  });
};

type HealthResponse = Awaited<ReturnType<ToriiClient["getHealth"]>> | null;
type RegisterAccountInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  domainId: string;
  metadata?: Record<string, unknown>;
  authorityAccountId: string;
};

type ResolveAccountAliasInput = {
  toriiUrl: string;
  alias: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
};

type AccountAliasResolutionResponse = {
  alias: string;
  accountId: string;
  resolved: boolean;
  source?: string;
};

type ExplorerMetricsResponse = Awaited<
  ReturnType<ToriiClient["getExplorerMetrics"]>
>;

type VpnAvailabilityResponse = {
  platformSupported: boolean;
  helperManaged: boolean;
  helperReady: boolean;
  serverReachable: boolean;
  profileAvailable: boolean;
  actionsEnabled: boolean;
  status: "ready" | "unsupported" | "unavailable" | "error";
  message: string;
  helperVersion: string;
  platform: string;
  controllerInstalled: boolean;
  controllerVersion: string | null;
  controllerKind: string | null;
  controllerPath: string | null;
  repairRequired: boolean;
  systemTunnelConfigured: boolean;
  systemTunnelActive: boolean;
  systemTunnelKind: string | null;
  systemTunnelInterface: string | null;
  systemTunnelService: string | null;
};

type VpnProfileResponse = Awaited<ReturnType<ToriiClient["getVpnProfile"]>>;

type VpnStatusResponse = {
  state:
    | "idle"
    | "connecting"
    | "connected"
    | "disconnecting"
    | "reconciling"
    | "remote-delete-pending"
    | "repair-needed"
    | "error";
  sessionId: string | null;
  exitClass: "standard" | "low-latency" | "high-security" | null;
  relayEndpoint: string | null;
  connectedAtMs: number | null;
  expiresAtMs: number | null;
  durationMs: number;
  bytesIn: number;
  bytesOut: number;
  routePushes: string[];
  excludedRoutes: string[];
  dnsServers: string[];
  tunnelAddresses: string[];
  mtuBytes: number;
  helperStatus: string;
  controllerInstalled: boolean;
  controllerVersion: string | null;
  controllerKind: string | null;
  reconcileState: string | null;
  repairRequired: boolean;
  remoteSessionActive: boolean;
  systemTunnelActive: boolean;
  systemTunnelKind: string | null;
  systemTunnelInterface: string | null;
  systemTunnelService: string | null;
  errorMessage: string | null;
  lastReceipt: VpnReceiptResponse | null;
};

type VpnReceiptResponse = {
  sessionId: string;
  accountId: string;
  exitClass: "standard" | "low-latency" | "high-security";
  relayEndpoint: string;
  meterFamily: string;
  connectedAtMs: number;
  disconnectedAtMs: number;
  durationMs: number;
  bytesIn: number;
  bytesOut: number;
  status:
    | "disconnected"
    | "expired"
    | "replaced"
    | "settlement_pending"
    | "settled";
  receiptSource: "torii" | "relay" | "wsv";
  quoteId: string;
  paymentTxHash: string;
  feeAssetId: string;
  escrowAccountId: string;
  operatorAccountId: string;
  leaseFee: string;
  earnedFee: string;
  refundedFee: string;
  leaseIdHex: string;
  settleLeaseInstruction: {
    wireId: string;
    payloadHex: string;
  } | null;
};

type AssetsResponse = Page<ToriiAccountAssetRow>;
type TransactionsResponse = Page<ToriiTransactionRow>;

type KaigiSignalKeyPair = KaigiX25519KeyPair;
type KaigiMeetingPrivacy = "transparent";
type KaigiPeerIdentityReveal = "RevealAfterJoin";
type KaigiOfferDescription = {
  type: "offer";
  sdp: string;
};
type KaigiAnswerDescription = {
  type: "answer";
  sdp: string;
};

type KaigiCreateMeetingInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  hostAccountId: string;
  callId: string;
  title?: string;
  scheduledStartMs: number;
  meetingCode: string;
  inviteSecretBase64Url: string;
  hostDisplayName: string;
  hostParticipantId: string;
  hostKaigiPublicKeyBase64Url: string;
  offerDescription: KaigiOfferDescription;
};

type KaigiJoinMeetingInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  participantAccountId: string;
  callId: string;
  inviteSecretBase64Url: string;
  participantId: string;
  participantName: string;
  answerDescription: KaigiAnswerDescription;
};

type KaigiGetMeetingInput = {
  toriiUrl: string;
  callId: string;
  inviteSecretBase64Url: string;
};

type KaigiPollMeetingSignalsInput = {
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  callId: string;
  hostKaigiKeys: KaigiSignalKeyPair;
  afterTimestampMs?: number;
  limit?: number;
  cursor?: string;
};

type KaigiEndMeetingInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  hostAccountId: string;
  callId: string;
  endedAtMs?: number;
};

type KaigiMeetingSignalRecord = {
  entrypointHash: string;
  authority?: string;
  timestampMs?: number;
  callId: string;
  participantAccountId?: string;
  participantId: string;
  participantName: string;
  walletIdentity?: string;
  roomId?: string;
  createdAtMs: number;
  answerDescription: KaigiAnswerDescription;
};

type KaigiMeetingSignalsPage = {
  items: KaigiMeetingSignalRecord[];
  nextCursor?: string;
};

type KaigiMeetingView = {
  callId: string;
  meetingCode: string;
  title?: string;
  hostAccountId?: string;
  hostDisplayName?: string;
  hostParticipantId?: string;
  hostKaigiPublicKeyBase64Url: string;
  scheduledStartMs: number;
  expiresAtMs: number;
  createdAtMs: number;
  live: boolean;
  ended: boolean;
  endedAtMs?: number;
  privacyMode: KaigiMeetingPrivacy;
  peerIdentityReveal: KaigiPeerIdentityReveal;
  rosterRootHex: string;
  offerDescription: KaigiOfferDescription;
};

type NexusPublicLaneBaseInput = {
  toriiUrl: string;
  laneId: number;
};

type NexusPublicLaneStakeInput = NexusPublicLaneBaseInput & {
  validator?: string;
};

type NexusPublicLaneRewardsInput = NexusPublicLaneBaseInput & {
  account: string;
  assetHoldingId?: string;
  uptoEpoch?: number;
};

type BondPublicLaneStakeInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  laneId: number;
  stakeAccountId: string;
  validator: string;
  amount: string;
};

type RegisterPublicLaneValidatorInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  laneId: number;
  validatorAccountId: string;
  stakeAccountId?: string;
  peerId: string;
  selfStake: string;
  metadata?: Record<string, unknown>;
};

type FinalizePublicLaneUnbondInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  laneId: number;
  stakeAccountId: string;
  validator: string;
  requestId: string;
};

type ClaimPublicLaneRewardsInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  laneId: number;
  stakeAccountId: string;
};

type AuthenticatedAccountReadInput = {
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
};

type AccountAssetsInput = AuthenticatedAccountReadInput & {
  assetDefinitionId?: string;
  limit?: number;
  cursor?: string;
};

type AccountTransactionsInput = AuthenticatedAccountReadInput & {
  limit?: number;
  cursor?: string;
};

type VpnAvailabilityInput = {
  toriiUrl: string;
};

type VpnConnectInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  accountId: string;
  networkPrefix: number;
  exitClass: "standard" | "low-latency" | "high-security";
};

type VpnDisconnectInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  accountId: string;
  networkPrefix: number;
};

type VpnStatusInput = Partial<VpnDisconnectInput>;

type SubscriptionStatusView =
  | "active"
  | "paused"
  | "past_due"
  | "canceled"
  | "suspended";

type SubscriptionPlanListResponseView = {
  items: Array<{
    plan_id: string;
    plan: Record<string, unknown>;
  }>;
  total: number;
};

type SubscriptionListItemView = {
  subscription_id: string;
  subscription: Record<string, unknown>;
  invoice: Record<string, unknown> | null;
  plan: Record<string, unknown> | null;
};

type SubscriptionListResponseView = {
  items: SubscriptionListItemView[];
  total: number;
};

type TransactionFeeView = TransactionFeeLike;

type TransactionSubmissionResultView = {
  hash: string;
  fee?: TransactionFeeView | null;
  finality: TransactionFinalityProof;
};

type SubscriptionMutationActionView = "create" | SubscriptionActionDraftName;

type SubscriptionActionResponseView = {
  ok: boolean;
  action: SubscriptionMutationActionView;
  subscription_id: string;
  tx_hash_hex: string;
  finality: TransactionFinalityProof;
  state_status: "confirmed" | "advanced" | "indexing";
  reconciliation_message?: string;
  fee?: TransactionFeeView | null;
  billing_trigger_id?: string;
  usage_trigger_id?: string | null;
  first_charge_ms?: number;
};

type SubscriptionListPlansInput = {
  toriiUrl: string;
  provider?: string;
  limit?: number;
  offset?: number;
};

type SubscriptionListInput = {
  toriiUrl: string;
  ownedBy?: string;
  provider?: string;
  status?: SubscriptionStatusView;
  limit?: number;
  offset?: number;
};

type SubscriptionGetInput = {
  toriiUrl: string;
  subscriptionId: string;
};

type SubscriptionCreateInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  subscriptionId: string;
  planId: string;
  firstChargeMs?: number;
};

type SubscriptionActionInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  subscriptionId: string;
  chargeAtMs?: number;
  cancelMode?: SubscriptionCancelMode;
};

type SubscriptionReconcileInput = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  subscriptionId: string;
  action: SubscriptionMutationActionView;
  transactionHash: string;
};

type PendingSubscriptionReconciliation = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  subscriptionId: string;
  action: SubscriptionMutationActionView;
  transactionHash: string;
  expected: SubscriptionStateDraft;
  plan: Record<string, unknown> | null;
  receipt: SubscriptionActionResponseView;
};

const pendingSubscriptionReconciliations = new Map<
  string,
  PendingSubscriptionReconciliation
>();
const inFlightSubscriptionMutations = new Set<string>();

const subscriptionMutationScopeKey = (input: {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  subscriptionId: string;
}) =>
  [
    normalizeBaseUrl(input.toriiUrl),
    input.chainId,
    input.networkId,
    String(input.networkPrefix),
    input.accountId,
    input.subscriptionId,
  ].join("\u001f");

type SoraCloudHfLeaseStatusInput = {
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  repoId: string;
  revision: string;
  storageClass: SoraCloudStorageClassView;
  leaseTermMs: number;
};

type SoraCloudHfLeaseJoinInput = SoraCloudHfLeaseStatusInput & {
  chainId: string;
  serviceName: string;
  apartmentName: string | null;
  leaseAssetDefinitionId: string;
  baseFee: string;
};

type SoraCloudHfLeaseLeaveInput = SoraCloudHfLeaseStatusInput & {
  chainId: string;
  serviceName: string | null;
  apartmentName: string | null;
};

type SoraCloudHfLeaseRenewInput = SoraCloudHfLeaseJoinInput;

const RENDERER_WALLET_SIGNING_FIELDS = new Set([
  "privateKeyHex",
  "privateKey",
  "private_key",
  "private_key_hex",
  "authorityPrivateKeyHex",
  "authority_private_key_hex",
  "signingAlgorithm",
  "authoritySigningAlgorithm",
  "seedHex",
  "seed",
  "mnemonic",
  "recoveryPhrase",
  "secretKey",
]);

const assertNoRendererWalletSigningFields = (
  input: unknown,
  label: string,
): void => {
  if (!isPlainRecord(input)) {
    throw new Error(`${label} input must be an object.`);
  }
  const forbidden = Object.keys(input).find((field) =>
    RENDERER_WALLET_SIGNING_FIELDS.has(field),
  );
  if (forbidden) {
    throw new Error(
      `${label} signing material must be resolved from the Electron secure vault by account ID.`,
    );
  }
};

const assertNoRendererSoraCloudSecrets = (input: unknown) => {
  assertNoRendererWalletSigningFields(input, "SoraCloud bridge");
  const record = input as Record<string, unknown>;
  const forbidden = ["apiToken", "api_token"].find((field) =>
    Object.prototype.hasOwnProperty.call(record, field),
  );
  if (forbidden) {
    throw new Error(
      "SoraCloud secrets must come from the Electron secure vault.",
    );
  }
};

const assertExactSoraCloudInputKeys: (
  input: unknown,
  expected: readonly string[],
  label: string,
) => asserts input is Record<string, unknown> = (
  input: unknown,
  expected: readonly string[],
  label: string,
) => {
  assertNoRendererSoraCloudSecrets(input);
  const record = input as Record<string, unknown>;
  const allowed = new Set(expected);
  const missing = expected.filter(
    (field) => !Object.prototype.hasOwnProperty.call(record, field),
  );
  const unexpected = Object.keys(record).filter((field) => !allowed.has(field));
  if (missing.length || unexpected.length) {
    throw new Error(
      `${label} has invalid fields (${[
        missing.length ? `missing ${missing.join(", ")}` : "",
        unexpected.length ? `unexpected ${unexpected.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join("; ")}).`,
    );
  }
};

const SORACLOUD_HF_LEASE_TYPED_CODEC_ERROR =
  "The installed @iroha/iroha-js release has no typed HF lease leave/renew provenance and instruction codecs.";

type IrohaBridge = OfflineBridge &
  AppearanceBridge &
  SccpBridge &
  ActivityBridge &
  BackupBridge & {
    saveAccountQr(input: {
      svg: string;
    }): Promise<{ status: "saved" | "cancelled" }>;
    ping(config: ToriiConfig): Promise<HealthResponse>;
    inspectEndpoint(
      config: EndpointNetworkContext,
    ): Promise<EndpointInspection>;
    getWalletSigningAlgorithms(
      config: WalletSigningContext,
    ): Promise<SigningAlgorithmOption[]>;
    deriveAccountFromRecoveryPhrase(
      input: RecoveryAccountInput,
    ): AccountAddressView;
    storeAccountFromRecoveryPhrase(
      input: RecoveryAccountInput,
    ): Promise<AccountAddressView>;
    generateKaigiSignalKeyPair(): KaigiSignalKeyPair;
    isSecureVaultAvailable(): Promise<boolean>;
    storeKaigiHostSessionSecret(input: {
      secretId: string;
      material: KaigiHostSessionSecretMaterial;
    }): Promise<void>;
    getKaigiHostSessionSecret(input: {
      secretId: string;
    }): Promise<KaigiHostSessionSecretMaterial | null>;
    deleteKaigiHostSessionSecret(input: { secretId: string }): Promise<void>;
    listAccountSecretFlags(input: {
      accountIds: string[];
    }): Promise<Record<string, boolean>>;
    copyTextToClipboard(input: { text: string }): Promise<void>;
    deriveAccountAddress(input: {
      publicKeyHex: string;
      networkPrefix?: number;
      signingAlgorithm?: string;
    }): {
      accountId: string;
      publicKeyHex: string;
      signingAlgorithm: string;
    };
    normalizeAccountId(input: {
      accountId: string;
      networkPrefix: number;
    }): string;
    resolveAccountAlias(
      input: ResolveAccountAliasInput,
    ): Promise<AccountAliasResolutionResponse>;
    registerAccount(
      input: RegisterAccountInput,
    ): Promise<TransactionSubmissionResultView>;
    getPendingAssetTransfer(
      context: AssetTransferContext,
    ): Promise<PendingAssetTransfer | null>;
    prepareAssetTransfer(
      input: PrepareAssetTransferInput,
    ): Promise<PreparedAssetTransfer>;
    confirmAssetTransfer(
      input: ConfirmAssetTransferInput,
    ): Promise<AssetTransferConfirmation>;
    cancelAssetTransfer(input: CancelAssetTransferInput): void;
    confirmEndpointIdentity(toriiUrl: string, networkId: string): Promise<void>;
    setIrohaConnectContext(input: IrohaConnectWalletContext): void;
    resetIrohaConnectBoundary(): void;
    prepareIrohaConnectSession(
      input: Parameters<IrohaConnectBoundary["prepareSession"]>[0],
    ): ReturnType<IrohaConnectBoundary["prepareSession"]>;
    approveIrohaConnectSession(
      input: Parameters<IrohaConnectBoundary["approveSession"]>[0],
    ): ReturnType<IrohaConnectBoundary["approveSession"]>;
    processIrohaConnectFrame(input: {
      sessionToken: string;
      frameBase64: string;
    }): Promise<IrohaConnectProcessedFrame>;
    takePendingIrohaConnectDeepLink(): Promise<string | null>;
    approveIrohaConnectRequest(
      input: Parameters<IrohaConnectBoundary["approveRequest"]>[0],
    ): ReturnType<IrohaConnectBoundary["approveRequest"]>;
    rejectIrohaConnectRequest(
      input: Parameters<IrohaConnectBoundary["rejectRequest"]>[0],
    ): ReturnType<IrohaConnectBoundary["rejectRequest"]>;
    closeIrohaConnectSession(input: { sessionToken: string }): void;
    fetchAccountAssets(input: AccountAssetsInput): Promise<AssetsResponse>;
    fetchAccountTransactions(
      input: AccountTransactionsInput,
    ): Promise<TransactionsResponse>;
    getGovernanceCapabilities(input: {
      toriiUrl: string;
      networkId: string;
      networkPrefix: number;
      accountId: string;
    }): Promise<GovernanceCapabilitiesV1>;
    getExplorerMetrics(
      input: AuthenticatedAccountReadInput,
    ): Promise<ExplorerMetricsResponse | null>;
    getNetworkStats(
      input: AuthenticatedAccountReadInput & {
        assetDefinitionId: string;
      },
    ): Promise<NetworkStatsResponse>;
    getExplorerAccountQr(input: {
      toriiUrl: string;
      accountId: string;
    }): Promise<ExplorerAccountQrResponse>;
    getVpnAvailability(
      input: VpnAvailabilityInput,
    ): Promise<VpnAvailabilityResponse>;
    getVpnProfile(input: VpnAvailabilityInput): Promise<VpnProfileResponse>;
    getVpnStatus(input?: VpnStatusInput): Promise<VpnStatusResponse>;
    connectVpn(input: VpnConnectInput): Promise<VpnStatusResponse>;
    disconnectVpn(input?: VpnDisconnectInput): Promise<VpnStatusResponse>;
    repairVpn(): Promise<VpnStatusResponse>;
    listVpnReceipts(input?: VpnStatusInput): Promise<VpnReceiptResponse[]>;
    createKaigiMeeting(
      input: KaigiCreateMeetingInput,
    ): Promise<TransactionSubmissionResultView>;
    getKaigiCall(input: KaigiGetMeetingInput): Promise<KaigiMeetingView>;
    joinKaigiMeeting(
      input: KaigiJoinMeetingInput,
    ): Promise<TransactionSubmissionResultView>;
    pollKaigiMeetingSignals(
      input: KaigiPollMeetingSignalsInput,
    ): Promise<KaigiMeetingSignalsPage>;
    endKaigiMeeting(
      input: KaigiEndMeetingInput,
    ): Promise<TransactionSubmissionResultView>;
    getNexusLifecycle(config: ToriiConfig): Promise<NexusLifecycleView>;
    getNexusPublicLaneValidators(
      input: NexusPublicLaneBaseInput,
    ): Promise<PublicLaneValidatorsResponseView>;
    getNexusPublicLaneStake(
      input: NexusPublicLaneStakeInput,
    ): Promise<PublicLaneStakeResponseView>;
    getNexusPublicLaneRewards(
      input: NexusPublicLaneRewardsInput,
    ): Promise<PublicLaneRewardsResponseView>;
    listSubscriptionPlans(
      input: SubscriptionListPlansInput,
    ): Promise<SubscriptionPlanListResponseView>;
    listSubscriptions(
      input: SubscriptionListInput,
    ): Promise<SubscriptionListResponseView>;
    getSubscription(
      input: SubscriptionGetInput,
    ): Promise<SubscriptionListItemView>;
    createSubscription(
      input: SubscriptionCreateInput,
    ): Promise<SubscriptionActionResponseView>;
    pauseSubscription(
      input: SubscriptionActionInput,
    ): Promise<SubscriptionActionResponseView>;
    resumeSubscription(
      input: SubscriptionActionInput,
    ): Promise<SubscriptionActionResponseView>;
    cancelSubscription(
      input: SubscriptionActionInput,
    ): Promise<SubscriptionActionResponseView>;
    keepSubscription(
      input: SubscriptionActionInput,
    ): Promise<SubscriptionActionResponseView>;
    chargeSubscriptionNow(
      input: SubscriptionActionInput,
    ): Promise<SubscriptionActionResponseView>;
    reconcileSubscriptionMutation(
      input: SubscriptionReconcileInput,
    ): Promise<SubscriptionActionResponseView>;
    getSoraCloudHfLeaseStatus(
      input: SoraCloudHfLeaseStatusInput,
    ): Promise<SoraCloudHfLeaseStatusResponseView>;
    joinSoraCloudHfLease(
      input: SoraCloudHfLeaseJoinInput,
    ): Promise<TransactionSubmissionResultView>;
    leaveSoraCloudHfLease(
      input: SoraCloudHfLeaseLeaveInput,
    ): Promise<TransactionSubmissionResultView>;
    renewSoraCloudHfLease(
      input: SoraCloudHfLeaseRenewInput,
    ): Promise<TransactionSubmissionResultView>;
    getParameters(input: ToriiConfig): Promise<Record<string, unknown>>;
    bondPublicLaneStake(
      input: BondPublicLaneStakeInput,
    ): Promise<TransactionSubmissionResultView>;
    registerPublicLaneValidator(
      input: RegisterPublicLaneValidatorInput,
    ): Promise<TransactionSubmissionResultView>;
    finalizePublicLaneUnbond(
      input: FinalizePublicLaneUnbondInput,
    ): Promise<TransactionSubmissionResultView>;
    claimPublicLaneRewards(
      input: ClaimPublicLaneRewardsInput,
    ): Promise<TransactionSubmissionResultView>;
  };

class ApiRequestError extends Error {
  status: number;
  statusText: string;
  detail: string;
  label: string;
  retryAfterMs: number | null;

  constructor(input: {
    label: string;
    status: number;
    statusText: string;
    detail?: string;
    retryAfterMs?: number | null;
  }) {
    const detail = String(input.detail ?? "").trim();
    const statusSummary = formatHttpStatus(input.status, input.statusText);
    const redundantDetail = isRedundantHttpErrorDetail(
      detail,
      input.status,
      input.statusText,
    );
    const unavailableStatus = isToriiUnavailableStatus(input.status);
    super(
      unavailableStatus
        ? redundantDetail
          ? `${input.label} request failed because the Torii endpoint is unavailable (${statusSummary}).`
          : `${input.label} request failed because the Torii endpoint is unavailable (${statusSummary}). Detail: ${detail}`
        : detail
          ? `${input.label} request failed with status ${input.status} (${input.statusText}): ${detail}`
          : `${input.label} request failed with status ${input.status} (${input.statusText})`,
    );
    this.name = "ApiRequestError";
    this.status = input.status;
    this.statusText = input.statusText;
    this.detail = detail;
    this.label = input.label;
    this.retryAfterMs = input.retryAfterMs ?? null;
  }
}

const createApiRequestError = async (
  response: Pick<Response, "status" | "statusText" | "headers" | "text">,
  label: string,
) =>
  new ApiRequestError({
    label,
    status: response.status,
    statusText: response.statusText,
    detail: await readApiErrorDetail(response),
    retryAfterMs: parseRetryAfterMs(response.headers.get("retry-after")),
  });

const TORII_UNAVAILABLE_STATUSES = new Set([502, 503, 504]);

const isToriiUnavailableStatus = (status: number) =>
  TORII_UNAVAILABLE_STATUSES.has(status);

const formatHttpStatus = (status: number, statusText?: string) => {
  const trimmedStatusText = String(statusText ?? "").trim();
  return trimmedStatusText ? `${status} ${trimmedStatusText}` : String(status);
};

const normalizeHttpErrorDetail = (value: string) =>
  value.trim().replace(/\.+$/, "").toLowerCase();

const isRedundantHttpErrorDetail = (
  detail: string,
  status: number,
  statusText?: string,
) => {
  const normalizedDetail = normalizeHttpErrorDetail(detail);
  if (!normalizedDetail) {
    return true;
  }
  const normalizedStatusText = normalizeHttpErrorDetail(statusText ?? "");
  return (
    normalizedDetail === normalizedStatusText ||
    normalizedDetail === normalizeHttpErrorDetail(String(status)) ||
    normalizedDetail ===
      normalizeHttpErrorDetail(formatHttpStatus(status, statusText))
  );
};

const clientCache = new Map<string, ToriiClient>();
const nativeClientCache = new Map<string, ToriiClient>();
const retryingToriiFetch: typeof fetch = (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (/\/v1\/accounts\/[^/]+\/assets\/query$/u.test(url.pathname)) {
    return nodeFetch(input, init, {
      maxResponseBytes: ACCOUNT_ASSETS_MAX_BYTES,
    });
  }
  return withBoundedHttpGetFetchRetry(nodeFetch, input, init);
};

const isLoopbackToriiBaseUrl = (baseUrl: string): boolean => {
  try {
    const parsed = new URL(baseUrl);
    const hostname = parsed.hostname
      .trim()
      .toLowerCase()
      .replace(/^\[/u, "")
      .replace(/\]$/u, "")
      .replace(/\.$/u, "");
    return (
      parsed.protocol === "http:" &&
      (hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname === "127.0.0.1" ||
        hostname === "::1" ||
        /^127(?:\.\d{1,3}){3}$/u.test(hostname))
    );
  } catch {
    return false;
  }
};

type ToriiLocalNetworkContext = {
  networkId: string;
  networkPrefix: number;
};

const getClient = (
  toriiUrlRaw: string,
  nativeBinding?: unknown,
  localNetworkContext?: ToriiLocalNetworkContext,
) => {
  const baseUrl = normalizeBaseUrl(toriiUrlRaw);
  const cache = nativeBinding ? nativeClientCache : clientCache;
  const normalizedNetworkId = localNetworkContext
    ? NetworkId.parse(localNetworkContext.networkId)
    : null;
  const cacheKey = normalizedNetworkId
    ? `${baseUrl}|${normalizedNetworkId.literal}|${localNetworkContext?.networkPrefix}`
    : baseUrl;
  const cached = cache.get(cacheKey);
  if (cached) {
    return cached;
  }
  const clientOptions: Record<string, unknown> = {
    fetchImpl: retryingToriiFetch,
    ...(normalizedNetworkId && localNetworkContext
      ? {
          localSigningContext: new LocalSigningContext(
            normalizedNetworkId,
            localNetworkContext.networkPrefix,
          ),
        }
      : {}),
  };
  if (isLoopbackToriiBaseUrl(baseUrl)) {
    clientOptions.allowInsecure = true;
  }
  if (nativeBinding) {
    clientOptions.__nativeBinding = nativeBinding;
  }
  const client = new ToriiClient(baseUrl, clientOptions);
  cache.set(cacheKey, client);
  return client;
};

const createCanonicalAuthenticatedClient = (
  toriiUrlRaw: string,
  localNetworkContext: ToriiLocalNetworkContext,
  canonicalRequestAuth: { accountId: string; privateKey: Buffer },
) => {
  const baseUrl = normalizeBaseUrl(toriiUrlRaw);
  const clientOptions: Record<string, unknown> = {
    fetchImpl: retryingToriiFetch,
    localSigningContext: new LocalSigningContext(
      NetworkId.parse(localNetworkContext.networkId),
      localNetworkContext.networkPrefix,
    ),
    canonicalRequestAuth,
  };
  if (isLoopbackToriiBaseUrl(baseUrl)) {
    clientOptions.allowInsecure = true;
  }
  return new ToriiClient(baseUrl, clientOptions);
};

const waitForMs = (delayMs: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timeout);
      reject(signal?.reason ?? new DOMException("Aborted", "AbortError"));
    };
    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    signal?.addEventListener("abort", onAbort, { once: true });
  });

const TRANSACTION_FINALITY_TIMEOUT_MS = 600_000;
const TRANSACTION_FINALITY_INTERVAL_MS = 500;

const stripHexPrefix = (hex: string) => hex.trim().replace(/^0x/i, "");

const toHex = (buffer: Buffer) => buffer.toString("hex");

const hexToBuffer = (hex: string, label: string) => {
  const normalized = stripHexPrefix(hex);
  if (normalized.length === 0 || normalized.length % 2 !== 0) {
    throw new Error(`${label} must be an even-length hex string`);
  }
  if (!/^[0-9a-fA-F]+$/.test(normalized)) {
    throw new Error(`${label} must contain only hexadecimal characters`);
  }
  return Buffer.from(normalized, "hex");
};

const normalizePrivateKeyHex = (privateKeyHex: string) =>
  hexToBuffer(privateKeyHex, "privateKeyHex").toString("hex");

const normalizeBridgeSigningAlgorithm = (value?: unknown) => {
  const candidate = trimString(value) || DEFAULT_SIGNING_ALGORITHM;
  try {
    return normalizeCryptoAlgorithm(candidate);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Unsupported signing algorithm "${candidate}": ${detail}`);
  }
};

const RECOVERY_ACCOUNT_INPUT_KEYS = [
  "recoveryPhrase",
  "signingAlgorithm",
  "networkPrefix",
] as const;

const normalizeRecoveryAccountInput = (
  input: unknown,
): RecoveryAccountInput => {
  if (!isPlainRecord(input)) {
    throw new Error("Recovery account input must be an object.");
  }
  const actualKeys = Object.keys(input).sort();
  const expectedKeys = [...RECOVERY_ACCOUNT_INPUT_KEYS].sort();
  if (
    actualKeys.length !== expectedKeys.length ||
    actualKeys.some((key, index) => key !== expectedKeys[index])
  ) {
    throw new Error(
      "Recovery account input does not match the current bridge schema.",
    );
  }
  if (typeof input.recoveryPhrase !== "string") {
    throw new Error("recoveryPhrase must be a string.");
  }
  const recoveryPhrase = normalizeMnemonicPhrase(input.recoveryPhrase);
  if (!recoveryPhrase || recoveryPhrase !== input.recoveryPhrase) {
    throw new Error("recoveryPhrase must be normalized.");
  }
  if (typeof input.signingAlgorithm !== "string") {
    throw new Error("signingAlgorithm must be a string.");
  }
  const signingAlgorithm = normalizeBridgeSigningAlgorithm(
    input.signingAlgorithm,
  );
  if (signingAlgorithm !== input.signingAlgorithm) {
    throw new Error("signingAlgorithm must use its canonical identifier.");
  }
  if (
    typeof input.networkPrefix !== "number" ||
    !Number.isInteger(input.networkPrefix) ||
    input.networkPrefix < 0 ||
    input.networkPrefix > 65_535
  ) {
    throw new Error("networkPrefix must be an integer from 0 through 65535.");
  }
  return {
    recoveryPhrase,
    signingAlgorithm,
    networkPrefix: input.networkPrefix,
  };
};

const deriveRecoveryAccountMaterial = (
  input: RecoveryAccountInput,
): { identity: AccountAddressView; privateKey: Buffer } => {
  const normalized = normalizeRecoveryAccountInput(input);
  const seed = hexToBuffer(
    mnemonicToPrivateKeyHex(normalized.recoveryPhrase),
    "recovery phrase seed",
  );
  try {
    const keyPair = generateSdkKeyPair({
      algorithm: normalizeBridgeSigningAlgorithm(normalized.signingAlgorithm),
      seed,
    });
    const privateKey = Buffer.from(keyPair.privateKey);
    keyPair.privateKey.fill(0);
    return {
      identity: deriveAccountAddressView({
        publicKeyHex: toHex(Buffer.from(keyPair.publicKey)),
        networkPrefix: normalized.networkPrefix,
        signingAlgorithm: normalized.signingAlgorithm,
      }),
      privateKey,
    };
  } finally {
    seed.fill(0);
  }
};

const backupReviews = new BackupReviewBoundary({
  derive: deriveRecoveryAccountMaterial,
  async store(material) {
    if (!(await isSecureVaultAvailable()))
      throw new Error(
        "Secure OS-backed key storage is unavailable on this device.",
      );
    await storeAccountSecretInVault({
      accountId: material.identity.accountId,
      privateKeyHex: toHex(material.privateKey),
      signingAlgorithm: material.identity.signingAlgorithm,
    });
  },
  async saveEncryptedFile(encryptedJson, signal) {
    if (signal.aborted) return { status: "cancelled" };
    const cancel = () => {
      void ipcRenderer.invoke("wallet-files:cancel");
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      return (await ipcRenderer.invoke(
        "wallet-files:save-backup",
        encryptedJson,
      )) as EncryptedBackupExportResult;
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  },
});
window.addEventListener("pagehide", () => {
  backupReviews.cancel();
  void ipcRenderer.invoke("wallet-files:cancel");
});

const CONNECT_SIGNING_ALGORITHM_CODES = new Map<string, number>([
  ["ed25519", 0],
  ["secp256k1", 1],
  ["ml-dsa", 4],
]);

const getConnectSigningAlgorithmCode = (algorithm: string): number => {
  const normalized = normalizeBridgeSigningAlgorithm(algorithm);
  const code = CONNECT_SIGNING_ALGORITHM_CODES.get(normalized);
  if (code === undefined) {
    throw new Error(
      `IrohaConnect does not support ${signingAlgorithmLabel(normalized)} signatures yet.`,
    );
  }
  return code;
};

type SigningMaterial = {
  privateKeyHex: string;
  signingAlgorithm: string;
};

const normalizeSigningMaterial = (
  material: SigningMaterial,
): SigningMaterial => ({
  privateKeyHex: normalizePrivateKeyHex(material.privateKeyHex),
  signingAlgorithm: normalizeBridgeSigningAlgorithm(material.signingAlgorithm),
});

const resolveOptionalSigningMaterial = async (input: {
  accountId: string;
}): Promise<SigningMaterial | null> => {
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
  );
  const storedSecret = await getAccountSecretMaterialFromVault(accountId);
  return storedSecret ? normalizeSigningMaterial(storedSecret) : null;
};

const resolveSigningMaterial = async (input: {
  accountId: string;
  operationLabel: string;
}): Promise<SigningMaterial> => {
  const resolved = await resolveOptionalSigningMaterial(input);
  if (resolved) {
    return resolved;
  }
  throw new Error(
    `${input.operationLabel} requires a stored wallet secret. Restore or save this wallet again.`,
  );
};

const resolveAuthenticatedAccountRead = async (
  input: AuthenticatedAccountReadInput,
) => {
  assertNoRendererWalletSigningFields(input, "Authenticated account read");
  await requireTrustedReadIdentity(input);
  const networkId = NetworkId.parse(input.networkId).literal;
  const networkPrefix = normalizeOptionalAccountNetworkPrefix(
    input.networkPrefix,
  );
  if (networkPrefix === undefined) {
    throw new Error(
      "networkPrefix is required for authenticated account reads.",
    );
  }
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
    networkPrefix,
  );
  const signingMaterial = await resolveSigningMaterial({
    accountId,
    operationLabel: "Account data read",
  });
  if (signingMaterial.signingAlgorithm !== DEFAULT_SIGNING_ALGORITHM) {
    throw new Error(
      "Canonical account reads currently require an Ed25519 wallet.",
    );
  }
  return {
    accountId,
    networkId,
    networkPrefix,
    client: getClient(input.toriiUrl, undefined, { networkId, networkPrefix }),
    canonicalAuth: {
      accountId,
      privateKey: hexToBuffer(signingMaterial.privateKeyHex, "privateKeyHex"),
    },
  };
};

const normalizeLaneId = (laneId: number) => {
  if (!Number.isInteger(laneId) || laneId < 0) {
    throw new Error("laneId must be a non-negative integer.");
  }
  return laneId;
};

const normalizePositiveEpoch = (value: number, label: string) => {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative integer.`);
  }
  return value;
};

const normalizeAmount = (value: string, label: string) => {
  const amount = value.trim();
  if (!/^\d+(\.\d+)?$/.test(amount)) {
    throw new Error(`${label} must be a numeric string.`);
  }
  if (/^0+(\.0+)?$/.test(amount)) {
    throw new Error(`${label} must be greater than zero.`);
  }
  return amount;
};

const normalizeNonEmptyString = (value: string, label: string) => {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error(`${label} is required.`);
  }
  return normalized;
};

const normalizeRequestId = (value: string) => {
  const requestId = value.trim();
  if (!requestId) {
    throw new Error("requestId must be a non-empty string.");
  }
  return requestId;
};

const binaryToBuffer = (
  value: Buffer | ArrayBuffer | ArrayBufferView,
): Buffer => {
  if (Buffer.isBuffer(value)) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return Buffer.from(value);
  }
  return Buffer.from(value.buffer, value.byteOffset, value.byteLength);
};

const KAIGI_CHAIN_SIGNAL_SCHEMA = "iroha-demo-kaigi-chain-signal/v1";
const KAIGI_CHAIN_ANSWER_SCHEMA = "iroha-demo-kaigi-answer/v1";
const KAIGI_CALL_METADATA_SCHEMA = "iroha-demo-kaigi-call-metadata/v2";
const KAIGI_CALL_OFFER_SCHEMA = "iroha-demo-kaigi-offer/v2";

const requireExactKaigiRecord = (
  value: unknown,
  expectedKeys: readonly string[],
  label: string,
): Record<string, unknown> => {
  if (!isPlainRecord(value)) {
    throw new Error(`${label} must be an object.`);
  }
  const actualKeys = Object.keys(value).sort();
  const canonicalKeys = [...expectedKeys].sort();
  if (
    actualKeys.length !== canonicalKeys.length ||
    actualKeys.some((key, index) => key !== canonicalKeys[index])
  ) {
    throw new Error(`${label} must use the exact current schema.`);
  }
  return value;
};

const requireExactKaigiString = (value: unknown, label: string): string => {
  if (
    typeof value !== "string" ||
    !value ||
    value.trim() !== value ||
    value.normalize("NFC") !== value
  ) {
    throw new Error(`${label} must be exact non-empty NFC text.`);
  }
  return value;
};

const requireExactKaigiTimestampMs = (
  value: unknown,
  label: string,
): number => {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive safe JSON integer.`);
  }
  return value;
};

const requireExactKaigiBoolean = (value: unknown, label: string): boolean => {
  if (typeof value !== "boolean") {
    throw new Error(`${label} must be a boolean.`);
  }
  return value;
};

type KaigiChainAnswerPayload = {
  schema: typeof KAIGI_CHAIN_ANSWER_SCHEMA;
  callId: string;
  kind: "answer";
  participantAccountId: string;
  participantId: string;
  participantName: string;
  walletIdentity: string;
  roomId: string;
  createdAtMs: number;
  description: {
    type: "answer";
    sdp: string;
  };
};

type KaigiCallOfferPayload = {
  schema: typeof KAIGI_CALL_OFFER_SCHEMA;
  callId: string;
  hostAccountId: string;
  hostDisplayName: string;
  hostParticipantId: string;
  hostKaigiPublicKeyBase64Url: string;
  createdAtMs: number;
  description: KaigiOfferDescription;
};

type KaigiCallMetadata = {
  schema: typeof KAIGI_CALL_METADATA_SCHEMA;
  meetingCode: string;
  expiresAtMs: number;
  live: boolean;
  privacyMode: KaigiMeetingPrivacy;
  peerIdentityReveal: KaigiPeerIdentityReveal;
  encryptedOffer: KaigiSecretBox;
};

type KaigiChainSignalMetadata = {
  schema: typeof KAIGI_CHAIN_SIGNAL_SCHEMA;
  callId: string;
  signalKind: "answer";
  hostAccountId: string;
  participantAccountId: string;
  createdAtMs: number;
  encryptedSignal: KaigiSealedBox;
};

const normalizeTimestampMs = (value: number, label: string) =>
  requireExactKaigiTimestampMs(value, label);

const normalizeKaigiCallId = (value: string, label: string) => {
  return requireKaigiCallId(value, label);
};

const normalizeKaigiParticipantId = (value: string) => {
  const participantId = requireExactKaigiString(value, "participantId");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(participantId)) {
    throw new Error(
      "participantId must use canonical lowercase alphanumeric labels separated by single hyphens.",
    );
  }
  return participantId;
};

const normalizeKaigiAnswerDescription = (value: unknown) => {
  const record = requireExactKaigiRecord(
    value,
    ["type", "sdp"],
    "Kaigi answerDescription",
  );
  if (record.type !== "answer") {
    throw new Error("Kaigi answerDescription.type must be answer.");
  }
  if (typeof record.sdp !== "string" || !record.sdp.trim()) {
    throw new Error("Kaigi answerDescription.sdp is required.");
  }
  return {
    type: "answer" as const,
    sdp: record.sdp,
  };
};

const normalizeKaigiOfferDescription = (value: unknown) => {
  const record = requireExactKaigiRecord(
    value,
    ["type", "sdp"],
    "Kaigi offerDescription",
  );
  if (record.type !== "offer") {
    throw new Error("Kaigi offerDescription.type must be offer.");
  }
  if (typeof record.sdp !== "string" || !record.sdp.trim()) {
    throw new Error("Kaigi offerDescription.sdp is required.");
  }
  return {
    type: "offer" as const,
    sdp: record.sdp,
  };
};

const normalizeKaigiMeetingPrivacy = (value: unknown): KaigiMeetingPrivacy => {
  if (value !== "transparent") {
    throw new Error(
      "Private Kaigi is not part of the current first-release protocol.",
    );
  }
  return "transparent";
};

const normalizeKaigiPeerIdentityReveal = (
  value: unknown,
): KaigiPeerIdentityReveal => {
  if (value !== "RevealAfterJoin") {
    throw new Error(
      "Hidden Kaigi wallet identities are not part of the current transparent protocol.",
    );
  }
  return "RevealAfterJoin";
};

const normalizeBase64UrlString = (
  value: unknown,
  label: string,
  expectedByteLength?: number,
): string => {
  const normalized = requireExactKaigiString(value, label);
  if (!/^[A-Za-z0-9_-]+$/u.test(normalized)) {
    throw new Error(`${label} must be base64url.`);
  }
  const bytes = Buffer.from(normalized, "base64url");
  if (
    bytes.toString("base64url") !== normalized ||
    (expectedByteLength !== undefined && bytes.length !== expectedByteLength)
  ) {
    throw new Error(
      `${label} must use canonical unpadded base64url${
        expectedByteLength === undefined
          ? ""
          : ` for exactly ${expectedByteLength} bytes`
      }.`,
    );
  }
  return normalized;
};

const parseKaigiSecretBox = (value: unknown): KaigiSecretBox => {
  const record = requireExactKaigiRecord(
    value,
    [
      "schema",
      "saltBase64Url",
      "ivBase64Url",
      "ciphertextBase64Url",
      "authTagBase64Url",
    ],
    "Kaigi secret box",
  );
  if (record.schema !== KAIGI_SECRET_BOX_SCHEMA) {
    throw new Error("Kaigi secret box schema is invalid.");
  }
  return {
    schema: KAIGI_SECRET_BOX_SCHEMA,
    saltBase64Url: normalizeBase64UrlString(
      record.saltBase64Url,
      "Kaigi secret box saltBase64Url",
      16,
    ),
    ivBase64Url: normalizeBase64UrlString(
      record.ivBase64Url,
      "Kaigi secret box ivBase64Url",
      12,
    ),
    ciphertextBase64Url: normalizeBase64UrlString(
      record.ciphertextBase64Url,
      "Kaigi secret box ciphertextBase64Url",
    ),
    authTagBase64Url: normalizeBase64UrlString(
      record.authTagBase64Url,
      "Kaigi secret box authTagBase64Url",
      16,
    ),
  };
};

const parseKaigiSealedBox = (value: unknown): KaigiSealedBox => {
  const record = requireExactKaigiRecord(
    value,
    [
      "schema",
      "ephemeralPublicKeyBase64Url",
      "saltBase64Url",
      "ivBase64Url",
      "ciphertextBase64Url",
      "authTagBase64Url",
    ],
    "Kaigi sealed box",
  );
  if (record.schema !== KAIGI_SEALED_BOX_SCHEMA) {
    throw new Error("Kaigi sealed box schema is invalid.");
  }
  return {
    schema: KAIGI_SEALED_BOX_SCHEMA,
    ephemeralPublicKeyBase64Url: normalizeBase64UrlString(
      record.ephemeralPublicKeyBase64Url,
      "Kaigi sealed box ephemeralPublicKeyBase64Url",
      32,
    ),
    saltBase64Url: normalizeBase64UrlString(
      record.saltBase64Url,
      "Kaigi sealed box saltBase64Url",
      16,
    ),
    ivBase64Url: normalizeBase64UrlString(
      record.ivBase64Url,
      "Kaigi sealed box ivBase64Url",
      12,
    ),
    ciphertextBase64Url: normalizeBase64UrlString(
      record.ciphertextBase64Url,
      "Kaigi sealed box ciphertextBase64Url",
    ),
    authTagBase64Url: normalizeBase64UrlString(
      record.authTagBase64Url,
      "Kaigi sealed box authTagBase64Url",
      16,
    ),
  };
};

const normalizeKaigiRosterRootHex = (value: unknown, label: string) => {
  const normalized = requireExactKaigiString(value, label);
  if (!/^[0-9a-f]{64}$/.test(normalized)) {
    throw new Error(`${label} must be a 32-byte hex digest.`);
  }
  return normalized;
};

const requireExactCanonicalKaigiAccountId = (
  value: unknown,
  label: string,
): string => {
  const literal = requireExactKaigiString(value, label);
  const normalized = normalizeCanonicalAccountIdLiteral(literal, label);
  if (normalized !== literal) {
    throw new Error(`${label} must use the exact canonical I105 literal.`);
  }
  return literal;
};

const splitKaigiCallId = (callId: string) => {
  const normalized = normalizeKaigiCallId(callId, "callId");
  const [domainId, ...callNameParts] = normalized.split(":");
  const callName = callNameParts.join(":").trim();
  if (!domainId || !callName) {
    throw new Error("callId must be in exact domain.dataspace:meeting format.");
  }
  return {
    domainId,
    callName,
  };
};

const normalizeKaigiMeetingCode = (value: unknown, callId: string): string => {
  const explicit = requireExactKaigiString(value, "meetingCode");
  const { callName } = splitKaigiCallId(callId);
  const expected = callName.replace(/^kaigi-/, "") || callName;
  if (explicit !== expected) {
    throw new Error("meetingCode must match the canonical callId.");
  }
  return explicit;
};

const parseKaigiChainSignalMetadata = (
  value: unknown,
): KaigiChainSignalMetadata => {
  const signalRecord = requireExactKaigiRecord(
    value,
    [
      "schema",
      "callId",
      "signalKind",
      "hostAccountId",
      "participantAccountId",
      "createdAtMs",
      "encryptedSignal",
    ],
    "Kaigi signal metadata",
  );
  if (signalRecord.schema !== KAIGI_CHAIN_SIGNAL_SCHEMA) {
    throw new Error("Kaigi signal metadata schema is invalid.");
  }
  const callId = normalizeKaigiCallId(
    requireExactKaigiString(
      signalRecord.callId,
      "kaigi signal metadata.callId",
    ),
    "kaigi signal metadata.callId",
  );
  if (signalRecord.signalKind !== "answer") {
    throw new Error("Kaigi signal metadata.signalKind must be answer.");
  }
  return {
    schema: KAIGI_CHAIN_SIGNAL_SCHEMA,
    callId,
    signalKind: "answer",
    hostAccountId: requireExactCanonicalKaigiAccountId(
      signalRecord.hostAccountId,
      "kaigi signal metadata.hostAccountId",
    ),
    participantAccountId: requireExactCanonicalKaigiAccountId(
      signalRecord.participantAccountId,
      "kaigi signal metadata.participantAccountId",
    ),
    createdAtMs: requireExactKaigiTimestampMs(
      signalRecord.createdAtMs,
      "kaigi signal metadata.createdAtMs",
    ),
    encryptedSignal: parseKaigiSealedBox(signalRecord.encryptedSignal),
  };
};

const parseKaigiChainAnswerPayload = (
  value: unknown,
): KaigiChainAnswerPayload => {
  const record = requireExactKaigiRecord(
    value,
    [
      "schema",
      "callId",
      "kind",
      "participantAccountId",
      "participantId",
      "participantName",
      "walletIdentity",
      "roomId",
      "createdAtMs",
      "description",
    ],
    "Kaigi answer payload",
  );
  if (record.schema !== KAIGI_CHAIN_ANSWER_SCHEMA) {
    throw new Error("Kaigi answer payload schema is invalid.");
  }
  if (record.kind !== "answer") {
    throw new Error("Kaigi answer payload.kind must be answer.");
  }
  const callId = normalizeKaigiCallId(
    requireExactKaigiString(record.callId, "kaigi answer payload.callId"),
    "kaigi answer payload.callId",
  );
  const participantAccountId = requireExactCanonicalKaigiAccountId(
    record.participantAccountId,
    "kaigi answer payload.participantAccountId",
  );
  const participantId = normalizeKaigiParticipantId(
    requireExactKaigiString(
      record.participantId,
      "kaigi answer payload.participantId",
    ),
  );
  const participantName = requireExactKaigiString(
    record.participantName,
    "kaigi answer payload.participantName",
  );
  const createdAtMs = requireExactKaigiTimestampMs(
    record.createdAtMs,
    "kaigi answer payload.createdAtMs",
  );
  const description = normalizeKaigiAnswerDescription(record.description);
  const walletIdentity = requireExactCanonicalKaigiAccountId(
    record.walletIdentity,
    "kaigi answer payload.walletIdentity",
  );
  if (walletIdentity !== participantAccountId) {
    throw new Error(
      "Kaigi answer payload walletIdentity must match participantAccountId.",
    );
  }
  const roomId = normalizeKaigiCallId(
    requireExactKaigiString(record.roomId, "kaigi answer payload.roomId"),
    "kaigi answer payload.roomId",
  );
  if (roomId !== callId) {
    throw new Error("Kaigi answer payload roomId must match callId.");
  }

  return {
    schema: KAIGI_CHAIN_ANSWER_SCHEMA,
    callId,
    kind: "answer",
    participantAccountId,
    participantId,
    participantName,
    walletIdentity,
    roomId,
    createdAtMs,
    description,
  };
};

const parseKaigiCallMetadata = (
  value: unknown,
  callId: string,
): KaigiCallMetadata => {
  const record = requireExactKaigiRecord(
    value,
    [
      "schema",
      "meetingCode",
      "expiresAtMs",
      "live",
      "privacyMode",
      "peerIdentityReveal",
      "encryptedOffer",
    ],
    "Kaigi meeting metadata",
  );
  if (record.schema !== KAIGI_CALL_METADATA_SCHEMA) {
    throw new Error("Kaigi meeting metadata schema is invalid.");
  }
  return {
    schema: KAIGI_CALL_METADATA_SCHEMA,
    meetingCode: normalizeKaigiMeetingCode(record.meetingCode, callId),
    expiresAtMs: requireExactKaigiTimestampMs(
      record.expiresAtMs,
      "kaigi meeting metadata.expiresAtMs",
    ),
    live: requireExactKaigiBoolean(record.live, "kaigi meeting metadata.live"),
    privacyMode: normalizeKaigiMeetingPrivacy(record.privacyMode),
    peerIdentityReveal: normalizeKaigiPeerIdentityReveal(
      record.peerIdentityReveal,
    ),
    encryptedOffer: parseKaigiSecretBox(record.encryptedOffer),
  };
};

const parseKaigiCallOfferPayload = (
  value: unknown,
  expectedCallId: string,
): KaigiCallOfferPayload => {
  const record = requireExactKaigiRecord(
    value,
    [
      "schema",
      "callId",
      "hostAccountId",
      "hostDisplayName",
      "hostParticipantId",
      "hostKaigiPublicKeyBase64Url",
      "createdAtMs",
      "description",
    ],
    "Kaigi offer payload",
  );
  if (record.schema !== KAIGI_CALL_OFFER_SCHEMA) {
    throw new Error("Kaigi offer payload schema is invalid.");
  }
  const callId = normalizeKaigiCallId(
    requireExactKaigiString(record.callId, "kaigi offer payload.callId"),
    "kaigi offer payload.callId",
  );
  if (callId !== expectedCallId) {
    throw new Error("Kaigi offer payload callId does not match the live call.");
  }
  return {
    schema: KAIGI_CALL_OFFER_SCHEMA,
    callId,
    hostAccountId: requireExactCanonicalKaigiAccountId(
      record.hostAccountId,
      "kaigi offer payload.hostAccountId",
    ),
    hostDisplayName: requireExactKaigiString(
      record.hostDisplayName,
      "kaigi offer payload.hostDisplayName",
    ),
    hostParticipantId: normalizeKaigiParticipantId(
      requireExactKaigiString(
        record.hostParticipantId,
        "kaigi offer payload.hostParticipantId",
      ),
    ),
    hostKaigiPublicKeyBase64Url: normalizeBase64UrlString(
      record.hostKaigiPublicKeyBase64Url,
      "kaigi offer payload.hostKaigiPublicKeyBase64Url",
      32,
    ),
    createdAtMs: requireExactKaigiTimestampMs(
      record.createdAtMs,
      "kaigi offer payload.createdAtMs",
    ),
    description: normalizeKaigiOfferDescription(record.description),
  };
};

const resolveKaigiMeetingView = (
  callPayload: KaigiCallView,
  callId: string,
  inviteSecretBase64Url: string,
): KaigiMeetingView => {
  const normalizedCallId = normalizeKaigiCallId(callId, "callId");
  if (callPayload.call_id !== normalizedCallId) {
    throw new Error("Kaigi call response does not match the requested callId.");
  }
  if (callPayload.room_policy !== "authenticated") {
    throw new Error("Kaigi calls must use the authenticated room policy.");
  }
  normalizeKaigiMeetingPrivacy(callPayload.privacy_mode);
  const metadata = requireExactKaigiRecord(
    callPayload.metadata,
    ["kaigi_call"],
    "Kaigi call metadata envelope",
  );
  const callMetadata = parseKaigiCallMetadata(
    metadata.kaigi_call,
    normalizedCallId,
  );
  if (callMetadata.live !== true) {
    throw new Error("Kaigi call metadata.live must be true at creation.");
  }
  const offerPayload = parseKaigiCallOfferPayload(
    decryptKaigiPayloadWithSecret<unknown>(
      callMetadata.encryptedOffer,
      inviteSecretBase64Url,
    ),
    normalizedCallId,
  );
  const hostAccountId = requireExactCanonicalKaigiAccountId(
    callPayload.host_account_id,
    "kaigi call.host_account_id",
  );
  if (offerPayload.hostAccountId !== hostAccountId) {
    throw new Error("Kaigi offer host does not match the live call host.");
  }
  const scheduledStartMs = requireExactKaigiTimestampMs(
    callPayload.scheduled_start_ms,
    "kaigi call.scheduled_start_ms",
  );
  if (callMetadata.expiresAtMs !== scheduledStartMs + 24 * 60 * 60 * 1000) {
    throw new Error(
      "Kaigi call expiry must be exactly 24 hours after its scheduled start.",
    );
  }
  const createdAtMs = requireExactKaigiTimestampMs(
    callPayload.created_at_ms,
    "kaigi call.created_at_ms",
  );
  const ended = callPayload.status === "ended";
  const endedAtMs = ended
    ? requireExactKaigiTimestampMs(
        callPayload.ended_at_ms,
        "kaigi call.ended_at_ms",
      )
    : undefined;
  const title =
    callPayload.title === undefined || callPayload.title === null
      ? undefined
      : requireExactKaigiString(callPayload.title, "kaigi call.title");

  return {
    callId: normalizedCallId,
    meetingCode: callMetadata.meetingCode,
    ...(title ? { title } : {}),
    hostAccountId,
    hostDisplayName: offerPayload.hostDisplayName,
    hostParticipantId: offerPayload.hostParticipantId,
    hostKaigiPublicKeyBase64Url: offerPayload.hostKaigiPublicKeyBase64Url,
    scheduledStartMs,
    expiresAtMs: callMetadata.expiresAtMs,
    createdAtMs,
    live: !ended,
    ended,
    ...(endedAtMs === undefined ? {} : { endedAtMs }),
    privacyMode: callMetadata.privacyMode,
    peerIdentityReveal: callMetadata.peerIdentityReveal,
    rosterRootHex: normalizeKaigiRosterRootHex(
      callPayload.roster_root_hex,
      "kaigi call.roster_root_hex",
    ),
    offerDescription: offerPayload.description,
  };
};

const ensureObjectResponse = (
  payload: unknown,
  label: string,
): Record<string, unknown> => {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error(`${label} response must be a JSON object.`);
  }
  return payload as Record<string, unknown>;
};

const fetchGetResponse = async (
  endpoint: string,
  label: string,
  headers?: Record<string, string>,
  signal?: AbortSignal,
): Promise<Response> =>
  withBoundedHttpGetRetry(
    async () => {
      const response = await nodeFetch(endpoint, {
        method: "GET",
        signal,
        headers: {
          Accept: "application/json",
          ...(headers ?? {}),
        },
      });
      if (response.status === 429) {
        throw await createApiRequestError(response, label);
      }
      return response;
    },
    { signal },
  );

const fetchJson = async (
  endpoint: string,
  label: string,
  headers?: Record<string, string>,
  signal?: AbortSignal,
): Promise<Record<string, unknown>> => {
  const response = await fetchGetResponse(endpoint, label, headers, signal);
  if (!response.ok) {
    throw await createApiRequestError(response, label);
  }
  const payload = (await response.json()) as unknown;
  return ensureObjectResponse(payload, label);
};

const fetchNexusLifecycle = async (
  toriiUrl: string,
  signal?: AbortSignal,
): Promise<NexusLifecycleView> => {
  const response = await fetchGetResponse(
    buildNexusEndpoint(toriiUrl, "/v1/nexus/lifecycle"),
    "Nexus lifecycle",
    undefined,
    signal,
  );
  if (!response.ok) {
    throw await createApiRequestError(response, "Nexus lifecycle");
  }
  return parseNexusLifecycleJson(await response.text());
};

const NETWORK_STATS_REQUEST_TIMEOUT_MS = 3_500;

const withNetworkStatsTimeout = async <T>(
  label: string,
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> => {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      const error = new Error(`${label} request timed out.`);
      controller.abort(error);
      reject(error);
    }, NETWORK_STATS_REQUEST_TIMEOUT_MS);
  });

  try {
    return await Promise.race([run(controller.signal), timeoutPromise]);
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
};

const normalizeOptionalAccountNetworkPrefix = (value: unknown) => {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const normalized = Number(value);
  if (!Number.isInteger(normalized) || normalized < 0 || normalized > 0xffff) {
    throw new Error("networkPrefix must be an integer between 0 and 65535.");
  }
  return normalized;
};

// The main process fetches both public identity sources itself before persisting a pin.
const resolveEndpointPin = async (
  toriiUrl: string,
): Promise<{
  networkId: string;
  networkPrefix: number;
  matchesObservation: boolean;
}> => ipcRenderer.invoke("network-identity:resolve", toriiUrl);

const requireTrustedReadIdentity = async (input: {
  toriiUrl?: string;
  networkId?: string;
  networkPrefix?: number;
}) => {
  if (!input.toriiUrl || !input.networkId || input.networkPrefix === undefined)
    throw new Error(
      "Authenticated network reads require a complete endpoint identity.",
    );
  const pin = await resolveEndpointPin(input.toriiUrl);
  if (
    !pin.matchesObservation ||
    pin.networkId !== input.networkId ||
    pin.networkPrefix !== input.networkPrefix
  )
    throw new Error(
      "The endpoint identity differs from the trusted wallet network.",
    );
};

const inspectEndpointWithCanonicalIdentity = async (
  input: EndpointNetworkContext,
) => {
  let networkId = "";
  try {
    networkId = (await resolveEndpointPin(input.toriiUrl)).networkId;
  } catch {
    // Public diagnostics still work with an unreadable pin store or an unavailable endpoint.
  }
  return inspectEndpointIdentity({ ...input, networkId });
};

const assertWriteConnectionMatchesEndpoint = async (input: {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  feature: EndpointFeature;
  operation?: string;
}) => {
  const pin = await resolveEndpointPin(input.toriiUrl);
  if (
    !pin.matchesObservation ||
    pin.networkId !== input.networkId ||
    pin.networkPrefix !== input.networkPrefix
  ) {
    throw new Error(
      "The network identity changed. Refresh the wallet before signing.",
    );
  }
  const inspection = await assertEndpointWriteAuthorized(input);
  if (input.operation) {
    assertEndpointFeatureOperationSupported(
      inspection,
      input.feature,
      input.operation,
    );
  } else {
    assertEndpointFeatureSupported(inspection, input.feature);
  }
  return {
    chainId: input.chainId,
    networkId: pin.networkId,
    networkPrefix: pin.networkPrefix,
  };
};

const tryNormalizeCanonicalAccountIdLiteral = (
  value: string,
  label: string,
  networkPrefix?: number,
) => {
  try {
    return normalizeCanonicalAccountIdLiteral(value, label, networkPrefix);
  } catch {
    return "";
  }
};

const normalizeFirstAccountIdCandidate = (
  candidates: string[],
  label: string,
  networkPrefix?: number,
) => {
  let lastError: unknown = null;
  for (const candidate of candidates) {
    const literal = trimString(candidate);
    if (!literal) {
      continue;
    }
    try {
      return normalizeCanonicalAccountIdLiteral(literal, label, networkPrefix);
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) {
    throw lastError;
  }
  throw new Error(`${label} must be a non-empty string.`);
};

const resolveAccountAliasSelector = async (
  input: ResolveAccountAliasInput,
): Promise<AccountAliasResolutionResponse> => {
  const selector = trimString(input.alias);
  if (!selector) {
    throw new Error("alias must be a non-empty string.");
  }
  const networkPrefix = normalizeOptionalAccountNetworkPrefix(
    input.networkPrefix,
  );
  const literalAccountId = tryNormalizeCanonicalAccountIdLiteral(
    selector,
    "accountId",
    networkPrefix,
  );
  if (literalAccountId) {
    return {
      alias: "",
      accountId: literalAccountId,
      resolved: false,
    };
  }

  const { client, canonicalAuth } = await resolveAuthenticatedAccountRead({
    toriiUrl: input.toriiUrl,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
    accountId: input.accountId,
  });
  try {
    const resolved = await client.resolveAlias(selector, { canonicalAuth });
    const resolvedAccountId = trimString(resolved?.account_id);
    if (resolvedAccountId) {
      const accountId = normalizeFirstAccountIdCandidate(
        [resolvedAccountId],
        "alias account_id",
        networkPrefix,
      );
      const source = trimString(resolved?.source);
      return {
        alias: trimString(resolved?.alias) || selector,
        accountId,
        resolved: true,
        ...(source ? { source } : {}),
      };
    }
  } catch (error) {
    const detail =
      error instanceof Error ? trimString(error.message) : trimString(error);
    throw new Error(
      detail
        ? `Account alias "${selector}" could not be resolved. ${detail}`
        : `Account alias "${selector}" was not found.`,
    );
  }
  throw new Error(`Account alias "${selector}" was not found.`);
};

const fetchKaigiMeetingView = async (
  input: KaigiGetMeetingInput,
): Promise<KaigiMeetingView> => {
  const callId = normalizeKaigiCallId(input.callId, "callId");
  const payload = await getClient(input.toriiUrl).getKaigiCall(callId);
  if (!payload) {
    throw new Error("Kaigi meeting was not found.");
  }
  return resolveKaigiMeetingView(
    payload,
    callId,
    requireKaigiInviteSecretBase64Url(
      input.inviteSecretBase64Url,
      "inviteSecretBase64Url",
    ),
  );
};

const buildNexusEndpoint = (
  toriiUrlRaw: string,
  path: string,
  query?: Record<string, string | number | undefined>,
) => {
  const baseUrl = normalizeBaseUrl(toriiUrlRaw);
  const params = new URLSearchParams();
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      const encoded = String(value).trim();
      if (!encoded) continue;
      params.set(key, encoded);
    }
  }
  return `${baseUrl}${path}${params.size ? `?${params.toString()}` : ""}`;
};

const normalizeOptionalPositiveInteger = (
  value: unknown,
  label: string,
): number | undefined => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (!Number.isSafeInteger(value) || (value as number) <= 0) {
    throw new Error(`${label} must be a positive safe integer.`);
  }
  return value as number;
};

const normalizeFirstReleaseSubscriptionId = normalizeCanonicalSubscriptionId;

const normalizeOptionalListInteger = (
  value: unknown,
  label: string,
  allowZero: boolean,
): number | undefined => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (
    !Number.isSafeInteger(value) ||
    (value as number) < (allowZero ? 0 : 1) ||
    Object.is(value, -0)
  ) {
    throw new Error(
      `${label} must be a ${allowZero ? "non-negative" : "positive"} safe integer.`,
    );
  }
  return value as number;
};

const buildSubscriptionActionDraftBody = (
  input: SubscriptionActionInput,
  action: SubscriptionActionDraftName,
  authority: string,
) => {
  const chargeAtMs = normalizeOptionalPositiveInteger(
    input.chargeAtMs,
    "chargeAtMs",
  );
  const cancelMode = input.cancelMode;
  if (
    cancelMode !== undefined &&
    cancelMode !== "immediate" &&
    cancelMode !== "period_end"
  ) {
    throw new Error("cancelMode must be immediate or period_end.");
  }
  if (action === "cancel") {
    if (!cancelMode) {
      throw new Error("Cancel subscription requires an explicit cancelMode.");
    }
    if (chargeAtMs !== undefined) {
      throw new Error("Cancel subscription does not accept chargeAtMs.");
    }
    return {
      authority,
      cancel_mode: { mode: cancelMode, value: null },
    };
  }
  if (cancelMode !== undefined) {
    throw new Error(`${action} subscription does not accept cancelMode.`);
  }
  if (action === "resume" || action === "charge_now") {
    const body: Record<string, unknown> = { authority };
    if (chargeAtMs !== undefined) {
      body.charge_at_ms = chargeAtMs;
    }
    return body;
  }
  if (chargeAtMs !== undefined) {
    throw new Error(`${action} subscription does not accept chargeAtMs.`);
  }
  return { authority };
};

const listSubscriptionPlansFromTorii = async (
  input: SubscriptionListPlansInput,
): Promise<SubscriptionPlanListResponseView> => {
  const endpoint = buildNexusEndpoint(
    input.toriiUrl,
    "/v1/subscriptions/plans",
    {
      provider:
        input.provider === undefined
          ? undefined
          : normalizeCanonicalAccountIdLiteral(input.provider, "provider"),
      limit: normalizeOptionalListInteger(input.limit, "limit", false),
      offset: normalizeOptionalListInteger(input.offset, "offset", true),
      count_mode: "exact",
    },
  );
  return decodeSubscriptionPlanListResponse(
    await fetchJson(endpoint, "Subscription plans"),
  );
};

const normalizeSubscriptionStatusFilter = (
  value: unknown,
): SubscriptionStatusView | undefined => {
  if (value === undefined || value === null) return undefined;
  if (
    value !== "active" &&
    value !== "paused" &&
    value !== "past_due" &&
    value !== "canceled" &&
    value !== "suspended"
  ) {
    throw new Error("status is not a first-release subscription status.");
  }
  return value;
};

const listSubscriptionsFromTorii = async (
  input: SubscriptionListInput,
): Promise<SubscriptionListResponseView> => {
  const endpoint = buildNexusEndpoint(input.toriiUrl, "/v1/subscriptions", {
    owned_by:
      input.ownedBy === undefined
        ? undefined
        : normalizeCanonicalAccountIdLiteral(input.ownedBy, "ownedBy"),
    provider:
      input.provider === undefined
        ? undefined
        : normalizeCanonicalAccountIdLiteral(input.provider, "provider"),
    status: normalizeSubscriptionStatusFilter(input.status),
    limit: normalizeOptionalListInteger(input.limit, "limit", false),
    offset: normalizeOptionalListInteger(input.offset, "offset", true),
    count_mode: "exact",
  });
  return decodeSubscriptionListResponse(
    await fetchJson(endpoint, "Subscriptions"),
  );
};

const getSubscriptionFromTorii = async (
  input: SubscriptionGetInput,
): Promise<SubscriptionListItemView> => {
  const subscriptionId = normalizeFirstReleaseSubscriptionId(
    input.subscriptionId,
  );
  const endpoint = buildNexusEndpoint(
    input.toriiUrl,
    `/v1/subscriptions/${encodeURIComponent(subscriptionId)}`,
  );
  const item = decodeSubscriptionListItemResponse(
    await fetchJson(endpoint, "Subscription"),
  );
  if (item.subscription_id !== subscriptionId) {
    throw new Error(
      "Subscription response does not match the requested subscription.",
    );
  }
  return item;
};

const SUBSCRIPTION_PLAN_LOOKUP_PAGE_SIZE = 100;
const SUBSCRIPTION_PLAN_LOOKUP_MAX_ITEMS = 10_000;
const SUBSCRIPTION_STATE_CONFIRM_INTERVAL_MS = 500;
const SUBSCRIPTION_STATE_CONFIRM_TIMEOUT_MS = 20_000;
const SUBSCRIPTION_RESOLVED_TIME_CLOCK_SKEW_MS = 30_000;

const getSubscriptionPlanFromTorii = async (
  toriiUrl: string,
  planId: string,
): Promise<Record<string, unknown>> => {
  let offset = 0;
  while (offset <= SUBSCRIPTION_PLAN_LOOKUP_MAX_ITEMS) {
    const page = await listSubscriptionPlansFromTorii({
      toriiUrl,
      limit: SUBSCRIPTION_PLAN_LOOKUP_PAGE_SIZE,
      offset,
    });
    const match = page.items.find((item) => item.plan_id === planId);
    if (match) {
      return match.plan;
    }
    if (offset + page.items.length >= page.total) {
      break;
    }
    if (page.items.length === 0) {
      throw new Error(
        "Subscription plan pagination stopped before the selected plan could be verified.",
      );
    }
    offset += page.items.length;
  }
  if (offset > SUBSCRIPTION_PLAN_LOOKUP_MAX_ITEMS) {
    throw new Error(
      "Subscription plan lookup exceeded the first-release verification bound.",
    );
  }
  throw new Error(
    `Subscription plan ${planId} is not present in the live plan registry.`,
  );
};

const decodeSubscriptionDraftInstruction = (
  payloadHex: string,
  networkPrefix: number,
): unknown =>
  noritoDecodeInstruction(Buffer.from(payloadHex, "hex"), networkPrefix);

const inspectSubscriptionDraftTriggerAction = (
  encodedAction: string,
  networkPrefix: number,
): unknown => inspectSubscriptionTriggerAction(encodedAction, networkPrefix);

const postExactSubscriptionDraft = async (input: {
  toriiUrl: string;
  networkId: string;
  accountId: string;
  path: string;
  body: Record<string, unknown>;
  privateKey: Buffer;
  signingAlgorithm: string;
  label: string;
}): Promise<{
  payload: Record<string, unknown>;
  requestStartedAtMs: number;
  responseReceivedAtMs: number;
}> => {
  const request = await buildCanonicalJsonRequest({
    accountId: input.accountId,
    networkId: NetworkId.parse(input.networkId),
    method: "POST",
    path: input.path,
    baseUrl: normalizeBaseUrl(input.toriiUrl),
    body: input.body,
    sign: ({ message }) =>
      sign(message, input.privateKey, {
        algorithm: normalizeBridgeSigningAlgorithm(input.signingAlgorithm),
      }),
  });
  const requestStartedAtMs = Date.now();
  const response = await nodeFetch(
    `${normalizeBaseUrl(input.toriiUrl)}${input.path}`,
    {
      method: "POST",
      headers: request.headers,
      body: request.body,
      redirect: "error",
    },
  );
  const responseReceivedAtMs = Date.now();
  if (response.status !== 200) {
    throw await createApiRequestError(response, input.label);
  }
  if (response.headers.get("content-type") !== "application/json") {
    throw new Error(
      `${input.label} response Content-Type must be exactly application/json.`,
    );
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`${input.label} response must contain exact JSON.`);
  }
  return {
    payload: ensureObjectResponse(payload, input.label),
    requestStartedAtMs,
    responseReceivedAtMs,
  };
};

const confirmSubscriptionResultingState = async (input: {
  toriiUrl: string;
  subscriptionId: string;
  networkPrefix: number;
  expected: SubscriptionStateDraft;
  plan: Record<string, unknown> | null;
}): Promise<{
  stateStatus: "confirmed" | "advanced" | "indexing";
  reconciliationMessage?: string;
}> => {
  const deadline = Date.now() + SUBSCRIPTION_STATE_CONFIRM_TIMEOUT_MS;
  let lastError: unknown = null;
  while (Date.now() <= deadline) {
    try {
      const record = await getSubscriptionFromTorii({
        toriiUrl: input.toriiUrl,
        subscriptionId: input.subscriptionId,
      });
      const confirmation = classifySubscriptionStateConfirmation({
        actual: record.subscription,
        expected: input.expected,
        plan: input.plan,
        invoice: record.invoice,
        subscriptionId: input.subscriptionId,
        networkPrefix: input.networkPrefix,
      });
      if (confirmation !== null) {
        return {
          stateStatus: confirmation === "exact" ? "confirmed" : "advanced",
        };
      }
      lastError = new Error(
        "The indexed subscription state is neither the signed draft nor an invoice-proven immediate billing successor.",
      );
    } catch (error) {
      lastError = error;
    }
    if (Date.now() + SUBSCRIPTION_STATE_CONFIRM_INTERVAL_MS > deadline) {
      break;
    }
    await waitForMs(SUBSCRIPTION_STATE_CONFIRM_INTERVAL_MS);
  }
  const detail =
    lastError instanceof Error && lastError.message
      ? ` Last read: ${lastError.message}`
      : "";
  console.warn(
    `The subscription transaction is proven in a finalized block, but its draft state or an invoice-proven immediate successor was not indexed within ${SUBSCRIPTION_STATE_CONFIRM_TIMEOUT_MS / 1000} seconds.${detail}`,
  );
  return {
    stateStatus: "indexing",
    reconciliationMessage: `The transaction is proven in a finalized block, but authoritative subscription state is still indexing. Do not resubmit; refresh subscriptions to reconcile the finalized transaction.${detail}`,
  };
};

const buildSubscriptionMutationReceipt = (
  draft: SubscriptionCreateMutationDraft | SubscriptionActionMutationDraft,
  submission: {
    hash: string;
    fee?: TransactionFeeView | null;
    finality: TransactionFinalityProof;
  },
  confirmation: {
    stateStatus: "confirmed" | "advanced" | "indexing";
    reconciliationMessage?: string;
  },
): SubscriptionActionResponseView => ({
  ok: true,
  action: draft.action,
  subscription_id: draft.subscription_id,
  tx_hash_hex: submission.hash,
  finality: submission.finality,
  state_status: confirmation.stateStatus,
  ...(confirmation.reconciliationMessage
    ? { reconciliation_message: confirmation.reconciliationMessage }
    : {}),
  ...(submission.fee ? { fee: submission.fee } : {}),
  ...(draft.action === "create"
    ? {
        billing_trigger_id: draft.billing_trigger_id,
        usage_trigger_id: draft.usage_trigger_id,
        first_charge_ms: draft.first_charge_ms,
      }
    : {}),
});

const beginSubscriptionMutation = (scopeKey: string) => {
  if (pendingSubscriptionReconciliations.has(scopeKey)) {
    throw new Error(
      "A finalized subscription transaction for this subscription is still indexing. Reconcile it before submitting another action.",
    );
  }
  if (inFlightSubscriptionMutations.has(scopeKey)) {
    throw new Error(
      "A subscription transaction for this subscription is already in progress.",
    );
  }
  inFlightSubscriptionMutations.add(scopeKey);
};

const rememberSubscriptionReconciliation = (input: {
  scopeKey: string;
  toriiUrl: string;
  chainId: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
  draft: SubscriptionCreateMutationDraft | SubscriptionActionMutationDraft;
  plan: Record<string, unknown> | null;
  receipt: SubscriptionActionResponseView;
}) => {
  if (input.receipt.state_status !== "indexing") {
    pendingSubscriptionReconciliations.delete(input.scopeKey);
    return;
  }
  pendingSubscriptionReconciliations.set(input.scopeKey, {
    toriiUrl: normalizeBaseUrl(input.toriiUrl),
    chainId: input.chainId,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
    accountId: input.accountId,
    subscriptionId: input.draft.subscription_id,
    action: input.draft.action,
    transactionHash: input.receipt.tx_hash_hex,
    expected:
      input.draft.action === "create"
        ? input.draft.resulting_subscription
        : input.draft.details.resulting_subscription,
    plan: input.plan,
    receipt: input.receipt,
  });
};

const normalizeSubscriptionMutationAction = (
  value: unknown,
): SubscriptionMutationActionView => {
  if (
    value === "create" ||
    value === "pause" ||
    value === "resume" ||
    value === "cancel" ||
    value === "keep" ||
    value === "charge_now"
  ) {
    return value;
  }
  throw new Error("Subscription reconciliation action is invalid.");
};

const createSubscriptionOnTorii = async (
  input: SubscriptionCreateInput,
): Promise<SubscriptionActionResponseView> => {
  let mutationScopeKey: string | null = null;
  try {
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl: input.toriiUrl,
      chainId: input.chainId,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
      accountId: input.accountId,
      feature: "subscriptionWrites",
      operation: "POST /v1/subscriptions",
    });
    const accountId = normalizeCanonicalAccountIdLiteral(
      input.accountId,
      "accountId",
      writeConnection.networkPrefix,
    );
    const subscriptionId = normalizeFirstReleaseSubscriptionId(
      input.subscriptionId,
    );
    mutationScopeKey = subscriptionMutationScopeKey({
      toriiUrl: input.toriiUrl,
      chainId: writeConnection.chainId,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId,
      subscriptionId,
    });
    beginSubscriptionMutation(mutationScopeKey);

    const planId = normalizeCanonicalAssetDefinitionId(input.planId);
    const firstChargeMs = normalizeOptionalPositiveInteger(
      input.firstChargeMs,
      "firstChargeMs",
    );
    const [plan, signingMaterial] = await Promise.all([
      getSubscriptionPlanFromTorii(input.toriiUrl, planId),
      resolveSigningMaterial({
        accountId,
        operationLabel: "Create subscription",
      }),
    ]);
    if (signingMaterial.signingAlgorithm !== DEFAULT_SIGNING_ALGORITHM) {
      throw new Error(
        "Subscription canonical authentication currently requires an Ed25519 wallet.",
      );
    }
    const privateKey = hexToBuffer(
      signingMaterial.privateKeyHex,
      "privateKeyHex",
    );
    const body: Record<string, unknown> = {
      authority: accountId,
      subscription_id: subscriptionId,
      plan_id: planId,
      ...(firstChargeMs === undefined
        ? {}
        : { first_charge_ms: firstChargeMs }),
    };
    const response = await postExactSubscriptionDraft({
      toriiUrl: input.toriiUrl,
      networkId: writeConnection.networkId,
      accountId,
      path: "/v1/subscriptions",
      body,
      privateKey,
      signingAlgorithm: signingMaterial.signingAlgorithm,
      label: "Create subscription draft",
    });
    const draft = decodeSubscriptionCreateMutationDraft(
      response.payload,
      {
        authority: accountId,
        subscriptionId,
        planId,
        plan,
        firstChargeMs,
        resolvedChargeWindow:
          firstChargeMs === undefined
            ? {
                requestStartedAtMs: response.requestStartedAtMs,
                responseReceivedAtMs: response.responseReceivedAtMs,
                clockSkewMs: SUBSCRIPTION_RESOLVED_TIME_CLOCK_SKEW_MS,
              }
            : undefined,
        networkPrefix: writeConnection.networkPrefix,
      },
      (payloadHex) =>
        decodeSubscriptionDraftInstruction(
          payloadHex,
          writeConnection.networkPrefix,
        ),
      (encodedAction) =>
        inspectSubscriptionDraftTriggerAction(
          encodedAction,
          writeConnection.networkPrefix,
        ),
    );
    const freshPlan = await getSubscriptionPlanFromTorii(
      input.toriiUrl,
      planId,
    );
    if (
      !subscriptionPlanSnapshotsMatch(
        plan,
        freshPlan,
        writeConnection.networkPrefix,
      )
    ) {
      throw new Error(
        "The live subscription plan changed while its authenticated draft was being reviewed.",
      );
    }
    const tx = await quoteAndSignInstructionTransaction({
      toriiUrl: input.toriiUrl,
      networkId: writeConnection.networkId,
      authority: accountId,
      networkPrefix: writeConnection.networkPrefix,
      instructions: draft.decoded_instructions,
      metadata: {},
      privateKey,
      privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
        signingMaterial.signingAlgorithm,
      ),
    });
    const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
      input.toriiUrl,
      tx.signedTransaction,
      {
        networkId: writeConnection.networkId,
        networkPrefix: writeConnection.networkPrefix,
        accountId,
        privateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
      },
    );
    const confirmation = await confirmSubscriptionResultingState({
      toriiUrl: input.toriiUrl,
      subscriptionId,
      networkPrefix: writeConnection.networkPrefix,
      expected: draft.resulting_subscription,
      plan: freshPlan,
    });
    const receipt = buildSubscriptionMutationReceipt(
      draft,
      submission,
      confirmation,
    );
    rememberSubscriptionReconciliation({
      scopeKey: mutationScopeKey,
      toriiUrl: input.toriiUrl,
      chainId: writeConnection.chainId,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId,
      draft,
      plan: freshPlan,
      receipt,
    });
    return receipt;
  } finally {
    if (mutationScopeKey) {
      inFlightSubscriptionMutations.delete(mutationScopeKey);
    }
  }
};

const postSubscriptionActionToTorii = async (
  input: SubscriptionActionInput,
  routeAction: "pause" | "resume" | "cancel" | "keep" | "charge-now",
  operationLabel: string,
): Promise<SubscriptionActionResponseView> => {
  const draftAction: SubscriptionActionDraftName =
    routeAction === "charge-now" ? "charge_now" : routeAction;
  let mutationScopeKey: string | null = null;
  try {
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl: input.toriiUrl,
      chainId: input.chainId,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
      accountId: input.accountId,
      feature: "subscriptionWrites",
      operation: `POST /v1/subscriptions/{subscription_id}/${routeAction}`,
    });
    const accountId = normalizeCanonicalAccountIdLiteral(
      input.accountId,
      "accountId",
      writeConnection.networkPrefix,
    );
    const subscriptionId = normalizeFirstReleaseSubscriptionId(
      input.subscriptionId,
    );
    mutationScopeKey = subscriptionMutationScopeKey({
      toriiUrl: input.toriiUrl,
      chainId: writeConnection.chainId,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId,
      subscriptionId,
    });
    beginSubscriptionMutation(mutationScopeKey);
    const chargeAtMs = normalizeOptionalPositiveInteger(
      input.chargeAtMs,
      "chargeAtMs",
    );
    const body = buildSubscriptionActionDraftBody(
      input,
      draftAction,
      accountId,
    );
    const [current, signingMaterial] = await Promise.all([
      getSubscriptionFromTorii({
        toriiUrl: input.toriiUrl,
        subscriptionId,
      }),
      resolveSigningMaterial({ accountId, operationLabel }),
    ]);
    if (signingMaterial.signingAlgorithm !== DEFAULT_SIGNING_ALGORITHM) {
      throw new Error(
        "Subscription canonical authentication currently requires an Ed25519 wallet.",
      );
    }
    const privateKey = hexToBuffer(
      signingMaterial.privateKeyHex,
      "privateKeyHex",
    );
    const path = `/v1/subscriptions/${encodeURIComponent(subscriptionId)}/${routeAction}`;
    const response = await postExactSubscriptionDraft({
      toriiUrl: input.toriiUrl,
      networkId: writeConnection.networkId,
      accountId,
      path,
      body,
      privateKey,
      signingAlgorithm: signingMaterial.signingAlgorithm,
      label: `${operationLabel} draft`,
    });
    const draft = decodeSubscriptionActionMutationDraft(
      response.payload,
      {
        authority: accountId,
        subscriptionId,
        action: draftAction,
        currentSubscription: current.subscription,
        currentPlan: current.plan,
        chargeAtMs,
        resolvedChargeWindow:
          chargeAtMs === undefined &&
          (draftAction === "resume" || draftAction === "charge_now")
            ? {
                requestStartedAtMs: response.requestStartedAtMs,
                responseReceivedAtMs: response.responseReceivedAtMs,
                clockSkewMs: SUBSCRIPTION_RESOLVED_TIME_CLOCK_SKEW_MS,
              }
            : undefined,
        cancelMode: input.cancelMode,
        networkPrefix: writeConnection.networkPrefix,
      },
      (payloadHex) =>
        decodeSubscriptionDraftInstruction(
          payloadHex,
          writeConnection.networkPrefix,
        ),
      (encodedAction) =>
        inspectSubscriptionDraftTriggerAction(
          encodedAction,
          writeConnection.networkPrefix,
        ),
    );
    const freshCurrent = await getSubscriptionFromTorii({
      toriiUrl: input.toriiUrl,
      subscriptionId,
    });
    if (
      !subscriptionStateSnapshotsMatch(
        current.subscription,
        freshCurrent.subscription,
        writeConnection.networkPrefix,
      )
    ) {
      throw new Error(
        "The live subscription state changed while its authenticated action draft was being reviewed.",
      );
    }
    const planUnchanged =
      current.plan === null || freshCurrent.plan === null
        ? current.plan === freshCurrent.plan
        : subscriptionPlanSnapshotsMatch(
            current.plan,
            freshCurrent.plan,
            writeConnection.networkPrefix,
          );
    if (!planUnchanged) {
      throw new Error(
        "The live subscription plan changed while its authenticated action draft was being reviewed.",
      );
    }
    const tx = await quoteAndSignInstructionTransaction({
      toriiUrl: input.toriiUrl,
      networkId: writeConnection.networkId,
      authority: accountId,
      networkPrefix: writeConnection.networkPrefix,
      instructions: draft.decoded_instructions,
      metadata: {},
      privateKey,
      privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
        signingMaterial.signingAlgorithm,
      ),
    });
    const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
      input.toriiUrl,
      tx.signedTransaction,
      {
        networkId: writeConnection.networkId,
        networkPrefix: writeConnection.networkPrefix,
        accountId,
        privateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
      },
    );
    const confirmation = await confirmSubscriptionResultingState({
      toriiUrl: input.toriiUrl,
      subscriptionId,
      networkPrefix: writeConnection.networkPrefix,
      expected: draft.details.resulting_subscription,
      plan: freshCurrent.plan,
    });
    const receipt = buildSubscriptionMutationReceipt(
      draft,
      submission,
      confirmation,
    );
    rememberSubscriptionReconciliation({
      scopeKey: mutationScopeKey,
      toriiUrl: input.toriiUrl,
      chainId: writeConnection.chainId,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId,
      draft,
      plan: freshCurrent.plan,
      receipt,
    });
    return receipt;
  } finally {
    if (mutationScopeKey) {
      inFlightSubscriptionMutations.delete(mutationScopeKey);
    }
  }
};

const reconcileSubscriptionMutationOnTorii = async (
  input: SubscriptionReconcileInput,
): Promise<SubscriptionActionResponseView> => {
  const writeConnection = await assertWriteConnectionMatchesEndpoint({
    toriiUrl: input.toriiUrl,
    chainId: input.chainId,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
    accountId: input.accountId,
    feature: "subscriptionWrites",
  });
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
    writeConnection.networkPrefix,
  );
  const subscriptionId = normalizeFirstReleaseSubscriptionId(
    input.subscriptionId,
  );
  const action = normalizeSubscriptionMutationAction(input.action);
  const transactionHash = trimString(input.transactionHash);
  if (!/^[0-9a-f]{64}$/u.test(transactionHash)) {
    throw new Error(
      "Subscription reconciliation transaction hash must be canonical lowercase 32-byte hex.",
    );
  }
  const scopeKey = subscriptionMutationScopeKey({
    toriiUrl: input.toriiUrl,
    chainId: writeConnection.chainId,
    networkId: writeConnection.networkId,
    networkPrefix: writeConnection.networkPrefix,
    accountId,
    subscriptionId,
  });
  const pending = pendingSubscriptionReconciliations.get(scopeKey);
  if (
    !pending ||
    pending.action !== action ||
    pending.transactionHash !== transactionHash
  ) {
    throw new Error(
      "No pending subscription reconciliation matches this endpoint, wallet, action, subscription, and finalized transaction.",
    );
  }

  const record = await getSubscriptionFromTorii({
    toriiUrl: input.toriiUrl,
    subscriptionId,
  });
  const confirmation = classifySubscriptionStateConfirmation({
    actual: record.subscription,
    expected: pending.expected,
    plan: pending.plan,
    invoice: record.invoice,
    subscriptionId,
    networkPrefix: writeConnection.networkPrefix,
  });
  if (confirmation === null) {
    return {
      ...pending.receipt,
      state_status: "indexing",
      reconciliation_message:
        "The transaction remains proven in a finalized block, but the live subscription projection does not yet match its exact reviewed result or an invoice-proven successor. Do not resubmit; refresh again to reconcile it.",
    };
  }

  const reconciled: SubscriptionActionResponseView = {
    ...pending.receipt,
    state_status: confirmation === "exact" ? "confirmed" : "advanced",
  };
  delete reconciled.reconciliation_message;
  pendingSubscriptionReconciliations.delete(scopeKey);
  return reconciled;
};

const getParametersFromTorii = (input: ToriiConfig) =>
  fetchJson(
    buildNexusEndpoint(input.toriiUrl, "/v1/parameters"),
    "Network parameters",
  );

const SORACLOUD_HF_LEASE_STATUS_PATH = "/v1/soracloud/hf/lease/status";
const SORACLOUD_HF_LEASE_JOIN_PATH = "/v1/soracloud/hf/lease/join";
const SORACLOUD_HF_LEASE_JOIN_WIRE_ID = "soracloud::JoinSoracloudHfSharedLease";

type SoraCloudMutationDraft = {
  ok: true;
  authority: string;
  signed_by: string;
  tx_instructions: Array<{ wire_id: string; payload_hex: string }>;
};

const normalizeSoraCloudMutationDraft = (
  value: unknown,
): SoraCloudMutationDraft => {
  if (!isPlainRecord(value)) {
    throw new Error("SoraCloud mutation draft must be an object.");
  }
  const exactKeys = ["ok", "authority", "signed_by", "tx_instructions"];
  if (
    exactKeys.some(
      (field) => !Object.prototype.hasOwnProperty.call(value, field),
    ) ||
    Object.keys(value).some((field) => !exactKeys.includes(field)) ||
    value.ok !== true ||
    typeof value.authority !== "string" ||
    !value.authority ||
    value.authority.trim() !== value.authority ||
    typeof value.signed_by !== "string" ||
    !value.signed_by ||
    value.signed_by.trim() !== value.signed_by ||
    !Array.isArray(value.tx_instructions) ||
    value.tx_instructions.length === 0
  ) {
    throw new Error("SoraCloud mutation draft has an invalid V1 shape.");
  }
  const instructions = value.tx_instructions.map((entry, index) => {
    if (
      !isPlainRecord(entry) ||
      Object.keys(entry).length !== 2 ||
      typeof entry.wire_id !== "string" ||
      !entry.wire_id ||
      entry.wire_id.trim() !== entry.wire_id ||
      typeof entry.payload_hex !== "string" ||
      !/^(?:[0-9a-f]{2})+$/u.test(entry.payload_hex)
    ) {
      throw new Error(
        `SoraCloud mutation draft instruction ${index} is not canonical.`,
      );
    }
    if (
      !Object.prototype.hasOwnProperty.call(entry, "wire_id") ||
      !Object.prototype.hasOwnProperty.call(entry, "payload_hex")
    ) {
      throw new Error(
        `SoraCloud mutation draft instruction ${index} has invalid fields.`,
      );
    }
    return {
      wire_id: entry.wire_id,
      payload_hex: entry.payload_hex,
    };
  });
  return {
    ok: true,
    authority: value.authority,
    signed_by: value.signed_by,
    tx_instructions: instructions,
  };
};

const encodeSoracloudCompactLength = (value: number): Buffer => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("SoraCloud Norito field length must be a safe integer.");
  }
  let remaining = BigInt(value);
  const bytes: number[] = [];
  do {
    let byte = Number(remaining & 0x7fn);
    remaining >>= 7n;
    if (remaining !== 0n) byte |= 0x80;
    bytes.push(byte);
  } while (remaining !== 0n);
  return Buffer.from(bytes);
};

const encodeSoracloudNoritoField = (payload: Uint8Array): Buffer => {
  const bytes = Buffer.from(payload);
  return Buffer.concat([encodeSoracloudCompactLength(bytes.length), bytes]);
};

const encodeSoracloudStringValue = (value: string): Buffer =>
  encodeSoracloudNoritoField(Buffer.from(value, "utf8"));

const encodeSoracloudOptionalStringValue = (value: string | null): Buffer =>
  value === null
    ? Buffer.of(0)
    : Buffer.concat([
        Buffer.of(1),
        encodeSoracloudNoritoField(encodeSoracloudStringValue(value)),
      ]);

const encodeSoracloudStorageClassValue = (
  value: SoraCloudStorageClassView,
): Buffer => {
  const discriminant = { hot: 0, warm: 1, cold: 2 }[value];
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32LE(discriminant, 0);
  return bytes;
};

const encodeSoracloudU64Value = (value: number): Buffer => {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error("SoraCloud lease_term_ms must be a positive safe integer.");
  }
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64LE(BigInt(value), 0);
  return bytes;
};

const encodeSoracloudHfLeaseJoinProvenancePayload = (
  payload: ReturnType<typeof buildSoracloudHfSharedLeaseJoinDraft>["payload"],
): Buffer => {
  const fields = [
    encodeSoracloudStringValue(payload.repo_id),
    encodeSoracloudStringValue(payload.revision),
    encodeSoracloudStringValue(payload.service_name),
    encodeSoracloudOptionalStringValue(payload.apartment_name),
    encodeSoracloudStorageClassValue(payload.storage_class),
    encodeSoracloudU64Value(payload.lease_term_ms),
    Buffer.from(
      encodeAssetDefinitionIdNoritoValue(
        payload.lease_asset_definition_id,
        "SoraCloud HF lease asset definition",
      ),
    ),
    Buffer.from(
      encodeQuantityNoritoValue(
        payload.base_fee,
        "SoraCloud HF lease base fee",
      ),
    ),
  ];
  return Buffer.concat(fields.map(encodeSoracloudNoritoField));
};

const normalizeSoraCloudHfLeaseReadContext = (
  input: SoraCloudHfLeaseStatusInput,
) => {
  const selector = normalizeSoraCloudHfLeaseSelector({
    repoId: input.repoId,
    revision: input.revision,
    storageClass: input.storageClass,
    leaseTermMs: input.leaseTermMs,
    accountId: input.accountId,
  });
  const networkId = NetworkId.parse(trimString(input.networkId)).literal;
  const networkPrefix = normalizeOptionalAccountNetworkPrefix(
    input.networkPrefix,
  );
  if (networkPrefix === undefined) {
    throw new Error("networkPrefix is required for SoraCloud.");
  }
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
    networkPrefix,
  );
  return { selector, networkId, networkPrefix, accountId };
};

const resolveSoraCloudSigningMaterial = async (
  accountId: string,
  operationLabel: string,
) => {
  const material = await resolveSigningMaterial({
    accountId,
    operationLabel,
  });
  return {
    material,
    privateKey: hexToBuffer(material.privateKeyHex, "privateKeyHex"),
  };
};

const buildSignedSoraCloudJsonRequest = async (input: {
  toriiUrl: string;
  accountId: string;
  networkId: string;
  method: "GET" | "POST";
  path: string;
  query?: URLSearchParams;
  body?: unknown;
  privateKey: Buffer;
  signingAlgorithm: string;
}) =>
  buildCanonicalJsonRequest({
    accountId: input.accountId,
    networkId: NetworkId.parse(input.networkId),
    method: input.method,
    path: input.path,
    baseUrl: normalizeBaseUrl(input.toriiUrl),
    ...(input.query ? { query: input.query } : {}),
    ...(input.body === undefined ? {} : { body: input.body }),
    sign: ({ message }) =>
      sign(message, input.privateKey, {
        algorithm: normalizeBridgeSigningAlgorithm(input.signingAlgorithm),
      }),
  });

const decodeExactSoraCloudJson = async (
  response: Response,
  label: string,
): Promise<unknown> => {
  if (response.headers.get("content-type") !== "application/json") {
    throw new Error(
      `${label} response Content-Type must be exactly application/json.`,
    );
  }
  try {
    return await response.json();
  } catch {
    throw new Error(`${label} response must contain exact JSON.`);
  }
};

const getSoraCloudHfLeaseStatusFromTorii = async (
  input: SoraCloudHfLeaseStatusInput,
): Promise<SoraCloudHfLeaseStatusResponseView> => {
  assertExactSoraCloudInputKeys(
    input,
    [
      "toriiUrl",
      "networkId",
      "networkPrefix",
      "accountId",
      "repoId",
      "revision",
      "storageClass",
      "leaseTermMs",
    ],
    "SoraCloud HF lease status input",
  );
  await requireTrustedReadIdentity(input);
  const context = normalizeSoraCloudHfLeaseReadContext(input);
  const { material, privateKey } = await resolveSoraCloudSigningMaterial(
    context.accountId,
    "Read SoraCloud HF lease status",
  );
  const query = buildSoraCloudHfLeaseStatusQuery({
    ...context.selector,
    accountId: context.accountId,
  });
  const request = await buildSignedSoraCloudJsonRequest({
    toriiUrl: input.toriiUrl,
    accountId: context.accountId,
    networkId: context.networkId,
    method: "GET",
    path: SORACLOUD_HF_LEASE_STATUS_PATH,
    query,
    privateKey,
    signingAlgorithm: material.signingAlgorithm,
  });
  const url = `${normalizeBaseUrl(input.toriiUrl)}${SORACLOUD_HF_LEASE_STATUS_PATH}?${query.toString()}`;
  const response = await nodeFetch(url, {
    method: request.method,
    headers: request.headers,
  });
  if (!response.ok) {
    throw await createApiRequestError(response, "SoraCloud HF lease status");
  }
  return normalizeSoraCloudHfLeaseStatusPayload(
    await decodeExactSoraCloudJson(response, "SoraCloud HF lease status"),
    {
      ...context.selector,
      accountId: context.accountId,
    },
  );
};

const requireExactSoraCloudJoinInstruction = (
  decoded: unknown,
  expected: {
    payload: ReturnType<typeof buildSoracloudHfSharedLeaseJoinDraft>["payload"];
    signer: string;
    signature: string;
  },
): Record<string, unknown> => {
  if (!isPlainRecord(decoded)) {
    throw new Error("SoraCloud lease draft instruction must be an object.");
  }
  const variants = Object.keys(decoded);
  if (
    variants.length !== 1 ||
    variants[0] !== "JoinSoracloudHfSharedLease" ||
    !isPlainRecord(decoded.JoinSoracloudHfSharedLease)
  ) {
    throw new Error(
      "SoraCloud lease draft must decode as exactly JoinSoracloudHfSharedLease.",
    );
  }
  const instruction = decoded.JoinSoracloudHfSharedLease;
  const expectedKeys = [
    "repo_id",
    "resolved_revision",
    "service_name",
    "apartment_name",
    "storage_class",
    "lease_term_ms",
    "lease_asset_definition_id",
    "base_fee",
    "provenance",
  ];
  if (
    expectedKeys.some(
      (field) => !Object.prototype.hasOwnProperty.call(instruction, field),
    ) ||
    Object.keys(instruction).some((field) => !expectedKeys.includes(field))
  ) {
    throw new Error("SoraCloud lease draft instruction has invalid fields.");
  }
  const storageClass = instruction.storage_class;
  const expectedStorageClass =
    expected.payload.storage_class[0].toUpperCase() +
    expected.payload.storage_class.slice(1);
  if (
    !isPlainRecord(storageClass) ||
    Object.keys(storageClass).length !== 2 ||
    storageClass.type !== expectedStorageClass ||
    storageClass.value !== null
  ) {
    throw new Error("SoraCloud lease draft storage class does not match.");
  }
  const provenance = instruction.provenance;
  if (
    !isPlainRecord(provenance) ||
    Object.keys(provenance).length !== 2 ||
    provenance.signer !== expected.signer ||
    provenance.signature !== expected.signature
  ) {
    throw new Error("SoraCloud lease draft provenance does not match.");
  }
  const comparisons: Array<[unknown, unknown, string]> = [
    [instruction.repo_id, expected.payload.repo_id, "repo_id"],
    [
      instruction.resolved_revision,
      expected.payload.revision,
      "resolved_revision",
    ],
    [instruction.service_name, expected.payload.service_name, "service_name"],
    [
      instruction.apartment_name,
      expected.payload.apartment_name,
      "apartment_name",
    ],
    [
      instruction.lease_term_ms,
      expected.payload.lease_term_ms,
      "lease_term_ms",
    ],
    [
      instruction.lease_asset_definition_id,
      expected.payload.lease_asset_definition_id,
      "lease_asset_definition_id",
    ],
    [instruction.base_fee, expected.payload.base_fee, "base_fee"],
  ];
  const mismatch = comparisons.find(([actual, wanted]) => actual !== wanted);
  if (mismatch) {
    throw new Error(
      `SoraCloud lease draft ${mismatch[2]} does not match the reviewed join.`,
    );
  }
  return decoded;
};

const joinSoraCloudHfLeaseOnTorii = async (
  input: SoraCloudHfLeaseJoinInput,
): Promise<TransactionSubmissionResultView> => {
  assertExactSoraCloudInputKeys(
    input,
    [
      "toriiUrl",
      "chainId",
      "networkId",
      "networkPrefix",
      "accountId",
      "repoId",
      "revision",
      "serviceName",
      "apartmentName",
      "storageClass",
      "leaseTermMs",
      "leaseAssetDefinitionId",
      "baseFee",
    ],
    "SoraCloud HF lease join input",
  );
  const context = normalizeSoraCloudHfLeaseReadContext(input);
  const leaseAssetDefinitionId = normalizeAssetDefinitionId(
    input.leaseAssetDefinitionId,
    "leaseAssetDefinitionId",
  );
  const draft = buildSoracloudHfSharedLeaseJoinDraft({
    repoId: context.selector.repoId,
    revision: context.selector.revision,
    serviceName: input.serviceName,
    apartmentName: input.apartmentName,
    storageClass: context.selector.storageClass,
    leaseTermMs: context.selector.leaseTermMs,
    leaseAssetDefinitionId,
    baseFee: input.baseFee,
  });
  const writeConnection = await assertWriteConnectionMatchesEndpoint({
    toriiUrl: input.toriiUrl,
    chainId: input.chainId,
    networkId: context.networkId,
    networkPrefix: context.networkPrefix,
    accountId: context.accountId,
    feature: "soraCloudLeases",
  });
  const approved = Boolean(
    await ipcRenderer.invoke(SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL, {
      accountId: context.accountId,
      toriiUrl: normalizeBaseUrl(input.toriiUrl),
      networkId: writeConnection.networkId,
      repoId: context.selector.repoId,
      revision: context.selector.revision,
      serviceName: input.serviceName,
      apartmentName: input.apartmentName,
      storageClass: context.selector.storageClass,
      leaseTermMs: context.selector.leaseTermMs,
      leaseAssetDefinitionId,
      baseFee: input.baseFee,
    }),
  );
  if (!approved) {
    throw new Error("SoraCloud HF lease join was rejected.");
  }
  const { material, privateKey } = await resolveSoraCloudSigningMaterial(
    context.accountId,
    "Join SoraCloud HF shared lease",
  );
  const signer = publicKeyMultihash(
    publicKeyFromPrivate(privateKey, {
      algorithm: normalizeBridgeSigningAlgorithm(material.signingAlgorithm),
    }),
    { algorithm: normalizeBridgeSigningAlgorithm(material.signingAlgorithm) },
  );
  const signature = Buffer.from(
    sign(
      encodeSoracloudHfLeaseJoinProvenancePayload(draft.payload),
      privateKey,
      {
        algorithm: normalizeBridgeSigningAlgorithm(material.signingAlgorithm),
      },
    ),
  )
    .toString("hex")
    .toUpperCase();
  const body = assembleSoracloudHfSharedLeaseJoinRequest(draft, {
    join: { signer, signature },
  });
  const request = await buildSignedSoraCloudJsonRequest({
    toriiUrl: input.toriiUrl,
    accountId: context.accountId,
    networkId: writeConnection.networkId,
    method: "POST",
    path: SORACLOUD_HF_LEASE_JOIN_PATH,
    body,
    privateKey,
    signingAlgorithm: material.signingAlgorithm,
  });
  const response = await nodeFetch(
    `${normalizeBaseUrl(input.toriiUrl)}${SORACLOUD_HF_LEASE_JOIN_PATH}`,
    request,
  );
  if (!response.ok) {
    throw await createApiRequestError(
      response,
      "Join SoraCloud HF shared lease",
    );
  }
  const mutation = normalizeSoraCloudMutationDraft(
    await decodeExactSoraCloudJson(response, "SoraCloud HF lease join"),
  );
  if (
    mutation.authority !== context.accountId ||
    mutation.signed_by !== signer
  ) {
    throw new Error(
      "SoraCloud lease mutation authority does not match the wallet signature.",
    );
  }
  if (
    mutation.tx_instructions.length !== 1 ||
    mutation.tx_instructions[0].wire_id !== SORACLOUD_HF_LEASE_JOIN_WIRE_ID
  ) {
    throw new Error(
      "SoraCloud lease join must return exactly one typed JoinSoracloudHfSharedLease instruction.",
    );
  }
  const instruction = requireExactSoraCloudJoinInstruction(
    noritoDecodeInstruction(
      Buffer.from(mutation.tx_instructions[0].payload_hex, "hex"),
      writeConnection.networkPrefix,
    ),
    { payload: draft.payload, signer, signature },
  );
  const transaction = await quoteAndSignInstructionTransaction({
    toriiUrl: input.toriiUrl,
    networkId: writeConnection.networkId,
    authority: context.accountId,
    networkPrefix: writeConnection.networkPrefix,
    instructions: [instruction],
    metadata: {},
    privateKey,
    privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
      material.signingAlgorithm,
    ),
  });
  const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
    input.toriiUrl,
    transaction.signedTransaction,
    {
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId: context.accountId,
      privateKey,
      signingAlgorithm: material.signingAlgorithm,
    },
  );
  return transactionSubmissionResult(submission);
};

const rejectUnsupportedSoraCloudHfLeaseMutation = (
  input: unknown,
  operation: "leave" | "renew",
  expectedKeys: readonly string[],
): never => {
  assertExactSoraCloudInputKeys(
    input,
    expectedKeys,
    `SoraCloud HF lease ${operation} input`,
  );
  throw new Error(
    `SoraCloud HF lease ${operation} is unavailable: ${SORACLOUD_HF_LEASE_TYPED_CODEC_ERROR}`,
  );
};

const leaveSoraCloudHfLeaseOnTorii = async (
  input: SoraCloudHfLeaseLeaveInput,
): Promise<TransactionSubmissionResultView> =>
  rejectUnsupportedSoraCloudHfLeaseMutation(input, "leave", [
    "toriiUrl",
    "chainId",
    "networkId",
    "networkPrefix",
    "accountId",
    "repoId",
    "revision",
    "storageClass",
    "leaseTermMs",
    "serviceName",
    "apartmentName",
  ]);

const renewSoraCloudHfLeaseOnTorii = async (
  input: SoraCloudHfLeaseRenewInput,
): Promise<TransactionSubmissionResultView> =>
  rejectUnsupportedSoraCloudHfLeaseMutation(input, "renew", [
    "toriiUrl",
    "chainId",
    "networkId",
    "networkPrefix",
    "accountId",
    "repoId",
    "revision",
    "serviceName",
    "apartmentName",
    "storageClass",
    "leaseTermMs",
    "leaseAssetDefinitionId",
    "baseFee",
  ]);

const fetchExplorerAssetDefinitionSnapshot = async (
  toriiUrlRaw: string,
  assetDefinitionId: string,
  auth: CanonicalExplorerReadAuth,
  signal?: AbortSignal,
) => {
  const payload = await fetchCanonicalExplorerJson({
    toriiUrl: toriiUrlRaw,
    path: `/v1/explorer/asset-definitions/${encodeURIComponent(assetDefinitionId)}/snapshot`,
    label: "Explorer asset definition snapshot",
    auth,
    signal,
  });
  const normalized = normalizeExplorerAssetDefinitionSnapshotPayload(payload);
  if (normalized.definitionId !== assetDefinitionId) {
    throw new Error(
      "Explorer asset definition snapshot identity did not match the request.",
    );
  }
  return normalized;
};

const fetchExplorerAssetDefinitionEconometrics = async (
  toriiUrlRaw: string,
  assetDefinitionId: string,
  auth: CanonicalExplorerReadAuth,
  signal?: AbortSignal,
) => {
  const payload = await fetchCanonicalExplorerJson({
    toriiUrl: toriiUrlRaw,
    path: `/v1/explorer/asset-definitions/${encodeURIComponent(assetDefinitionId)}/econometrics`,
    label: "Explorer asset definition econometrics",
    auth,
    signal,
  });
  const normalized =
    normalizeExplorerAssetDefinitionEconometricsPayload(payload);
  if (normalized.definitionId !== assetDefinitionId) {
    throw new Error(
      "Explorer asset definition econometrics identity did not match the request.",
    );
  }
  return normalized;
};

const fetchExplorerTransactionRejectionReason = async (
  toriiUrl: string,
  hashHex: string,
  auth: CanonicalExplorerReadAuth,
) => {
  let payload: unknown;
  try {
    payload = await fetchCanonicalExplorerJson({
      toriiUrl,
      path: `/v1/explorer/transactions/${encodeURIComponent(hashHex)}`,
      label: `Explorer transaction ${hashHex}`,
      auth,
    });
  } catch {
    return null;
  }
  return extractExplorerTransactionRejectionReason(payload);
};

const buildTransactionFinalityFailureError = async (
  toriiUrl: string,
  hashHex: string,
  statusKind: string,
  auth: CanonicalExplorerReadAuth,
) => {
  const reason = await fetchExplorerTransactionRejectionReason(
    toriiUrl,
    hashHex,
    auth,
  );
  return new Error(
    `Transaction ${hashHex} ${statusKind.toLowerCase()} before finalized success.${
      reason ? ` ${reason}` : ""
    }`,
  );
};

const readCommittedTransactionFee = (
  payload: unknown,
): TransactionFeeLike | null => {
  const fee = readTransactionFee(payload);
  return fee && trimString(fee.amount) ? fee : null;
};

const fetchCommittedTransactionFee = async (
  toriiUrl: string,
  hashHex: string,
  statusPayload: unknown,
  auth: CanonicalExplorerReadAuth,
): Promise<TransactionFeeLike | null> => {
  const statusFee = readCommittedTransactionFee(statusPayload);
  if (statusFee) {
    return statusFee;
  }

  try {
    const explorerDetail = await fetchCanonicalExplorerJson({
      toriiUrl,
      path: `/v1/explorer/transactions/${encodeURIComponent(hashHex)}`,
      label: `Explorer transaction ${hashHex}`,
      auth,
    });
    return readCommittedTransactionFee(explorerDetail);
  } catch {
    return null;
  }
};

const transactionSubmissionResult = (submission: {
  hash: string;
  fee?: TransactionFeeView | null;
  finality: TransactionFinalityProof;
}): TransactionSubmissionResultView => ({
  hash: submission.hash,
  ...(submission.fee ? { fee: submission.fee } : {}),
  finality: submission.finality,
});

const waitForTransactionFinalizedInBlock = async (
  toriiUrl: string,
  hashHex: string,
  auth: CanonicalExplorerReadAuth,
  options: {
    timeoutMs?: number;
    signal?: AbortSignal;
    terminalFailure?: (statusKind: string) => Promise<Error>;
  } = {},
) => {
  const client = getClient(toriiUrl, undefined, {
    networkId: auth.networkId,
    networkPrefix: auth.networkPrefix,
  });
  const signal = options.signal;
  const evidence = await waitForFinalizedTransaction({
    hashHex,
    timeoutMs: options.timeoutMs ?? TRANSACTION_FINALITY_TIMEOUT_MS,
    intervalMs: TRANSACTION_FINALITY_INTERVAL_MS,
    getGlobalStatus: () =>
      client.getTransactionStatus(hashHex, { scope: "global", signal }),
    getExplorerTransaction: () =>
      fetchCanonicalExplorerJson({
        toriiUrl,
        path: `/v1/explorer/transactions/${encodeURIComponent(hashHex)}`,
        label: `Explorer transaction ${hashHex}`,
        auth,
        signal,
      }),
    getExplorerBlock: (blockHeight) =>
      fetchCanonicalExplorerJson({
        toriiUrl,
        path: `/v1/explorer/blocks/${encodeURIComponent(String(blockHeight))}`,
        label: `Explorer block ${blockHeight}`,
        auth,
        signal,
      }),
    wait: (delayMs) => waitForMs(delayMs, signal),
    buildTerminalFailure: (statusKind) =>
      options.terminalFailure?.(statusKind) ??
      buildTransactionFinalityFailureError(toriiUrl, hashHex, statusKind, auth),
  });
  const fee = await fetchCommittedTransactionFee(
    toriiUrl,
    hashHex,
    evidence.statusPayload,
    auth,
  );
  return {
    fee,
    finality: evidence.proof,
  };
};

const submitSignedTransactionAndWaitForFinalizedBlock = async (
  toriiUrl: string,
  signedTransaction: Buffer,
  signer: CanonicalExplorerReadAuth & { signingAlgorithm: string },
) => {
  if (
    normalizeBridgeSigningAlgorithm(signer.signingAlgorithm) !==
    DEFAULT_SIGNING_ALGORITHM
  ) {
    throw new Error(
      "Transaction finality authentication requires an Ed25519 wallet.",
    );
  }
  const submission = await submitSignedTransactionAsVersioned(
    toriiUrl,
    signedTransaction,
  );
  const finalized = await waitForTransactionFinalizedInBlock(
    toriiUrl,
    submission.hash,
    signer,
  );
  return {
    ...submission,
    ...(finalized.fee ? { fee: finalized.fee } : {}),
    finality: finalized.finality,
  };
};

const hashSignedTransactionHex = (signedTransaction: Buffer) => {
  const hash = hashSignedTransaction(signedTransaction, { encoding: "hex" });
  return Buffer.isBuffer(hash) ? hash.toString("hex") : hash;
};

const submitSignedTransactionAsVersioned = async (
  toriiUrl: string,
  signedTransaction: Buffer,
) => {
  const signedTransactionBuffer = binaryToBuffer(signedTransaction);
  const client = getClient(toriiUrl);
  const submission = await client.submitTransaction(signedTransactionBuffer);
  return {
    hash: hashSignedTransactionHex(signedTransactionBuffer),
    submission,
  };
};

const quoteAndSignInstructionTransaction = async (input: {
  toriiUrl: string;
  networkId: string;
  authority: string;
  networkPrefix: number;
  instructions: object[];
  privateKey: Buffer;
  privateKeyAlgorithm: string;
  metadata?: Record<string, unknown>;
  creationTimeMs?: number;
  ttlMs?: number;
  nonce?: number;
}) => {
  const request = buildCanonicalInstructionFeeQuoteRequest({
    networkId: input.networkId,
    authority: input.authority,
    networkPrefix: input.networkPrefix,
    instructions: input.instructions,
    privateKey: input.privateKey,
    metadata: input.metadata,
    creationTimeMs: input.creationTimeMs,
    ttlMs: input.ttlMs,
    nonce: input.nonce,
  });
  const quote = await getClient(input.toriiUrl, undefined, {
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
  }).quoteFees(request.payload, {
    canonicalAuth: request.canonicalAuth,
  });
  return signQuotedTransactionPayload({
    payload: request.payload,
    quotedFeePayment: quote.intent,
    networkId: NetworkId.parse(input.networkId),
    privateKey: input.privateKey,
    privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
      input.privateKeyAlgorithm,
    ),
  });
};

const withAssetTransferSigningMaterial = async <T>(
  context: AssetTransferContext,
  run: (
    privateKey: Buffer,
    signingAlgorithm: typeof DEFAULT_SIGNING_ALGORITHM,
  ) => Promise<T> | T,
): Promise<T> => {
  const material = await resolveSigningMaterial({
    accountId: context.accountId,
    operationLabel: "Asset transfer",
  });
  if (material.signingAlgorithm !== DEFAULT_SIGNING_ALGORITHM) {
    throw new Error("Asset transfers currently require an Ed25519 wallet.");
  }
  const privateKey = hexToBuffer(material.privateKeyHex, "privateKeyHex");
  try {
    return await run(privateKey, material.signingAlgorithm);
  } finally {
    privateKey.fill(0);
  }
};

const prepareAssetTransferDraft = async (
  input: PrepareAssetTransferInput,
  signal: AbortSignal,
) => {
  assertNoRendererWalletSigningFields(input, "Asset transfer");
  const allowedFields = new Set([
    "toriiUrl",
    "chainId",
    "networkId",
    "networkPrefix",
    "accountId",
    "assetDefinitionId",
    "destinationAccountId",
    "quantity",
    "memo",
  ]);
  if (Object.keys(input).some((key) => !allowedFields.has(key))) {
    throw new Error("Asset transfer contains unsupported fields.");
  }
  const quantity = requirePositiveCanonicalQuantity(input.quantity);
  if (
    input.memo !== undefined &&
    (typeof input.memo !== "string" || input.memo.length > 256)
  ) {
    throw new Error("Memo must contain at most 256 characters.");
  }
  const memo = input.memo?.trim() || null;
  const writeConnection = await assertWriteConnectionMatchesEndpoint({
    toriiUrl: input.toriiUrl,
    chainId: input.chainId,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
    accountId: input.accountId,
    feature: "assetTransfers",
  });
  signal.throwIfAborted();
  const assetDefinitionId = normalizeCanonicalAssetDefinitionId(
    input.assetDefinitionId,
  );
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
    writeConnection.networkPrefix,
  );
  const context: AssetTransferContext = {
    ...writeConnection,
    toriiUrl: input.toriiUrl,
    accountId,
  };
  const destinationAccountId = (
    await resolveAccountAliasSelector({
      toriiUrl: input.toriiUrl,
      alias: input.destinationAccountId,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId,
    })
  ).accountId;
  signal.throwIfAborted();
  const sourceAssetHoldingLiteral = buildAssetHoldingIdLiteral({
    assetDefinitionId,
    accountId,
  });
  if (!sourceAssetHoldingLiteral) {
    throw new Error(
      "Unable to build the source holding for the canonical asset definition.",
    );
  }
  const sourceAssetHoldingId = normalizeAssetHoldingId(
    sourceAssetHoldingLiteral,
    "sourceAssetHoldingId",
  );
  return withAssetTransferSigningMaterial(context, async (privateKey) => {
    signal.throwIfAborted();
    const request = buildCanonicalInstructionFeeQuoteRequest({
      networkId: context.networkId,
      networkPrefix: context.networkPrefix,
      authority: accountId,
      instructions: [
        buildTransferAssetInstruction({
          sourceAssetHoldingId,
          quantity,
          destinationAccountId,
        }),
      ],
      metadata: memo ? { memo } : {},
      privateKey,
    });
    const quote = await getClient(
      context.toriiUrl,
      undefined,
      context,
    ).quoteFees(request.payload, {
      canonicalAuth: request.canonicalAuth,
      signal,
    });
    return {
      context,
      transfer: { destinationAccountId, assetDefinitionId, quantity, memo },
      draft: request.payload,
      quote,
    };
  });
};

const assetTransferReviews = new AssetTransferReviewBoundary({
  prepare: prepareAssetTransferDraft,
  async verifyContext(context, signal) {
    await assertWriteConnectionMatchesEndpoint({
      ...context,
      feature: "assetTransfers",
    });
    signal.throwIfAborted();
  },
  quote: (draft, context, signal) =>
    withAssetTransferSigningMaterial(context, (privateKey) =>
      getClient(context.toriiUrl, undefined, context).quoteFees(draft, {
        canonicalAuth: { accountId: context.accountId, privateKey },
        signal,
      }),
    ),
  sign: (draft, quote, context) =>
    withAssetTransferSigningMaterial(
      context,
      (privateKey, signingAlgorithm) => {
        const signed = signQuotedTransactionPayload({
          payload: draft,
          quotedFeePayment: quote.intent,
          networkId: NetworkId.parse(context.networkId),
          privateKey,
          privateKeyAlgorithm: signingAlgorithm,
        });
        return {
          signedTransaction: signed.signedTransaction,
          hash: hashSignedTransactionHex(signed.signedTransaction),
        };
      },
    ),
  async submit(signedTransaction, context) {
    await getClient(context.toriiUrl).submitTransaction(signedTransaction);
  },
  waitForFinality: (hash, context) =>
    withAssetTransferSigningMaterial(context, async (privateKey) => {
      const auth = { ...context, privateKey };
      const finalized = await waitForTransactionFinalizedInBlock(
        context.toriiUrl,
        hash,
        auth,
        {
          terminalFailure: async (statusKind) => {
            const error = await buildTransactionFinalityFailureError(
              context.toriiUrl,
              hash,
              statusKind,
              auth,
            );
            return new AssetTransferRejectedError(error.message);
          },
        },
      );
      return transactionSubmissionResult({ hash, ...finalized });
    }),
  decodeQuantity: parseCanonicalQuantity,
});

window.addEventListener("pagehide", () => assetTransferReviews.cancel({}));

const submitInstructionTransaction = async (input: {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  authorityAccountId: string;
  networkPrefix: number;
  instruction:
    | Record<string, unknown>
    | ((authority: string) => Record<string, unknown>);
}) => {
  const chainId = input.chainId.trim();
  if (!chainId) {
    throw new Error("chainId is required.");
  }
  const writeConnection = await assertWriteConnectionMatchesEndpoint({
    toriiUrl: input.toriiUrl,
    chainId,
    networkId: input.networkId,
    networkPrefix: input.networkPrefix,
    accountId: input.authorityAccountId,
    feature: "stakingWrites",
  });
  const wireInput = resolveCanonicalInstructionWireInput({
    authorityAccountId: input.authorityAccountId,
    networkPrefix: writeConnection.networkPrefix,
    instruction: input.instruction,
  });
  const signingMaterial = await resolveSigningMaterial({
    accountId: wireInput.authority,
    operationLabel: "Transaction submission",
  });
  const privateKey = hexToBuffer(
    signingMaterial.privateKeyHex,
    "privateKeyHex",
  );
  const tx = await quoteAndSignInstructionTransaction({
    toriiUrl: input.toriiUrl,
    networkId: writeConnection.networkId,
    authority: wireInput.authority,
    networkPrefix: writeConnection.networkPrefix,
    instructions: [wireInput.instruction],
    metadata: {},
    privateKey,
    privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
      signingMaterial.signingAlgorithm,
    ),
  });
  const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
    input.toriiUrl,
    tx.signedTransaction,
    {
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      accountId: wireInput.authority,
      privateKey,
      signingAlgorithm: signingMaterial.signingAlgorithm,
    },
  );
  return transactionSubmissionResult(submission);
};

const fetchGovernanceCapabilities = async (input: {
  toriiUrl: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
}): Promise<GovernanceCapabilitiesV1> => {
  await requireTrustedReadIdentity(input);
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
    input.networkPrefix,
  );
  const signingMaterial = await resolveSigningMaterial({
    accountId,
    operationLabel: "Governance capabilities",
  });
  const path = "/v1/gov/capabilities";
  const privateKey = hexToBuffer(
    signingMaterial.privateKeyHex,
    "privateKeyHex",
  );
  let headers;
  try {
    ({ headers } = await buildCanonicalJsonRequest({
      accountId,
      networkId: NetworkId.parse(input.networkId),
      method: "GET",
      path,
      baseUrl: normalizeBaseUrl(input.toriiUrl),
      sign: ({ message }) =>
        sign(message, privateKey, {
          algorithm: normalizeBridgeSigningAlgorithm(
            signingMaterial.signingAlgorithm,
          ),
        }),
    }));
  } finally {
    privateKey.fill(0);
  }
  const response = await nodeFetch(buildNexusEndpoint(input.toriiUrl, path), {
    method: "GET",
    headers,
    redirect: "error",
  });
  if (!response.ok) {
    throw await createApiRequestError(response, "Governance capabilities");
  }
  return parseGovernanceCapabilitiesV1(await response.json());
};

const fetchAccountAssetsList = async (
  input: AccountAssetsInput,
): Promise<AssetsResponse> => {
  const { accountId, client, canonicalAuth } =
    await resolveAuthenticatedAccountRead(input);
  try {
    const assetFilter =
      input.assetDefinitionId === undefined
        ? undefined
        : normalizeCanonicalAssetDefinitionId(input.assetDefinitionId);
    const limit = input.limit ?? 50;
    const page = await client.accountAssets(accountId).list(
      {
        limit,
        cursor: input.cursor,
        includeTotal: true,
        ...(assetFilter
          ? { filter: { op: "eq", args: ["asset", assetFilter] } }
          : {}),
      },
      { canonicalAuth },
    );
    validateAccountAssetsPage(page, accountId, assetFilter, limit);
    return page;
  } finally {
    canonicalAuth.privateKey.fill(0);
  }
};

const fetchAccountTransactionList = async (
  input: AccountTransactionsInput,
): Promise<TransactionsResponse> => {
  const { accountId, client, canonicalAuth } =
    await resolveAuthenticatedAccountRead(input);
  try {
    return await client
      .accountTransactions(accountId)
      .list({ limit: input.limit, cursor: input.cursor }, { canonicalAuth });
  } finally {
    canonicalAuth.privateKey.fill(0);
  }
};

const assertIrohaConnectWalletContext = async (
  context: IrohaConnectWalletContext,
): Promise<IrohaConnectWalletContext> => {
  const writeConnection = await assertWriteConnectionMatchesEndpoint({
    toriiUrl: context.toriiUrl,
    chainId: context.chainId,
    networkId: context.networkId,
    networkPrefix: context.networkPrefix,
    accountId: context.accountId,
    feature: "irohaConnectSessions",
  });
  return {
    toriiUrl: normalizeBaseUrl(context.toriiUrl),
    chainId: writeConnection.chainId,
    networkId: writeConnection.networkId,
    networkPrefix: writeConnection.networkPrefix,
    accountId: normalizeCanonicalAccountIdLiteral(
      context.accountId,
      "accountId",
      writeConnection.networkPrefix,
    ),
  };
};

const withPrivateKeyBuffer = <T>(
  privateKeyHex: string,
  label: string,
  operation: (privateKey: Buffer) => T,
): T => {
  const privateKey = hexToBuffer(privateKeyHex, label);
  try {
    return operation(privateKey);
  } finally {
    privateKey.fill(0);
  }
};

const assertApprovedIrohaConnectSigningContext = async (
  approvedContext: IrohaConnectWalletContext,
): Promise<IrohaConnectWalletContext> =>
  requireSameIrohaConnectWalletContext(
    approvedContext,
    await assertIrohaConnectWalletContext(approvedContext),
  );

const signExactIrohaConnectMessage = async (
  context: IrohaConnectWalletContext,
  message: Uint8Array,
) => {
  const approvedContext =
    await assertApprovedIrohaConnectSigningContext(context);
  if (message.length === 0) {
    throw new Error("IrohaConnect signing message is empty.");
  }
  const signingMaterial = await resolveSigningMaterial({
    accountId: approvedContext.accountId,
    operationLabel: "IrohaConnect signing",
  });
  const algorithmCode = getConnectSigningAlgorithmCode(
    signingMaterial.signingAlgorithm,
  );
  if (algorithmCode !== 0) {
    throw new Error(
      "IrohaConnect current v1 wallet signatures require Ed25519.",
    );
  }
  return withPrivateKeyBuffer(
    signingMaterial.privateKeyHex,
    "privateKeyHex",
    (privateKey) => {
      const signature = Buffer.from(
        sign(Buffer.from(message), privateKey, {
          algorithm: normalizeBridgeSigningAlgorithm(
            signingMaterial.signingAlgorithm,
          ),
        }),
      );
      return {
        algorithmCode,
        algorithmLabel: signingAlgorithmLabel(signingMaterial.signingAlgorithm),
        signatureHex: toHex(signature),
        signatureBase64: signature.toString("base64"),
      };
    },
  );
};

// Public, unsigned committed-state read. The boundary calls this only with a
// context `assertIrohaConnectWalletContext` has just verified, so the endpoint
// is not inspected a second time here. The lookup bounds every attempt at the
// transport and returns `null` for the endpoint's 404: the account has no
// registered off-chain signing key.
const fetchIrohaConnectAccountSigningKey = (
  verifiedContext: IrohaConnectWalletContext,
): Promise<RegisteredAccountSigningKey | null> =>
  fetchRegisteredAccountSigningKey({
    toriiUrl: normalizeBaseUrl(verifiedContext.toriiUrl),
    accountId: normalizeCanonicalAccountIdLiteral(
      verifiedContext.accountId,
      "accountId",
      verifiedContext.networkPrefix,
    ),
  });

const resolveIrohaConnectOffchainSigningMaterial = async (
  context: IrohaConnectWalletContext,
) => {
  const approvedContext =
    await assertApprovedIrohaConnectSigningContext(context);
  const signingMaterial = await resolveSigningMaterial({
    accountId: approvedContext.accountId,
    operationLabel: "IrohaConnect signing",
  });
  return { approvedContext, signingMaterial };
};

// The off-chain signing key is derived from the vault-held account secret
// inside this boundary; only its public half and signatures ever leave it.
const resolveIrohaConnectWalletSigningPublicKey = async (
  context: IrohaConnectWalletContext,
) => {
  const { signingMaterial } =
    await resolveIrohaConnectOffchainSigningMaterial(context);
  return withPrivateKeyBuffer(
    signingMaterial.privateKeyHex,
    "privateKeyHex",
    (accountPrivateKey) =>
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
      }),
  );
};

const signIrohaConnectRawRequest = async (
  context: IrohaConnectWalletContext,
  request: {
    domainTag: string;
    bytes: Uint8Array;
    signingKey: RegisteredAccountSigningKey;
  },
) => {
  const { approvedContext, signingMaterial } =
    await resolveIrohaConnectOffchainSigningMaterial(context);
  return withPrivateKeyBuffer(
    signingMaterial.privateKeyHex,
    "privateKeyHex",
    (accountPrivateKey) => {
      // The envelope binds the approved session's NetworkId and account,
      // never values observed after approval.
      const signature = signConnectRawRequestV1({
        accountPrivateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
        networkId: approvedContext.networkId,
        networkPrefix: approvedContext.networkPrefix,
        accountId: approvedContext.accountId,
        signingKey: request.signingKey,
        domainTag: request.domainTag,
        bytes: request.bytes,
      });
      return {
        algorithmCode: getConnectSigningAlgorithmCode(
          DEFAULT_SIGNING_ALGORITHM,
        ),
        algorithmLabel: signingAlgorithmLabel(DEFAULT_SIGNING_ALGORITHM),
        signatureHex: toHex(signature),
        signatureBase64: signature.toString("base64"),
      };
    },
  );
};

const irohaConnectBoundary = new IrohaConnectBoundary({
  assertContext: assertIrohaConnectWalletContext,
  authorize: async (confirmation) =>
    (await ipcRenderer.invoke(
      IROHA_CONNECT_CONFIRMATION_CHANNEL,
      confirmation,
    )) === true,
  // The review runs in the main process's worker thread (Electron renderers
  // cannot start Node workers). It receives a copy of the payload bytes and
  // the session's public constraints only; preload re-derives the payload
  // hash and the boundary re-checks every binding.
  reviewTransaction: createOffThreadConnectTransactionReviewer(
    (channel, input) => ipcRenderer.invoke(channel, input),
  ),
  sign: signExactIrohaConnectMessage,
  // Raw requests are signed by the registered off-chain signing key over the
  // off-chain envelope, never by the controller key over the bare bytes.
  resolveAccountSigningKey: fetchIrohaConnectAccountSigningKey,
  walletSigningPublicKey: resolveIrohaConnectWalletSigningPublicKey,
  signRaw: signIrohaConnectRawRequest,
});

const api: IrohaBridge = {
  ...appearanceBridge,
  openEncryptedBackup() {
    return ipcRenderer.invoke("wallet-files:open-backup");
  },
  readSavedEncryptedBackup() {
    return ipcRenderer.invoke("wallet-files:read-saved-backup");
  },
  exportEncryptedBackup(input) {
    return backupReviews.export(input);
  },
  prepareEncryptedBackupImport(input) {
    if (NetworkId.parse(input.networkId).literal !== input.networkId)
      throw new Error("A canonical network identifier is required.");
    return backupReviews.prepareImport(input);
  },
  confirmEncryptedBackupImport(input) {
    return backupReviews.confirmImport(input);
  },
  cancelBackupOperation() {
    backupReviews.cancel();
    void ipcRenderer.invoke("wallet-files:cancel");
  },
  saveAccountQr({ svg }) {
    return ipcRenderer.invoke("wallet-files:save-qr", svg);
  },
  async fetchAccountActivity(input) {
    const context = await resolveAuthenticatedAccountRead(input);
    try {
      return await readAccountActivity(input, {
        ...context.canonicalAuth,
        networkId: context.networkId,
        networkPrefix: context.networkPrefix,
      });
    } finally {
      context.canonicalAuth.privateKey.fill(0);
    }
  },
  async getAccountTransactionDetail(input) {
    if (!/^[0-9a-f]{64}$/u.test(input.hash))
      throw new Error("Invalid transaction hash.");
    const context = await resolveAuthenticatedAccountRead(input);
    const auth = {
      ...context.canonicalAuth,
      networkId: context.networkId,
      networkPrefix: context.networkPrefix,
    };
    try {
      const value = await fetchCanonicalExplorerJson({
        toriiUrl: input.toriiUrl,
        path: `/v1/explorer/transactions/${input.hash}`,
        label: "Transaction details",
        auth,
      });
      const detail = projectTransactionDetail(value, input.hash);
      try {
        const appliedStatus = parseGlobalPipelineStatus(
          await context.client.getTransactionStatus(input.hash, {
            scope: "global",
          }),
          input.hash,
        );
        if (
          appliedStatus.kind === "Applied" &&
          appliedStatus.blockHeight === detail.blockHeight
        ) {
          const readBlock = () =>
            fetchCanonicalExplorerJson({
              toriiUrl: input.toriiUrl,
              path: `/v1/explorer/blocks/${detail.blockHeight}`,
              label: "Transaction block",
              auth,
            });
          const blockPayload = await readBlock();
          const statusPayload = await context.client.getTransactionStatus(
            input.hash,
            { scope: "global" },
          );
          const confirmationStatus = parseGlobalPipelineStatus(
            statusPayload,
            input.hash,
          );
          const proof = assertFinalizedTransactionEvidence({
            expectedHashHex: input.hash,
            appliedStatus,
            confirmationStatus,
            transactionPayload: value,
            blockPayload,
            confirmationBlockPayload: await readBlock(),
          });
          detail.blockHash = proof.blockHash;
          detail.fee = readCommittedTransactionFee(statusPayload);
        }
      } catch {
        /* Additional receipt evidence may be unavailable; never infer a fee. */
      }
      return detail;
    } finally {
      context.canonicalAuth.privateKey.fill(0);
    }
  },
  async ping(config) {
    const client = getClient(config.toriiUrl);
    return client.getHealth().catch(() => null);
  },
  confirmEndpointIdentity(toriiUrl, networkId) {
    return ipcRenderer.invoke("network-identity:confirm", toriiUrl, networkId);
  },
  async inspectEndpoint(config) {
    return inspectEndpointWithCanonicalIdentity(config);
  },
  async getSccpSnapshot(input) {
    const client = new ToriiClient(normalizeBaseUrl(input.toriiUrl), {
      fetchImpl: (url, init) =>
        nodeFetch(url, init, { maxResponseBytes: 4 * 1024 * 1024 }),
      maxRetries: 0,
    });
    return readSccpSnapshot(client, input);
  },
  async getWalletSigningAlgorithms(config) {
    const capabilities = await getClient(
      config.toriiUrl,
    ).getAccountCapabilities({
      signal: AbortSignal.timeout(ENDPOINT_IDENTITY_TIMEOUT_MS),
    });
    return resolveWalletSigningCapabilities(
      config,
      capabilities,
      supportedCryptoAlgorithms(),
    );
  },
  deriveAccountFromRecoveryPhrase(input) {
    const material = deriveRecoveryAccountMaterial(input);
    try {
      return material.identity;
    } finally {
      material.privateKey.fill(0);
    }
  },
  async storeAccountFromRecoveryPhrase(input) {
    const material = deriveRecoveryAccountMaterial(input);
    try {
      if (!(await isSecureVaultAvailable())) {
        throw new Error(
          "Secure OS-backed key storage is unavailable on this device.",
        );
      }
      await storeAccountSecretInVault({
        accountId: material.identity.accountId,
        privateKeyHex: toHex(material.privateKey),
        signingAlgorithm: material.identity.signingAlgorithm,
      });
      return material.identity;
    } finally {
      material.privateKey.fill(0);
    }
  },
  generateKaigiSignalKeyPair() {
    return generateKaigiX25519KeyPair();
  },
  async isSecureVaultAvailable() {
    return await isSecureVaultAvailable();
  },
  async storeKaigiHostSessionSecret(input) {
    await storeKaigiHostSessionSecretInVault(input);
  },
  async getKaigiHostSessionSecret({ secretId }) {
    return await getKaigiHostSessionSecretFromVault(secretId);
  },
  async deleteKaigiHostSessionSecret({ secretId }) {
    await deleteKaigiHostSessionSecretFromVault(secretId);
  },
  async listAccountSecretFlags({ accountIds }) {
    return await listAccountSecretFlagsFromVault(
      (Array.isArray(accountIds) ? accountIds : []).map((accountId) =>
        normalizeCanonicalAccountIdLiteral(accountId, "accountId"),
      ),
    );
  },
  async copyTextToClipboard({ text }) {
    await ipcRenderer.invoke("clipboard:writeText", requireClipboardText(text));
  },
  deriveAccountAddress({ publicKeyHex, networkPrefix, signingAlgorithm }) {
    return deriveAccountAddressView({
      publicKeyHex,
      networkPrefix,
      signingAlgorithm: normalizeBridgeSigningAlgorithm(signingAlgorithm),
    });
  },
  normalizeAccountId({ accountId, networkPrefix }) {
    return normalizeCanonicalAccountIdLiteral(
      accountId,
      "accountId",
      networkPrefix,
    );
  },
  async resolveAccountAlias(input) {
    return resolveAccountAliasSelector(input);
  },
  async registerAccount(input) {
    assertNoRendererWalletSigningFields(input, "Account registration");
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl: input.toriiUrl,
      chainId: input.chainId,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
      accountId: input.authorityAccountId,
      feature: "accountRegistration",
    });
    const domainId = input.domainId.trim();
    if (!domainId) {
      throw new Error("domainId is required.");
    }
    const authorityAccountId = normalizeCanonicalAccountIdLiteral(
      input.authorityAccountId,
      "authorityAccountId",
      writeConnection.networkPrefix,
    );
    const authoritySigningMaterial = await resolveSigningMaterial({
      accountId: authorityAccountId,
      operationLabel: "Create on-chain account",
    });
    const authorityPrivateKey = hexToBuffer(
      authoritySigningMaterial.privateKeyHex,
      "authorityPrivateKeyHex",
    );
    const tx = await quoteAndSignInstructionTransaction({
      toriiUrl: input.toriiUrl,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      authority: authorityAccountId,
      instructions: [
        buildRegisterAccountInstruction({
          accountId: normalizeCanonicalAccountIdLiteral(
            input.accountId,
            "accountId",
            writeConnection.networkPrefix,
          ),
          metadata: input.metadata ?? {},
        }),
      ],
      metadata: {},
      privateKey: authorityPrivateKey,
      privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
        authoritySigningMaterial.signingAlgorithm,
      ),
    });
    const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
      input.toriiUrl,
      tx.signedTransaction,
      {
        networkId: writeConnection.networkId,
        networkPrefix: writeConnection.networkPrefix,
        accountId: authorityAccountId,
        privateKey: authorityPrivateKey,
        signingAlgorithm: authoritySigningMaterial.signingAlgorithm,
      },
    );
    return transactionSubmissionResult(submission);
  },
  async getPendingAssetTransfer(context) {
    return assetTransferReviews.getPending(context);
  },
  prepareAssetTransfer(input) {
    return assetTransferReviews.prepare(input);
  },
  confirmAssetTransfer(input) {
    return assetTransferReviews.confirm(input);
  },
  cancelAssetTransfer(input) {
    assetTransferReviews.cancel(input);
  },

  async takePendingIrohaConnectDeepLink() {
    const uri: unknown = await ipcRenderer.invoke(
      IROHA_CONNECT_TAKE_DEEP_LINK_CHANNEL,
    );
    if (uri === null) {
      return null;
    }
    if (typeof uri !== "string" || parseIrohaConnectDeepLink(uri) !== uri) {
      throw new Error("The pending IrohaConnect link is not canonical.");
    }
    return uri;
  },
  setIrohaConnectContext(input) {
    irohaConnectBoundary.setContext(input);
  },
  resetIrohaConnectBoundary() {
    irohaConnectBoundary.reset();
  },
  prepareIrohaConnectSession(input) {
    return irohaConnectBoundary.prepareSession(input);
  },
  approveIrohaConnectSession(input) {
    return irohaConnectBoundary.approveSession(input);
  },
  processIrohaConnectFrame(input) {
    return irohaConnectBoundary.processFrame(input);
  },
  approveIrohaConnectRequest(input) {
    return irohaConnectBoundary.approveRequest(input);
  },
  rejectIrohaConnectRequest(input) {
    return irohaConnectBoundary.rejectRequest(input);
  },
  closeIrohaConnectSession({ sessionToken }) {
    irohaConnectBoundary.closeSession(sessionToken);
  },
  async getOfflineWalletOriginal(input) {
    const { canonicalAuth, networkId, networkPrefix } =
      await resolveAuthenticatedAccountRead(input);
    try {
      const client = createOfflineWalletReadClient({
        toriiUrl: input.toriiUrl,
        networkId,
        networkPrefix,
      });
      return await readOfflineWalletOriginal(client, canonicalAuth, input);
    } finally {
      canonicalAuth.privateKey.fill(0);
    }
  },
  fetchAccountAssets(input) {
    return fetchAccountAssetsList(input);
  },
  fetchAccountTransactions(input) {
    return fetchAccountTransactionList(input);
  },
  getGovernanceCapabilities(input) {
    return fetchGovernanceCapabilities(input);
  },
  async getExplorerMetrics(input) {
    const { networkId, networkPrefix, canonicalAuth } =
      await resolveAuthenticatedAccountRead(input);
    return createCanonicalAuthenticatedClient(
      input.toriiUrl,
      { networkId, networkPrefix },
      canonicalAuth,
    ).getExplorerMetrics();
  },
  async getNetworkStats(input) {
    const { accountId, networkId, networkPrefix, canonicalAuth } =
      await resolveAuthenticatedAccountRead(input);
    const authenticatedClient = createCanonicalAuthenticatedClient(
      input.toriiUrl,
      { networkId, networkPrefix },
      canonicalAuth,
    );
    const { toriiUrl, assetDefinitionId } = input;
    const normalizedAssetDefinitionId = normalizeAssetDefinitionId(
      assetDefinitionId,
      "assetDefinitionId",
    );
    if (normalizedAssetDefinitionId !== assetDefinitionId) {
      throw new Error("assetDefinitionId must use its exact canonical form.");
    }
    const explorerAuth: CanonicalExplorerReadAuth = {
      networkId,
      networkPrefix,
      accountId,
      privateKey: canonicalAuth.privateKey,
    };

    const warnings: string[] = [];
    const [explorerResult, lifecycleResult, supplyResult, econometricsResult] =
      await Promise.allSettled([
        withNetworkStatsTimeout("Explorer metrics", (signal) =>
          authenticatedClient.getExplorerMetrics({ signal }),
        ),
        withNetworkStatsTimeout("Nexus lifecycle telemetry", (signal) =>
          fetchNexusLifecycle(toriiUrl, signal),
        ),
        withNetworkStatsTimeout("XOR supply snapshot", (signal) =>
          fetchExplorerAssetDefinitionSnapshot(
            toriiUrl,
            normalizedAssetDefinitionId,
            explorerAuth,
            signal,
          ),
        ),
        withNetworkStatsTimeout("XOR flow econometrics", (signal) =>
          fetchExplorerAssetDefinitionEconometrics(
            toriiUrl,
            normalizedAssetDefinitionId,
            explorerAuth,
            signal,
          ),
        ),
      ]);

    const explorer =
      explorerResult.status === "fulfilled" ? explorerResult.value : null;
    if (explorerResult.status === "rejected" || explorer === null) {
      warnings.push("Explorer metrics are unavailable.");
    }

    const nexusLifecycle =
      lifecycleResult.status === "fulfilled" ? lifecycleResult.value : null;
    if (lifecycleResult.status === "rejected") {
      warnings.push("Nexus lifecycle telemetry is unavailable.");
    }

    const supply =
      supplyResult.status === "fulfilled" ? supplyResult.value : null;
    if (supplyResult.status === "rejected") {
      warnings.push("XOR supply snapshot is unavailable.");
    }

    const econometrics =
      econometricsResult.status === "fulfilled"
        ? econometricsResult.value
        : null;
    if (econometricsResult.status === "rejected") {
      warnings.push("XOR flow econometrics are unavailable.");
    }

    return {
      collectedAtMs: Date.now(),
      xorAssetDefinitionId: normalizedAssetDefinitionId,
      explorer,
      supply,
      econometrics,
      runtime: extractRuntimeStatsFromExplorerMetrics(explorer),
      governance: extractGovernanceStats(nexusLifecycle),
      warnings,
      partial: warnings.length > 0,
    };
  },
  async getExplorerAccountQr({ toriiUrl, accountId }) {
    const client = getClient(toriiUrl);
    const normalizedAccountId = normalizeCanonicalAccountIdLiteral(
      accountId,
      "accountId",
    );
    const payload = await client.getExplorerAccountQr(normalizedAccountId);
    return assertExplorerAccountQrMatchesRequestedAccount(
      payload as unknown as Record<string, unknown>,
      normalizedAccountId,
    );
  },
  getVpnAvailability(input) {
    return ipcRenderer.invoke("vpn:getAvailability", input);
  },
  getVpnProfile(input) {
    return ipcRenderer.invoke("vpn:getProfile", input);
  },
  async getVpnStatus(input) {
    if (input) {
      assertNoRendererWalletSigningFields(input, "VPN status");
    }
    if (!input?.accountId) {
      return await ipcRenderer.invoke("vpn:getStatus", input);
    }
    await requireTrustedReadIdentity(input);
    const signingMaterial = await resolveOptionalSigningMaterial({
      accountId: input.accountId,
    });
    return await ipcRenderer.invoke("vpn:getStatus", {
      ...input,
      ...(signingMaterial ?? {}),
    });
  },
  async connectVpn(input) {
    assertNoRendererWalletSigningFields(input, "VPN connect");
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl: input.toriiUrl,
      chainId: input.chainId,
      networkId: input.networkId,
      networkPrefix: input.networkPrefix,
      accountId: input.accountId,
      feature: "vpnSessions",
    });
    const accountId = normalizeCanonicalAccountIdLiteral(
      input.accountId,
      "accountId",
      writeConnection.networkPrefix,
    );
    return await runVpnConnectAfterProfileCheck({
      loadProfile: () =>
        ipcRenderer.invoke("vpn:getProfile", {
          toriiUrl: input.toriiUrl,
        }),
      resolveSigningMaterial: () =>
        resolveSigningMaterial({
          accountId,
          operationLabel: "VPN connect",
        }),
      invokeController: (signingMaterial) =>
        ipcRenderer.invoke("vpn:connect", {
          ...input,
          accountId,
          ...signingMaterial,
        }),
    });
  },
  async disconnectVpn(input) {
    if (!input) {
      return await ipcRenderer.invoke("vpn:disconnectLocal");
    }
    assertNoRendererWalletSigningFields(input, "VPN disconnect");
    return await runVpnDisconnectWithLocalFallback({
      resolveAuthenticatedInput: async () => {
        const writeConnection = await assertWriteConnectionMatchesEndpoint({
          toriiUrl: input.toriiUrl,
          chainId: input.chainId,
          networkId: input.networkId,
          networkPrefix: input.networkPrefix,
          accountId: input.accountId,
          feature: "vpnSessions",
        });
        const accountId = normalizeCanonicalAccountIdLiteral(
          input.accountId,
          "accountId",
          writeConnection.networkPrefix,
        );
        const signingMaterial = await resolveSigningMaterial({
          accountId,
          operationLabel: "VPN disconnect",
        });
        return {
          ...input,
          accountId,
          ...signingMaterial,
        };
      },
      invokeAuthenticatedController: (authenticatedInput) =>
        ipcRenderer.invoke("vpn:disconnect", authenticatedInput),
      invokeLocalController: () => ipcRenderer.invoke("vpn:disconnectLocal"),
    });
  },
  async repairVpn() {
    return await runLocalVpnRepair({
      invokeController: () => ipcRenderer.invoke("vpn:repair"),
    });
  },
  async listVpnReceipts(input) {
    if (input) {
      assertNoRendererWalletSigningFields(input, "VPN receipt list");
    }
    if (!input?.accountId) {
      return await ipcRenderer.invoke("vpn:listReceipts", input);
    }
    await requireTrustedReadIdentity(input);
    const signingMaterial = await resolveOptionalSigningMaterial({
      accountId: input.accountId,
    });
    return await ipcRenderer.invoke("vpn:listReceipts", {
      ...input,
      ...(signingMaterial ?? {}),
    });
  },
  async createKaigiMeeting({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    hostAccountId,
    callId,
    title,
    scheduledStartMs,
    meetingCode,
    inviteSecretBase64Url,
    hostDisplayName,
    hostParticipantId,
    hostKaigiPublicKeyBase64Url,
    offerDescription,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(
      rendererFields,
      "Kaigi meeting creation",
    );
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      accountId: hostAccountId,
      feature: "kaigiMeetings",
    });
    const authority = normalizeCanonicalAccountIdLiteral(
      hostAccountId,
      "hostAccountId",
      writeConnection.networkPrefix,
    );
    const normalizedCallId = normalizeKaigiCallId(callId, "callId");
    const normalizedScheduledStartMs = normalizeTimestampMs(
      scheduledStartMs,
      "scheduledStartMs",
    );
    const createdAtMs = Date.now();
    const expiresAtMs = normalizedScheduledStartMs + 24 * 60 * 60 * 1000;
    const normalizedHostParticipantId =
      normalizeKaigiParticipantId(hostParticipantId);
    const inviteSecret = requireKaigiInviteSecretBase64Url(
      inviteSecretBase64Url,
      "inviteSecretBase64Url",
    );
    const encryptedOffer = encryptKaigiPayloadWithSecret(
      {
        schema: KAIGI_CALL_OFFER_SCHEMA,
        callId: normalizedCallId,
        hostAccountId: authority,
        hostDisplayName: requireExactKaigiString(
          hostDisplayName,
          "hostDisplayName",
        ),
        hostParticipantId: normalizedHostParticipantId,
        hostKaigiPublicKeyBase64Url: normalizeBase64UrlString(
          hostKaigiPublicKeyBase64Url,
          "hostKaigiPublicKeyBase64Url",
          32,
        ),
        createdAtMs,
        description: normalizeKaigiOfferDescription(offerDescription),
      } satisfies KaigiCallOfferPayload,
      inviteSecret,
    );
    const callMetadata = {
      kaigi_call: {
        schema: KAIGI_CALL_METADATA_SCHEMA,
        meetingCode: normalizeKaigiMeetingCode(meetingCode, normalizedCallId),
        expiresAtMs,
        live: true,
        privacyMode: "transparent",
        peerIdentityReveal: "RevealAfterJoin",
        encryptedOffer,
      } satisfies KaigiCallMetadata,
    };
    const signingMaterial = await resolveSigningMaterial({
      accountId: authority,
      operationLabel: "Kaigi meeting creation",
    });
    const signingPrivateKey = hexToBuffer(
      signingMaterial.privateKeyHex,
      "privateKeyHex",
    );
    const tx = await quoteAndSignInstructionTransaction({
      toriiUrl,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      authority,
      instructions: [
        buildCreateKaigiInstruction({
          id: normalizedCallId,
          host: authority,
          title: title?.trim() || null,
          scheduledStartMs: normalizedScheduledStartMs,
          privacyMode: "Transparent",
          roomPolicy: "authenticated",
          metadata: callMetadata,
        }),
      ],
      metadata: {},
      privateKey: signingPrivateKey,
      privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
        signingMaterial.signingAlgorithm,
      ),
    });
    const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
      toriiUrl,
      tx.signedTransaction,
      {
        networkId: writeConnection.networkId,
        networkPrefix: writeConnection.networkPrefix,
        accountId: authority,
        privateKey: signingPrivateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
      },
    );
    return transactionSubmissionResult(submission);
  },
  async getKaigiCall({ toriiUrl, callId, inviteSecretBase64Url }) {
    return fetchKaigiMeetingView({
      toriiUrl,
      callId,
      inviteSecretBase64Url,
    });
  },
  async joinKaigiMeeting({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    participantAccountId,
    callId,
    inviteSecretBase64Url,
    participantId,
    participantName,
    answerDescription,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(rendererFields, "Kaigi meeting join");
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      accountId: participantAccountId,
      feature: "kaigiMeetings",
    });
    const authority = normalizeCanonicalAccountIdLiteral(
      participantAccountId,
      "participantAccountId",
      writeConnection.networkPrefix,
    );
    const normalizedCallId = normalizeKaigiCallId(callId, "callId");
    const inviteSecret = requireKaigiInviteSecretBase64Url(
      inviteSecretBase64Url,
      "inviteSecretBase64Url",
    );
    const normalizedParticipantId = normalizeKaigiParticipantId(participantId);
    const normalizedParticipantName = String(participantName ?? "").trim();
    if (!normalizedParticipantName) {
      throw new Error("participantName is required.");
    }
    const normalizedAnswerDescription =
      normalizeKaigiAnswerDescription(answerDescription);
    const liveMeeting = await fetchKaigiMeetingView({
      toriiUrl,
      callId: normalizedCallId,
      inviteSecretBase64Url: inviteSecret,
    });
    if (
      liveMeeting.callId !== normalizedCallId ||
      !liveMeeting.live ||
      liveMeeting.ended ||
      liveMeeting.expiresAtMs <= Date.now()
    ) {
      throw new Error("The live Kaigi meeting is no longer joinable.");
    }
    if (liveMeeting.privacyMode !== "transparent") {
      throw new Error(
        "Private Kaigi is not part of the current first-release protocol.",
      );
    }
    const liveHostAccountId = liveMeeting.hostAccountId
      ? normalizeCanonicalAccountIdLiteral(
          liveMeeting.hostAccountId,
          "liveMeeting.hostAccountId",
          writeConnection.networkPrefix,
        )
      : null;
    if (!liveHostAccountId) {
      throw new Error("The live Kaigi meeting is missing its host account.");
    }
    const signingMaterial = await resolveSigningMaterial({
      accountId: authority,
      operationLabel: "Kaigi meeting join",
    });
    const signingPrivateKey = hexToBuffer(
      signingMaterial.privateKeyHex,
      "privateKeyHex",
    );
    const createdAtMs = Date.now();
    const answerPayload: KaigiChainAnswerPayload = {
      schema: KAIGI_CHAIN_ANSWER_SCHEMA,
      callId: normalizedCallId,
      kind: "answer",
      participantAccountId: authority,
      participantId: normalizedParticipantId,
      participantName: normalizedParticipantName,
      walletIdentity: authority,
      roomId: normalizedCallId,
      createdAtMs,
      description: normalizedAnswerDescription,
    };
    const metadata: Record<string, unknown> = {
      kaigi_signal: {
        schema: KAIGI_CHAIN_SIGNAL_SCHEMA,
        callId: normalizedCallId,
        signalKind: "answer",
        hostAccountId: liveHostAccountId,
        participantAccountId: authority,
        createdAtMs,
        encryptedSignal: encryptKaigiPayload(
          answerPayload,
          liveMeeting.hostKaigiPublicKeyBase64Url,
        ),
      } satisfies KaigiChainSignalMetadata,
    };
    const tx = await quoteAndSignInstructionTransaction({
      toriiUrl,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      authority,
      instructions: [
        buildJoinKaigiInstruction({
          callId: normalizedCallId,
          participant: authority,
        }),
      ],
      metadata,
      privateKey: signingPrivateKey,
      privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
        signingMaterial.signingAlgorithm,
      ),
    });
    const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
      toriiUrl,
      tx.signedTransaction,
      {
        networkId: writeConnection.networkId,
        networkPrefix: writeConnection.networkPrefix,
        accountId: authority,
        privateKey: signingPrivateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
      },
    );
    return transactionSubmissionResult(submission);
  },
  async pollKaigiMeetingSignals({
    toriiUrl,
    networkId,
    networkPrefix,
    accountId,
    callId,
    hostKaigiKeys,
    afterTimestampMs,
    limit = 50,
    cursor,
  }) {
    await requireTrustedReadIdentity({ toriiUrl, networkId, networkPrefix });
    const normalizedCallId = normalizeKaigiCallId(callId, "callId");
    const authority = normalizeCanonicalAccountIdLiteral(
      accountId,
      "accountId",
      networkPrefix,
    );
    const signingMaterial = await resolveSigningMaterial({
      accountId: authority,
      operationLabel: "Kaigi signal read",
    });
    if (
      normalizeCryptoAlgorithm(signingMaterial.signingAlgorithm) !== "ed25519"
    ) {
      throw new Error(
        "The current Kaigi signal-read API requires an Ed25519 wallet identity.",
      );
    }
    const response = await getClient(toriiUrl, undefined, {
      networkId,
      networkPrefix,
    }).listKaigiCallSignals(normalizedCallId, {
      ...(afterTimestampMs === undefined
        ? {}
        : {
            afterTimestampMs: normalizeTimestampMs(
              afterTimestampMs,
              "afterTimestampMs",
            ),
          }),
      limit,
      ...(cursor ? { cursor } : {}),
      canonicalAuth: {
        accountId: authority,
        privateKey: hexToBuffer(signingMaterial.privateKeyHex, "privateKeyHex"),
      },
    });
    const items = response.items
      .map((item) => {
        const chainSignal = parseKaigiChainSignalMetadata(item.metadata);
        if (
          item.call_id !== normalizedCallId ||
          item.signal_kind !== "answer" ||
          chainSignal.callId !== item.call_id ||
          chainSignal.signalKind !== item.signal_kind
        ) {
          throw new Error(
            "Kaigi signal wire fields must match the exact answer metadata.",
          );
        }
        const wireHostAccountId = requireExactCanonicalKaigiAccountId(
          item.host_account_id,
          "kaigi signal.host_account_id",
        );
        const wireParticipantAccountId = requireExactCanonicalKaigiAccountId(
          item.participant_account_id,
          "kaigi signal.participant_account_id",
        );
        const wireCreatedAtMs = requireExactKaigiTimestampMs(
          item.created_at_ms,
          "kaigi signal.created_at_ms",
        );
        if (
          wireHostAccountId !== authority ||
          chainSignal.hostAccountId !== wireHostAccountId ||
          chainSignal.participantAccountId !== wireParticipantAccountId ||
          chainSignal.createdAtMs !== wireCreatedAtMs
        ) {
          throw new Error(
            "Kaigi signal identity and timestamp fields must match its metadata.",
          );
        }
        const decrypted = parseKaigiChainAnswerPayload(
          decryptKaigiPayload(chainSignal.encryptedSignal, hostKaigiKeys),
        );
        if (
          decrypted.callId !== chainSignal.callId ||
          decrypted.roomId !== chainSignal.callId ||
          decrypted.participantAccountId !== wireParticipantAccountId ||
          decrypted.walletIdentity !== wireParticipantAccountId ||
          decrypted.createdAtMs !== wireCreatedAtMs
        ) {
          throw new Error(
            "Kaigi answer payload must match its authenticated signal metadata.",
          );
        }
        const transactionAuthority = requireExactCanonicalKaigiAccountId(
          item.authority,
          "kaigi signal.authority",
        );
        if (transactionAuthority !== wireParticipantAccountId) {
          throw new Error(
            "Kaigi signal authority must match the participant account.",
          );
        }
        const timestampMs = requireExactKaigiTimestampMs(
          item.timestamp_ms,
          "kaigi signal.timestamp_ms",
        );
        if (wireCreatedAtMs > timestampMs) {
          throw new Error(
            "Kaigi signal creation time must not exceed its ledger timestamp.",
          );
        }
        return {
          entrypointHash: normalizeKaigiRosterRootHex(
            item.entrypoint_hash,
            "kaigi signal.entrypoint_hash",
          ),
          authority: transactionAuthority,
          timestampMs,
          callId: decrypted.callId,
          participantAccountId: decrypted.participantAccountId,
          participantId: decrypted.participantId,
          participantName: decrypted.participantName,
          walletIdentity: decrypted.walletIdentity,
          roomId: decrypted.roomId,
          createdAtMs: decrypted.createdAtMs,
          answerDescription: decrypted.description,
        } satisfies KaigiMeetingSignalRecord;
      })
      .sort((left, right) => left.createdAtMs - right.createdAtMs);
    return {
      items,
      ...(response.next_cursor ? { nextCursor: response.next_cursor } : {}),
    } satisfies KaigiMeetingSignalsPage;
  },
  async endKaigiMeeting({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    hostAccountId,
    callId,
    endedAtMs,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(rendererFields, "Kaigi meeting end");
    const writeConnection = await assertWriteConnectionMatchesEndpoint({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      accountId: hostAccountId,
      feature: "kaigiMeetings",
    });
    const authority = normalizeCanonicalAccountIdLiteral(
      hostAccountId,
      "hostAccountId",
      writeConnection.networkPrefix,
    );
    const normalizedCallId = normalizeKaigiCallId(callId, "callId");
    const resolvedEndedAtMs =
      endedAtMs === undefined
        ? Date.now()
        : normalizeTimestampMs(endedAtMs, "endedAtMs");
    const callPayload =
      await getClient(toriiUrl).getKaigiCall(normalizedCallId);
    if (!callPayload) {
      throw new Error("Kaigi meeting was not found.");
    }
    normalizeKaigiMeetingPrivacy(callPayload.privacy_mode);
    const signingMaterial = await resolveSigningMaterial({
      accountId: authority,
      operationLabel: "Kaigi meeting end",
    });
    const signingPrivateKey = hexToBuffer(
      signingMaterial.privateKeyHex,
      "privateKeyHex",
    );
    const tx = await quoteAndSignInstructionTransaction({
      toriiUrl,
      networkId: writeConnection.networkId,
      networkPrefix: writeConnection.networkPrefix,
      authority,
      instructions: [
        buildEndKaigiInstruction({
          callId: normalizedCallId,
          endedAtMs: resolvedEndedAtMs,
        }),
      ],
      metadata: {},
      privateKey: signingPrivateKey,
      privateKeyAlgorithm: normalizeBridgeSigningAlgorithm(
        signingMaterial.signingAlgorithm,
      ),
    });
    const submission = await submitSignedTransactionAndWaitForFinalizedBlock(
      toriiUrl,
      tx.signedTransaction,
      {
        networkId: writeConnection.networkId,
        networkPrefix: writeConnection.networkPrefix,
        accountId: authority,
        privateKey: signingPrivateKey,
        signingAlgorithm: signingMaterial.signingAlgorithm,
      },
    );
    return transactionSubmissionResult(submission);
  },

  async getNexusLifecycle(config) {
    return fetchNexusLifecycle(config.toriiUrl);
  },
  async getNexusPublicLaneValidators({ toriiUrl, laneId }) {
    const endpoint = buildNexusEndpoint(
      toriiUrl,
      `/v1/nexus/public-lanes/${normalizeLaneId(laneId)}/validators`,
    );
    const payload = await fetchJson(endpoint, "Public lane validators");
    return normalizePublicLaneValidatorsPayload(payload);
  },
  async getNexusPublicLaneStake({ toriiUrl, laneId, validator }) {
    const endpoint = buildNexusEndpoint(
      toriiUrl,
      `/v1/nexus/public-lanes/${normalizeLaneId(laneId)}/stake`,
      {
        validator: validator
          ? normalizeCanonicalAccountIdLiteral(validator, "validator")
          : undefined,
      },
    );
    const payload = await fetchJson(endpoint, "Public lane stake");
    return normalizePublicLaneStakePayload(payload);
  },
  async getNexusPublicLaneRewards({
    toriiUrl,
    laneId,
    account,
    assetHoldingId,
    uptoEpoch,
  }) {
    const normalizedAssetHoldingId = assetHoldingId
      ? normalizeAssetHoldingId(assetHoldingId, "assetHoldingId")
      : undefined;
    if (
      normalizedAssetHoldingId !== undefined &&
      normalizedAssetHoldingId !== assetHoldingId
    ) {
      throw new Error("assetHoldingId must use its exact canonical form.");
    }
    const endpoint = buildNexusEndpoint(
      toriiUrl,
      `/v1/nexus/public-lanes/${normalizeLaneId(laneId)}/rewards/pending`,
      {
        account: normalizeCanonicalAccountIdLiteral(account, "account"),
        asset_id: normalizedAssetHoldingId,
        upto_epoch:
          uptoEpoch === undefined
            ? undefined
            : normalizePositiveEpoch(uptoEpoch, "uptoEpoch"),
      },
    );
    const payload = await fetchJson(endpoint, "Public lane rewards");
    return normalizePublicLaneRewardsPayload(payload);
  },
  listSubscriptionPlans(input) {
    return listSubscriptionPlansFromTorii(input);
  },
  listSubscriptions(input) {
    return listSubscriptionsFromTorii(input);
  },
  getSubscription(input) {
    return getSubscriptionFromTorii(input);
  },
  createSubscription(input) {
    return createSubscriptionOnTorii(input);
  },
  pauseSubscription(input) {
    return postSubscriptionActionToTorii(input, "pause", "Pause subscription");
  },
  resumeSubscription(input) {
    return postSubscriptionActionToTorii(
      input,
      "resume",
      "Resume subscription",
    );
  },
  cancelSubscription(input) {
    return postSubscriptionActionToTorii(
      input,
      "cancel",
      "Cancel subscription",
    );
  },
  keepSubscription(input) {
    return postSubscriptionActionToTorii(input, "keep", "Keep subscription");
  },
  chargeSubscriptionNow(input) {
    return postSubscriptionActionToTorii(
      input,
      "charge-now",
      "Charge subscription",
    );
  },
  reconcileSubscriptionMutation(input) {
    return reconcileSubscriptionMutationOnTorii(input);
  },
  getSoraCloudHfLeaseStatus(input) {
    return getSoraCloudHfLeaseStatusFromTorii(input);
  },
  joinSoraCloudHfLease(input) {
    return joinSoraCloudHfLeaseOnTorii(input);
  },
  leaveSoraCloudHfLease(input) {
    return leaveSoraCloudHfLeaseOnTorii(input);
  },
  renewSoraCloudHfLease(input) {
    return renewSoraCloudHfLeaseOnTorii(input);
  },
  getParameters({ toriiUrl }) {
    return getParametersFromTorii({ toriiUrl });
  },
  bondPublicLaneStake({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    laneId,
    stakeAccountId,
    validator,
    amount,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(rendererFields, "Stake bond");
    const normalizedStakeAccount = normalizeCanonicalAccountIdLiteral(
      stakeAccountId,
      "stakeAccountId",
      networkPrefix,
    );
    return submitInstructionTransaction({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      authorityAccountId: normalizedStakeAccount,
      instruction: {
        BondPublicLaneStake: {
          lane_id: normalizeLaneId(laneId),
          validator: normalizeCanonicalAccountIdLiteral(
            validator,
            "validator",
            networkPrefix,
          ),
          staker: normalizedStakeAccount,
          amount: normalizeAmount(amount, "amount"),
          metadata: {},
        },
      },
    });
  },
  registerPublicLaneValidator({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    laneId,
    validatorAccountId,
    stakeAccountId,
    peerId,
    selfStake,
    metadata,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(
      rendererFields,
      "Validator registration",
    );
    const normalizedValidator = normalizeCanonicalAccountIdLiteral(
      validatorAccountId,
      "validatorAccountId",
      networkPrefix,
    );
    const normalizedStakeAccount = normalizeCanonicalAccountIdLiteral(
      stakeAccountId || validatorAccountId,
      "stakeAccountId",
      networkPrefix,
    );
    return submitInstructionTransaction({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      authorityAccountId: normalizedValidator,
      instruction: {
        RegisterPublicLaneValidator: {
          lane_id: normalizeLaneId(laneId),
          validator: normalizedValidator,
          stake_account: normalizedStakeAccount,
          peer_id: normalizeNonEmptyString(peerId, "peerId"),
          initial_stake: normalizeAmount(selfStake, "selfStake"),
          metadata: isPlainRecord(metadata) ? metadata : {},
        },
      },
    });
  },
  finalizePublicLaneUnbond({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    laneId,
    stakeAccountId,
    validator,
    requestId,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(rendererFields, "Unbond finalization");
    const normalizedStakeAccount = normalizeCanonicalAccountIdLiteral(
      stakeAccountId,
      "stakeAccountId",
      networkPrefix,
    );
    return submitInstructionTransaction({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      authorityAccountId: normalizedStakeAccount,
      instruction: {
        FinalizePublicLaneUnbond: {
          lane_id: normalizeLaneId(laneId),
          validator: normalizeCanonicalAccountIdLiteral(
            validator,
            "validator",
            networkPrefix,
          ),
          staker: normalizedStakeAccount,
          request_id: normalizeRequestId(requestId),
        },
      },
    });
  },
  claimPublicLaneRewards({
    toriiUrl,
    chainId,
    networkId,
    networkPrefix,
    laneId,
    stakeAccountId,
    ...rendererFields
  }) {
    assertNoRendererWalletSigningFields(rendererFields, "Reward claim");
    const normalizedStakeAccount = normalizeCanonicalAccountIdLiteral(
      stakeAccountId,
      "stakeAccountId",
      networkPrefix,
    );
    return submitInstructionTransaction({
      toriiUrl,
      chainId,
      networkId,
      networkPrefix,
      authorityAccountId: normalizedStakeAccount,
      instruction: {
        ClaimPublicLaneRewards: {
          lane_id: normalizeLaneId(laneId),
          account: normalizedStakeAccount,
          upto_epoch: null,
        },
      },
    });
  },
};

contextBridge.exposeInMainWorld("iroha", api);

ipcRenderer.on(IROHA_CONNECT_DEEP_LINK_AVAILABLE_CHANNEL, () => {
  window.dispatchEvent(new Event(IROHA_CONNECT_DEEP_LINK_DOM_EVENT));
});
