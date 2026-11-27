import type { SccpSnapshotInput, SccpSnapshot } from "@/types/sccp";
import type {
  OfflineWalletReadInput,
  OfflineWalletOriginal,
} from "@/types/offline";
import type {
  AccountAliasResolutionResponse,
  AccountAddressView,
  AccountAssetsResponse,
  AccountTransactionsResponse,
  ExplorerAccountQrResponse,
  ExplorerMetricsResponse,
  GovernanceCapabilitiesV1,
  IrohaBridge,
  KaigiHostSessionSecretMaterial,
  KaigiMeetingView,
  KaigiMeetingSignalsPage,
  KaigiSignalKeyPair,
  NexusLifecycleView,
  NetworkStatsResponse,
  PublicLaneRewardsResponseView,
  PublicLaneStakeResponseView,
  PublicLaneValidatorsResponseView,
  RecoveryAccountInput,
  SubscriptionActionResponseView,
  SubscriptionListResponseView,
  SubscriptionPlanListResponseView,
  SubscriptionListItemView,
  SoraCloudHfLeaseStatusResponseView,
  SigningAlgorithmOption,
  WalletSigningContext,
  ToriiHealth,
  VpnAvailability,
  VpnAuthContext,
  VpnProfile,
  VpnReceipt,
  VpnStatus,
} from "@/types/iroha";
import type {
  EndpointInspection,
  EndpointNetworkContext,
} from "@/types/endpointInspection";

const bridge = (): IrohaBridge => {
  if (!window.iroha) {
    throw new Error(
      "Iroha bridge is unavailable. Ensure preload script loaded correctly.",
    );
  }
  return window.iroha;
};

export const pingTorii = (toriiUrl: string): Promise<ToriiHealth> =>
  bridge().ping({ toriiUrl });

export const inspectEndpoint = (
  input: EndpointNetworkContext,
): Promise<EndpointInspection> => bridge().inspectEndpoint(input);

export const getSccpSnapshot = (
  input: SccpSnapshotInput,
): Promise<SccpSnapshot> => bridge().getSccpSnapshot(input);

export const getWalletSigningAlgorithms = (
  config: WalletSigningContext,
): Promise<SigningAlgorithmOption[]> =>
  bridge().getWalletSigningAlgorithms(config);

export const deriveAccountFromRecoveryPhrase = (
  input: RecoveryAccountInput,
): AccountAddressView => bridge().deriveAccountFromRecoveryPhrase(input);

export const storeAccountFromRecoveryPhrase = (
  input: RecoveryAccountInput,
): Promise<AccountAddressView> =>
  bridge().storeAccountFromRecoveryPhrase(input);

export const generateKaigiSignalKeyPair = (): KaigiSignalKeyPair =>
  bridge().generateKaigiSignalKeyPair();

export const isSecureVaultAvailable = (): Promise<boolean> =>
  bridge().isSecureVaultAvailable();

export const storeKaigiHostSessionSecret = (input: {
  secretId: string;
  material: KaigiHostSessionSecretMaterial;
}): Promise<void> => bridge().storeKaigiHostSessionSecret(input);

export const getKaigiHostSessionSecret = (input: {
  secretId: string;
}): Promise<KaigiHostSessionSecretMaterial | null> =>
  bridge().getKaigiHostSessionSecret(input);

export const deleteKaigiHostSessionSecret = (input: {
  secretId: string;
}): Promise<void> => bridge().deleteKaigiHostSessionSecret(input);

export const listAccountSecretFlags = (input: {
  accountIds: string[];
}): Promise<Record<string, boolean>> => bridge().listAccountSecretFlags(input);

export const copyTextToClipboard = (text: string): Promise<void> =>
  bridge().copyTextToClipboard({ text });

export const deriveAccountAddress = (params: {
  publicKeyHex: string;
  networkPrefix?: number;
  signingAlgorithm?: string;
}): AccountAddressView => bridge().deriveAccountAddress(params);

export const normalizeAccountId = (input: {
  accountId: string;
  networkPrefix: number;
}): string => bridge().normalizeAccountId(input);

export const resolveAccountAlias = (input: {
  toriiUrl: string;
  alias: string;
  networkId: string;
  networkPrefix: number;
  accountId: string;
}): Promise<AccountAliasResolutionResponse> =>
  bridge().resolveAccountAlias(input);

export const registerAccount = (
  input: Parameters<IrohaBridge["registerAccount"]>[0],
) => bridge().registerAccount(input);

export const getPendingAssetTransfer = (
  context: Parameters<IrohaBridge["getPendingAssetTransfer"]>[0],
) => bridge().getPendingAssetTransfer(context);

export const prepareAssetTransfer = (
  input: Parameters<IrohaBridge["prepareAssetTransfer"]>[0],
) => bridge().prepareAssetTransfer(input);

export const confirmAssetTransfer = (
  input: Parameters<IrohaBridge["confirmAssetTransfer"]>[0],
) => bridge().confirmAssetTransfer(input);

export const cancelAssetTransfer = (
  input: Parameters<IrohaBridge["cancelAssetTransfer"]>[0] = {},
) => bridge().cancelAssetTransfer(input);

export const setIrohaConnectContext = (
  input: Parameters<IrohaBridge["setIrohaConnectContext"]>[0],
) => bridge().setIrohaConnectContext(input);

export const resetIrohaConnectBoundary = () =>
  bridge().resetIrohaConnectBoundary();

export const prepareIrohaConnectSession = (
  input: Parameters<IrohaBridge["prepareIrohaConnectSession"]>[0],
) => bridge().prepareIrohaConnectSession(input);

export const approveIrohaConnectSession = (
  input: Parameters<IrohaBridge["approveIrohaConnectSession"]>[0],
) => bridge().approveIrohaConnectSession(input);

export const processIrohaConnectFrame = (
  input: Parameters<IrohaBridge["processIrohaConnectFrame"]>[0],
) => bridge().processIrohaConnectFrame(input);

export const approveIrohaConnectRequest = (
  input: Parameters<IrohaBridge["approveIrohaConnectRequest"]>[0],
) => bridge().approveIrohaConnectRequest(input);

export const rejectIrohaConnectRequest = (
  input: Parameters<IrohaBridge["rejectIrohaConnectRequest"]>[0],
) => bridge().rejectIrohaConnectRequest(input);

export const closeIrohaConnectSession = (
  input: Parameters<IrohaBridge["closeIrohaConnectSession"]>[0],
) => bridge().closeIrohaConnectSession(input);

export const fetchAccountAssets = (
  input: Parameters<IrohaBridge["fetchAccountAssets"]>[0],
): Promise<AccountAssetsResponse> => bridge().fetchAccountAssets(input);

export const fetchAccountTransactions = (
  input: Parameters<IrohaBridge["fetchAccountTransactions"]>[0],
): Promise<AccountTransactionsResponse> =>
  bridge().fetchAccountTransactions(input);

export const getGovernanceCapabilities = (
  input: Parameters<IrohaBridge["getGovernanceCapabilities"]>[0],
): Promise<GovernanceCapabilitiesV1> =>
  bridge().getGovernanceCapabilities(input);

export const getExplorerMetrics = (
  input: Parameters<IrohaBridge["getExplorerMetrics"]>[0],
): Promise<ExplorerMetricsResponse | null> =>
  bridge().getExplorerMetrics(input);

export const getNetworkStats = (
  input: Parameters<IrohaBridge["getNetworkStats"]>[0],
): Promise<NetworkStatsResponse> => bridge().getNetworkStats(input);

export const getExplorerAccountQr = (
  input: Parameters<IrohaBridge["getExplorerAccountQr"]>[0],
): Promise<ExplorerAccountQrResponse> => bridge().getExplorerAccountQr(input);

export const getVpnAvailability = (
  input: Parameters<IrohaBridge["getVpnAvailability"]>[0],
): Promise<VpnAvailability> => bridge().getVpnAvailability(input);

export const getVpnProfile = (
  input: Parameters<IrohaBridge["getVpnProfile"]>[0],
): Promise<VpnProfile | null> => bridge().getVpnProfile(input);

export const getVpnStatus = (
  input?: Partial<VpnAuthContext>,
): Promise<VpnStatus> => bridge().getVpnStatus(input);

export const connectVpn = (
  input: Parameters<IrohaBridge["connectVpn"]>[0],
): Promise<VpnStatus> => bridge().connectVpn(input);

export const disconnectVpn = (
  input?: Parameters<IrohaBridge["disconnectVpn"]>[0],
): Promise<VpnStatus> => bridge().disconnectVpn(input);

export const repairVpn = (): Promise<VpnStatus> => bridge().repairVpn();

export const listVpnReceipts = (
  input?: Partial<VpnAuthContext>,
): Promise<VpnReceipt[]> => bridge().listVpnReceipts(input);

export const createKaigiMeeting = (
  input: Parameters<IrohaBridge["createKaigiMeeting"]>[0],
) => bridge().createKaigiMeeting(input);

export const getKaigiCall = (
  input: Parameters<IrohaBridge["getKaigiCall"]>[0],
): Promise<KaigiMeetingView> => bridge().getKaigiCall(input);

export const joinKaigiMeeting = (
  input: Parameters<IrohaBridge["joinKaigiMeeting"]>[0],
) => bridge().joinKaigiMeeting(input);

export const pollKaigiMeetingSignals = (
  input: Parameters<IrohaBridge["pollKaigiMeetingSignals"]>[0],
): Promise<KaigiMeetingSignalsPage> => bridge().pollKaigiMeetingSignals(input);

export const endKaigiMeeting = (
  input: Parameters<IrohaBridge["endKaigiMeeting"]>[0],
) => bridge().endKaigiMeeting(input);

export const getNexusLifecycle = (
  toriiUrl: string,
): Promise<NexusLifecycleView> => bridge().getNexusLifecycle({ toriiUrl });

export const getNexusPublicLaneValidators = (
  input: Parameters<IrohaBridge["getNexusPublicLaneValidators"]>[0],
): Promise<PublicLaneValidatorsResponseView> =>
  bridge().getNexusPublicLaneValidators(input);

export const getNexusPublicLaneStake = (
  input: Parameters<IrohaBridge["getNexusPublicLaneStake"]>[0],
): Promise<PublicLaneStakeResponseView> =>
  bridge().getNexusPublicLaneStake(input);

export const getNexusPublicLaneRewards = (
  input: Parameters<IrohaBridge["getNexusPublicLaneRewards"]>[0],
): Promise<PublicLaneRewardsResponseView> =>
  bridge().getNexusPublicLaneRewards(input);

export const listSubscriptionPlans = (
  input: Parameters<IrohaBridge["listSubscriptionPlans"]>[0],
): Promise<SubscriptionPlanListResponseView> =>
  bridge().listSubscriptionPlans(input);

export const listSubscriptions = (
  input: Parameters<IrohaBridge["listSubscriptions"]>[0],
): Promise<SubscriptionListResponseView> => bridge().listSubscriptions(input);

export const getSubscription = (
  input: Parameters<IrohaBridge["getSubscription"]>[0],
): Promise<SubscriptionListItemView> => bridge().getSubscription(input);

export const createSubscription = (
  input: Parameters<IrohaBridge["createSubscription"]>[0],
): Promise<SubscriptionActionResponseView> =>
  bridge().createSubscription(input);

export const pauseSubscription = (
  input: Parameters<IrohaBridge["pauseSubscription"]>[0],
): Promise<SubscriptionActionResponseView> => bridge().pauseSubscription(input);

export const resumeSubscription = (
  input: Parameters<IrohaBridge["resumeSubscription"]>[0],
): Promise<SubscriptionActionResponseView> =>
  bridge().resumeSubscription(input);

export const cancelSubscription = (
  input: Parameters<IrohaBridge["cancelSubscription"]>[0],
): Promise<SubscriptionActionResponseView> =>
  bridge().cancelSubscription(input);

export const keepSubscription = (
  input: Parameters<IrohaBridge["keepSubscription"]>[0],
): Promise<SubscriptionActionResponseView> => bridge().keepSubscription(input);

export const chargeSubscriptionNow = (
  input: Parameters<IrohaBridge["chargeSubscriptionNow"]>[0],
): Promise<SubscriptionActionResponseView> =>
  bridge().chargeSubscriptionNow(input);

export const reconcileSubscriptionMutation = (
  input: Parameters<IrohaBridge["reconcileSubscriptionMutation"]>[0],
): Promise<SubscriptionActionResponseView> =>
  bridge().reconcileSubscriptionMutation(input);

export const getSoraCloudHfLeaseStatus = (
  input: Parameters<IrohaBridge["getSoraCloudHfLeaseStatus"]>[0],
): Promise<SoraCloudHfLeaseStatusResponseView> =>
  bridge().getSoraCloudHfLeaseStatus(input);

export const joinSoraCloudHfLease = (
  input: Parameters<IrohaBridge["joinSoraCloudHfLease"]>[0],
) => bridge().joinSoraCloudHfLease(input);

export const leaveSoraCloudHfLease = (
  input: Parameters<IrohaBridge["leaveSoraCloudHfLease"]>[0],
) => bridge().leaveSoraCloudHfLease(input);

export const renewSoraCloudHfLease = (
  input: Parameters<IrohaBridge["renewSoraCloudHfLease"]>[0],
) => bridge().renewSoraCloudHfLease(input);

export const getParameters = (
  input: Parameters<IrohaBridge["getParameters"]>[0],
): Promise<Record<string, unknown>> => bridge().getParameters(input);

export const bondPublicLaneStake = (
  input: Parameters<IrohaBridge["bondPublicLaneStake"]>[0],
) => bridge().bondPublicLaneStake(input);

export const registerPublicLaneValidator = (
  input: Parameters<IrohaBridge["registerPublicLaneValidator"]>[0],
) => bridge().registerPublicLaneValidator(input);

export const finalizePublicLaneUnbond = (
  input: Parameters<IrohaBridge["finalizePublicLaneUnbond"]>[0],
) => bridge().finalizePublicLaneUnbond(input);

export const claimPublicLaneRewards = (
  input: Parameters<IrohaBridge["claimPublicLaneRewards"]>[0],
) => bridge().claimPublicLaneRewards(input);

export const getOfflineWalletOriginal = (
  input: OfflineWalletReadInput,
): Promise<OfflineWalletOriginal> => bridge().getOfflineWalletOriginal(input);

export const takePendingIrohaConnectDeepLink = (): Promise<string | null> =>
  bridge().takePendingIrohaConnectDeepLink();

/** DOM event the preload dispatches when a pairing link is waiting. */
export const IROHA_CONNECT_DEEP_LINK_EVENT = "iroha-connect-deep-link";
