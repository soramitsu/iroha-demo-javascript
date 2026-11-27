import { randomBytes } from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  LocalSigningContext,
  NetworkId,
  quoteAndSignTransaction,
  ToriiClient,
} from "@iroha/iroha-js";
import { normalizeCryptoAlgorithm } from "@iroha/iroha-js/crypto";
import { withBoundedHttpGetFetchRetry } from "./httpReadRetry";
import { nodeFetch } from "./nodeFetch";
import {
  BundledVpnController,
  type VpnControllerStatus,
  type VpnLocalController,
} from "./vpnController";
import type {
  VpnAuthContext,
  VpnAvailability,
  VpnExitClass,
  VpnProfile,
  VpnReceipt,
  VpnReceiptSource,
  VpnReceiptStatus,
  VpnStatus,
} from "../src/types/iroha";
import { normalizeCanonicalAccountIdLiteral } from "./accountAddress";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import { sanitizeErrorMessage } from "../src/utils/errorMessage";
import {
  DEFAULT_SIGNING_ALGORITHM,
  signingAlgorithmLabel,
} from "../src/utils/signingAlgorithms";
import { buildAuthorityFeePaymentIntent } from "./feePayment";
import { waitForFinalizedTransaction } from "./transactionFinality";
import {
  fetchCanonicalExplorerJson,
  type CanonicalExplorerReadAuth,
} from "./canonicalExplorerRead";

type VpnAvailabilityInput = {
  toriiUrl: string;
};

type VpnRuntimeAuthContext = VpnAuthContext & {
  privateKeyHex: string;
  signingAlgorithm?: string;
};

type VpnConnectInput = Omit<
  VpnRuntimeAuthContext,
  "chainId" | "networkId" | "networkPrefix"
> & {
  chainId: string;
  networkId: string;
  networkPrefix: number;
  exitClass: VpnExitClass;
};

type VpnStatusInput = Partial<VpnRuntimeAuthContext>;

type ActiveVpnSession = {
  toriiUrl: string;
  chainId: string;
  networkId: string;
  accountId: string;
  networkPrefix: number;
  privateKeyHex: string;
  signingAlgorithm: string;
  sessionId: string;
  exitClass: VpnExitClass;
  relayEndpoint: string;
  leaseSecs: number;
  expiresAtMs: number;
  connectedAtMs: number;
  meterFamily: string;
  routePushes: string[];
  excludedRoutes: string[];
  dnsServers: string[];
  tunnelAddresses: string[];
  mtuBytes: number;
  helperTicketHex: string;
  bytesIn: number;
  bytesOut: number;
  awaitingSettlement: boolean;
};

type VpnRuntimeContext = {
  key: string;
  toriiUrl: string;
  chainId: string;
  networkId: string;
  accountId: string;
  networkPrefix: number;
};

const SUPPORTED_PLATFORMS = new Set(["darwin", "linux"]);
const MAX_RECEIPTS = 24;
const VPN_RECEIPT_SOURCES = new Set<VpnReceiptSource>([
  "torii",
  "relay",
  "wsv",
]);
const VPN_RECEIPT_STATUSES = new Set<VpnReceiptStatus>([
  "disconnected",
  "expired",
  "replaced",
  "settlement_pending",
  "settled",
]);
const VPN_PAYMENT_WAIT_TIMEOUT_MS = 60_000;
const VPN_PAYMENT_POLL_INTERVAL_MS = 1_000;
const vpnToriiFetch: typeof fetch = (input, init) =>
  withBoundedHttpGetFetchRetry(nodeFetch, input, init);

const waitForVpnPaymentFinalizedBlock = async (
  client: ToriiClient,
  toriiUrl: string,
  hashHex: string,
  auth: CanonicalExplorerReadAuth,
) =>
  waitForFinalizedTransaction({
    hashHex,
    timeoutMs: VPN_PAYMENT_WAIT_TIMEOUT_MS,
    intervalMs: VPN_PAYMENT_POLL_INTERVAL_MS,
    getGlobalStatus: () =>
      client.getTransactionStatus(hashHex, { scope: "global" }),
    getExplorerTransaction: () =>
      fetchCanonicalExplorerJson({
        toriiUrl,
        path: `/v1/explorer/transactions/${encodeURIComponent(hashHex)}`,
        label: `VPN explorer transaction ${hashHex}`,
        auth,
      }),
    getExplorerBlock: (blockHeight) =>
      fetchCanonicalExplorerJson({
        toriiUrl,
        path: `/v1/explorer/blocks/${encodeURIComponent(String(blockHeight))}`,
        label: `VPN explorer block ${blockHeight}`,
        auth,
      }),
    wait: (delayMs) =>
      new Promise<void>((resolve) => {
        setTimeout(resolve, delayMs);
      }),
  });

const emptyStatus = (overrides?: Partial<VpnStatus>): VpnStatus => ({
  state: "idle",
  sessionId: null,
  exitClass: null,
  relayEndpoint: null,
  connectedAtMs: null,
  expiresAtMs: null,
  durationMs: 0,
  bytesIn: 0,
  bytesOut: 0,
  routePushes: [],
  excludedRoutes: [],
  dnsServers: [],
  tunnelAddresses: [],
  mtuBytes: 0,
  helperStatus: "idle",
  controllerInstalled: false,
  controllerVersion: null,
  controllerKind: null,
  reconcileState: null,
  repairRequired: false,
  remoteSessionActive: false,
  systemTunnelActive: false,
  systemTunnelKind: null,
  systemTunnelInterface: null,
  systemTunnelService: null,
  errorMessage: null,
  lastReceipt: null,
  ...overrides,
});

const normalizeHex = (value: string, label: string) => {
  const normalized = value.trim().replace(/^0x/i, "");
  if (
    !normalized ||
    normalized.length % 2 !== 0 ||
    !/^[\da-f]+$/i.test(normalized)
  ) {
    throw new Error(`${label} must be an even-length hex string.`);
  }
  return normalized;
};

const toPrivateKeyBuffer = (privateKeyHex: string) =>
  Buffer.from(normalizeHex(privateKeyHex, "privateKeyHex"), "hex");

const normalizeVpnSigningAlgorithm = (value?: string | null) =>
  normalizeCryptoAlgorithm(value || DEFAULT_SIGNING_ALGORITHM);

const buildVpnCanonicalAuth = (
  auth: Pick<
    VpnRuntimeAuthContext,
    "accountId" | "privateKeyHex" | "signingAlgorithm"
  >,
  operationLabel: string,
) => {
  const signingAlgorithm = normalizeVpnSigningAlgorithm(auth.signingAlgorithm);
  if (signingAlgorithm !== DEFAULT_SIGNING_ALGORITHM) {
    throw new Error(
      `${operationLabel} currently requires an Ed25519 wallet because VPN canonical authentication is Ed25519-only. This wallet uses ${signingAlgorithmLabel(signingAlgorithm)}.`,
    );
  }
  return {
    accountId: auth.accountId,
    privateKey: toPrivateKeyBuffer(auth.privateKeyHex),
  };
};

const normalizeChainId = (value: string) => {
  const normalized = value.trim();
  if (!normalized) {
    throw new Error("chainId is required.");
  }
  return normalized;
};

const normalizeNetworkId = (value: string) =>
  NetworkId.parse(value.trim()).literal;

const generateVpnMeteringPublicKeyHex = () => randomBytes(32).toString("hex");

const normalizeVpnTxInstructions = (
  instructions: ReadonlyArray<{ wireId: string; payloadHex: string }>,
) => {
  if (!instructions.length) {
    throw new Error("VPN quote did not include a lease-open transaction.");
  }
  return instructions.map((instruction) => ({
    wire_id: instruction.wireId,
    payload_hex: instruction.payloadHex,
  }));
};

const nowMs = () => Date.now();

const normalizeVpnAccountId = (
  value: string,
  label: string,
  networkPrefix?: number,
) => normalizeCanonicalAccountIdLiteral(value, label, networkPrefix);

const normalizeVpnNetworkPrefix = (value: unknown): number | null => {
  const normalized = Number(value);
  return Number.isInteger(normalized) && normalized >= 0 && normalized <= 0xffff
    ? normalized
    : null;
};

const resolveVpnRuntimeContext = (
  input?: Partial<
    Pick<
      VpnAuthContext,
      "toriiUrl" | "chainId" | "networkId" | "accountId" | "networkPrefix"
    >
  > | null,
): VpnRuntimeContext | null => {
  const chainId = String(input?.chainId ?? "").trim();
  const networkIdRaw = String(input?.networkId ?? "").trim();
  const networkPrefix = normalizeVpnNetworkPrefix(input?.networkPrefix);
  const accountIdRaw = String(input?.accountId ?? "").trim();
  if (
    !input?.toriiUrl ||
    !chainId ||
    !networkIdRaw ||
    networkPrefix === null ||
    !accountIdRaw
  ) {
    return null;
  }
  try {
    const toriiUrl = normalizeEndpointUrl(input.toriiUrl);
    const networkId = normalizeNetworkId(networkIdRaw);
    const accountId = normalizeVpnAccountId(
      accountIdRaw,
      "accountId",
      networkPrefix,
    );
    return {
      key: JSON.stringify([
        toriiUrl,
        chainId,
        networkId,
        networkPrefix,
        accountId,
      ]),
      toriiUrl,
      chainId,
      networkId,
      accountId,
      networkPrefix,
    };
  } catch {
    return null;
  }
};

const VPN_EXIT_CLASSES: readonly VpnExitClass[] = [
  "standard",
  "low-latency",
  "high-security",
];
const FULL_TUNNEL_ROUTE_PUSHES = ["0.0.0.0/0", "::/0"] as const;

const isVpnExitClass = (value: unknown): value is VpnExitClass =>
  typeof value === "string" &&
  (VPN_EXIT_CLASSES as readonly string[]).includes(value);

const inferTunnelAddressFamily = (value: string) => {
  const address = value.split("/", 1)[0]?.trim() ?? "";
  const family = isIP(address);
  return family === 4 || family === 6 ? family : null;
};

export const resolveVpnRelayEndpoint = (
  relayEndpoint: string,
  toriiUrl: string,
) => {
  const segments = relayEndpoint
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length < 2) {
    return relayEndpoint;
  }
  const [hostKind, hostValue] = segments;
  if (
    (hostKind !== "dns" && hostKind !== "dns4" && hostKind !== "dns6") ||
    hostValue !== "torii"
  ) {
    return relayEndpoint;
  }
  try {
    const hostname = new URL(toriiUrl).hostname.trim();
    if (!hostname) {
      return relayEndpoint;
    }
    const ipFamily = isIP(hostname);
    segments[0] = ipFamily === 4 ? "ip4" : ipFamily === 6 ? "ip6" : hostKind;
    segments[1] = hostname;
    return `/${segments.join("/")}`;
  } catch {
    return relayEndpoint;
  }
};

export const resolveVpnRelayEndpointForController = async (
  relayEndpoint: string,
  toriiUrl: string,
) => {
  const normalized = resolveVpnRelayEndpoint(relayEndpoint, toriiUrl);
  const segments = normalized
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length < 2) {
    return normalized;
  }
  const [hostKind, hostValue] = segments;
  if (hostKind !== "dns" && hostKind !== "dns4" && hostKind !== "dns6") {
    return normalized;
  }
  try {
    const lookupOptions =
      hostKind === "dns4"
        ? { family: 4 as const }
        : hostKind === "dns6"
          ? { family: 6 as const }
          : {};
    const resolved = await dnsLookup(hostValue, lookupOptions);
    const address = typeof resolved === "string" ? resolved : resolved.address;
    const family =
      typeof resolved === "string" ? isIP(resolved) : resolved.family;
    if (family !== 4 && family !== 6) {
      return normalized;
    }
    segments[0] = family === 4 ? "ip4" : "ip6";
    segments[1] = address;
    return `/${segments.join("/")}`;
  } catch {
    return normalized;
  }
};

export const resolveVpnRoutePushesForController = (
  routePushes: readonly string[],
  tunnelAddresses: readonly string[],
) => {
  if (routePushes.length > 0) {
    return [...routePushes];
  }

  const families = new Set(
    tunnelAddresses
      .map(inferTunnelAddressFamily)
      .filter((family): family is 4 | 6 => family === 4 || family === 6),
  );

  return FULL_TUNNEL_ROUTE_PUSHES.filter((cidr) => {
    const family = inferTunnelAddressFamily(cidr);
    return family ? families.has(family) : false;
  });
};

export const resolveVpnExcludedRoutesForController = (
  excludedRoutes: readonly string[],
  relayEndpoint: string,
  routePushes: readonly string[],
) => {
  const normalized = [...excludedRoutes];
  const segments = relayEndpoint
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean);
  if (segments.length < 2) {
    return normalized;
  }

  const [hostKind, hostValue] = segments;
  const relayCidr =
    hostKind === "ip4" && routePushes.includes("0.0.0.0/0")
      ? `${hostValue}/32`
      : hostKind === "ip6" && routePushes.includes("::/0")
        ? `${hostValue}/128`
        : null;
  if (!relayCidr || normalized.includes(relayCidr)) {
    return normalized;
  }
  normalized.push(relayCidr);
  return normalized;
};

const normalizeProfile = (
  profile: VpnProfile | null,
  toriiUrl: string,
): VpnProfile | null => {
  if (!profile) {
    return null;
  }
  const stringArray = (value: unknown, label: string): string[] => {
    if (
      !Array.isArray(value) ||
      value.some(
        (entry) =>
          typeof entry !== "string" || !entry.trim() || entry.trim() !== entry,
      )
    ) {
      throw new Error(`VPN profile ${label} must be an array of strings.`);
    }
    return [...value];
  };
  if (typeof profile.available !== "boolean") {
    throw new Error("VPN profile available must be a boolean.");
  }
  if (
    !Array.isArray(profile.supportedExitClasses) ||
    profile.supportedExitClasses.length === 0 ||
    profile.supportedExitClasses.some((value) => !isVpnExitClass(value)) ||
    new Set(profile.supportedExitClasses).size !==
      profile.supportedExitClasses.length
  ) {
    throw new Error(
      "VPN profile supportedExitClasses must contain unique supported service classes.",
    );
  }
  const supportedExitClasses = [...profile.supportedExitClasses];
  if (
    !isVpnExitClass(profile.defaultExitClass) ||
    !supportedExitClasses.includes(profile.defaultExitClass)
  ) {
    throw new Error(
      "VPN profile defaultExitClass must be one of its supported service classes.",
    );
  }
  if (
    typeof profile.relayEndpoint !== "string" ||
    !profile.relayEndpoint.trim()
  ) {
    throw new Error("VPN profile relayEndpoint is required.");
  }
  if (
    !Number.isSafeInteger(profile.leaseSecs) ||
    profile.leaseSecs <= 0 ||
    !Number.isSafeInteger(profile.dnsPushIntervalSecs) ||
    profile.dnsPushIntervalSecs <= 0 ||
    !Number.isSafeInteger(profile.mtuBytes) ||
    profile.mtuBytes <= 0
  ) {
    throw new Error(
      "VPN profile lease, DNS interval, and MTU must be positive integers.",
    );
  }
  if (
    typeof profile.meterFamily !== "string" ||
    !profile.meterFamily.trim() ||
    typeof profile.displayBillingLabel !== "string" ||
    !profile.displayBillingLabel.trim()
  ) {
    throw new Error("VPN profile meter family and billing label are required.");
  }
  return {
    available: profile.available,
    relayEndpoint: resolveVpnRelayEndpoint(profile.relayEndpoint, toriiUrl),
    supportedExitClasses,
    defaultExitClass: profile.defaultExitClass,
    leaseSecs: profile.leaseSecs,
    dnsPushIntervalSecs: profile.dnsPushIntervalSecs,
    meterFamily: profile.meterFamily,
    routePushes: stringArray(profile.routePushes, "routePushes"),
    excludedRoutes: stringArray(profile.excludedRoutes, "excludedRoutes"),
    dnsServers: stringArray(profile.dnsServers, "dnsServers"),
    tunnelAddresses: stringArray(profile.tunnelAddresses, "tunnelAddresses"),
    mtuBytes: profile.mtuBytes,
    displayBillingLabel: profile.displayBillingLabel,
  };
};

const normalizeProfileExitClass = (
  profile: VpnProfile | null,
  requestedExitClass: VpnExitClass,
): VpnExitClass => {
  if (!profile) {
    return requestedExitClass;
  }
  if (!profile.supportedExitClasses.includes(requestedExitClass)) {
    throw new Error(
      `VPN service class "${requestedExitClass}" is not supported by this endpoint.`,
    );
  }
  return requestedExitClass;
};

const normalizeReceipt = (
  receipt: Awaited<ReturnType<ToriiClient["listVpnReceipts"]>>["items"][number],
  toriiUrl?: string,
): VpnReceipt => {
  if (!isVpnExitClass(receipt.exitClass)) {
    throw new Error("VPN receipt returned an unsupported service class.");
  }
  if (!VPN_RECEIPT_STATUSES.has(receipt.status)) {
    throw new Error("VPN receipt returned an unsupported status.");
  }
  if (!VPN_RECEIPT_SOURCES.has(receipt.receiptSource as VpnReceiptSource)) {
    throw new Error("VPN receipt returned an unsupported source.");
  }
  return {
    sessionId: receipt.sessionId,
    accountId: receipt.accountId,
    exitClass: receipt.exitClass,
    relayEndpoint: toriiUrl
      ? resolveVpnRelayEndpoint(receipt.relayEndpoint, toriiUrl)
      : receipt.relayEndpoint,
    meterFamily: receipt.meterFamily,
    connectedAtMs: receipt.connectedAtMs,
    disconnectedAtMs: receipt.disconnectedAtMs,
    durationMs: receipt.durationMs,
    bytesIn: receipt.bytesIn,
    bytesOut: receipt.bytesOut,
    status: receipt.status,
    receiptSource: receipt.receiptSource as VpnReceiptSource,
    quoteId: receipt.quoteId,
    paymentTxHash: receipt.paymentTxHash,
    feeAssetId: receipt.feeAssetId,
    escrowAccountId: receipt.escrowAccountId,
    operatorAccountId: receipt.operatorAccountId,
    leaseFee: receipt.leaseFee,
    earnedFee: receipt.earnedFee,
    refundedFee: receipt.refundedFee,
    leaseIdHex: receipt.leaseIdHex,
    settleLeaseInstruction: receipt.settleLeaseInstruction,
  };
};

export class VpnRuntime {
  private readonly helperVersion: string;

  private readonly platform: string;

  private readonly clients = new Map<string, ToriiClient>();

  private readonly controller: VpnLocalController;

  private receipts: VpnReceipt[];

  private receiptsContextKey: string | null = null;

  private receiptsGeneration = 0;

  private activeSession: ActiveVpnSession | null = null;

  private activeSessionContextVisible = true;

  private state: VpnStatus["state"] = "idle";

  private lastError: string | null = null;

  private reconcileState: string | null = null;

  private remoteSessionActive = false;

  constructor(options: {
    userDataPath: string;
    helperVersion: string;
    controller?: VpnLocalController;
  }) {
    this.platform = process.platform;
    this.helperVersion = options.helperVersion;
    this.controller = options.controller ?? new BundledVpnController();
    this.receipts = [];
  }

  async getAvailability(input: VpnAvailabilityInput): Promise<VpnAvailability> {
    if (!this.isPlatformSupported()) {
      return {
        platformSupported: false,
        helperManaged: true,
        helperReady: false,
        serverReachable: false,
        profileAvailable: false,
        actionsEnabled: false,
        status: "unsupported",
        message: "Sora VPN currently supports macOS and Linux only.",
        helperVersion: this.helperVersion,
        platform: this.platform,
        controllerInstalled: false,
        controllerVersion: null,
        controllerKind: null,
        controllerPath: null,
        repairRequired: false,
        systemTunnelConfigured: false,
        systemTunnelActive: false,
        systemTunnelKind: null,
        systemTunnelInterface: null,
        systemTunnelService: null,
      };
    }
    let controller: VpnControllerStatus;
    try {
      controller = await this.controller.refreshCapability();
    } catch (error) {
      return {
        platformSupported: true,
        helperManaged: true,
        helperReady: false,
        serverReachable: false,
        profileAvailable: false,
        actionsEnabled: false,
        status: "error",
        message: sanitizeErrorMessage(
          error instanceof Error ? error.message : String(error),
        ),
        helperVersion: this.helperVersion,
        platform: this.platform,
        controllerInstalled: false,
        controllerVersion: null,
        controllerKind: null,
        controllerPath: null,
        repairRequired: false,
        systemTunnelConfigured: false,
        systemTunnelActive: false,
        systemTunnelKind: null,
        systemTunnelInterface: null,
        systemTunnelService: null,
      };
    }

    let profile: VpnProfile | null = null;
    let profileError: unknown = null;
    try {
      profile = await this.fetchProfile(input.toriiUrl);
    } catch (error) {
      profileError = error;
    }
    const profileAvailable = Boolean(profile?.available);
    const actionsEnabled =
      profileAvailable && controller.installed && !controller.repairRequired;
    const message = controller.repairRequired
      ? controller.message
      : !controller.installed
        ? controller.message
        : profileError
          ? sanitizeErrorMessage(
              profileError instanceof Error
                ? profileError.message
                : String(profileError),
            )
          : !profileAvailable
            ? "VPN control plane is unavailable on this Torii node."
            : controller.message;
    return {
      platformSupported: true,
      helperManaged: true,
      helperReady: controller.installed && !controller.repairRequired,
      serverReachable: profileError === null && profile !== null,
      profileAvailable,
      actionsEnabled,
      status: actionsEnabled
        ? "ready"
        : profileError
          ? "error"
          : !profileAvailable
            ? "unavailable"
            : "error",
      message,
      helperVersion: this.helperVersion,
      platform: this.platform,
      controllerInstalled: controller.installed,
      controllerVersion: controller.version,
      controllerKind: controller.controllerKind,
      controllerPath: controller.controllerPath,
      repairRequired: controller.repairRequired,
      systemTunnelConfigured: controller.installed,
      systemTunnelActive: controller.active,
      systemTunnelKind: controller.controllerKind,
      systemTunnelInterface: controller.interfaceName,
      systemTunnelService: controller.networkService,
    };
  }

  async getProfile(input: VpnAvailabilityInput): Promise<VpnProfile | null> {
    return this.fetchProfile(input.toriiUrl);
  }

  async getStatus(input?: VpnStatusInput): Promise<VpnStatus> {
    if (!resolveVpnRuntimeContext(input)) {
      const controller = await this.controller.getStatus();
      return this.buildLocalControllerStatus(controller);
    }
    const controller = await this.reconcile(input);
    return this.buildStatus(controller);
  }

  async connect(input: VpnConnectInput): Promise<VpnStatus> {
    if (!this.isPlatformSupported()) {
      throw new Error("Sora VPN currently supports macOS and Linux only.");
    }
    const requestedContext = this.activateReceiptsContext(input);
    if (!requestedContext) {
      throw new Error(
        "VPN endpoint, chain, NetworkId, network prefix, and account context are required.",
      );
    }
    if (
      this.activeSession &&
      !this.inputMatchesActiveSessionContext(input, this.activeSession)
    ) {
      this.markActiveSessionContextMismatch(input);
      throw new Error(
        "An active VPN session belongs to a different endpoint, chain, NetworkId, network prefix, or account. Switch back to its owning wallet to disconnect it.",
      );
    }
    this.state = "connecting";
    this.lastError = null;
    this.reconcileState = null;
    if (this.activeSession) {
      await this.disconnect(input);
    }

    const controller = await this.controller.refreshCapability();
    if (!controller.installed) {
      this.state = "error";
      this.lastError = controller.message;
      throw new Error(controller.message);
    }
    if (controller.repairRequired) {
      this.state = "repair-needed";
      this.lastError = controller.message;
      throw new Error(controller.message);
    }

    const profile = await this.fetchProfile(input.toriiUrl);
    if (!profile) {
      this.state = "error";
      this.lastError = "VPN control plane is unavailable on this Torii node.";
      throw new Error(this.lastError);
    }
    if (!profile.available) {
      this.state = "error";
      this.lastError = "VPN is disabled on this Torii node.";
      throw new Error(this.lastError);
    }

    const exitClass = normalizeProfileExitClass(profile, input.exitClass);
    const chainId = normalizeChainId(input.chainId);
    const networkId = normalizeNetworkId(input.networkId);
    const accountId = normalizeVpnAccountId(
      input.accountId,
      "accountId",
      input.networkPrefix,
    );
    const signingAlgorithm = normalizeVpnSigningAlgorithm(
      input.signingAlgorithm,
    );
    const privateKey = toPrivateKeyBuffer(input.privateKeyHex);
    const client = this.getClient(input.toriiUrl, {
      networkId,
      networkPrefix: input.networkPrefix,
    });
    let session: Awaited<ReturnType<ToriiClient["createVpnSession"]>> | null =
      null;
    try {
      const canonicalAuth = buildVpnCanonicalAuth(
        {
          accountId,
          privateKeyHex: input.privateKeyHex,
          signingAlgorithm,
        },
        "VPN connect",
      );
      const meteringPublicKeyHex = generateVpnMeteringPublicKeyHex();
      const quote = await client.createVpnQuote(
        {
          exitClass,
          meteringPublicKeyHex,
        },
        { canonicalAuth },
      );
      const paymentTransaction = await quoteAndSignTransaction(
        client,
        {
          networkId: NetworkId.parse(networkId),
          authority: accountId,
          instructions: normalizeVpnTxInstructions([
            quote.openLeaseInstruction,
          ]),
          feePayment: buildAuthorityFeePaymentIntent(),
          privateKey,
          privateKeyAlgorithm: signingAlgorithm,
        },
        { canonicalAuth },
      );
      const paymentTxHash = paymentTransaction.hash.toString("hex");
      await client.submitTransaction(paymentTransaction.signedTransaction);
      await waitForVpnPaymentFinalizedBlock(
        client,
        input.toriiUrl,
        paymentTxHash,
        {
          networkId,
          networkPrefix: input.networkPrefix,
          accountId,
          privateKey: canonicalAuth.privateKey,
        },
      );
      session = await client.createVpnSession(
        {
          exitClass,
          quoteId: quote.quoteId,
          paymentTxHash,
          meteringPublicKeyHex,
        },
        { canonicalAuth },
      );
      if (session.exitClass !== exitClass) {
        throw new Error(
          `VPN session service class mismatch: requested "${exitClass}", received "${String(session.exitClass)}".`,
        );
      }
      const normalizedSession = this.normalizeRemoteSession(session, {
        ...input,
        accountId,
        signingAlgorithm,
      });
      const controllerRelayEndpoint =
        await resolveVpnRelayEndpointForController(
          normalizedSession.relayEndpoint,
          input.toriiUrl,
        );
      const controllerRoutePushes = resolveVpnRoutePushesForController(
        normalizedSession.routePushes,
        normalizedSession.tunnelAddresses,
      );
      await this.controller.connect({
        sessionId: normalizedSession.sessionId,
        relayEndpoint: controllerRelayEndpoint,
        exitClass: normalizedSession.exitClass,
        helperTicketHex: normalizedSession.helperTicketHex,
        // Torii currently omits default route pushes for exit VPN sessions.
        routePushes: controllerRoutePushes,
        excludedRoutes: resolveVpnExcludedRoutesForController(
          normalizedSession.excludedRoutes,
          controllerRelayEndpoint,
          controllerRoutePushes,
        ),
        dnsServers: normalizedSession.dnsServers,
        tunnelAddresses: normalizedSession.tunnelAddresses,
        mtuBytes: normalizedSession.mtuBytes,
      });
      this.activeSession = normalizedSession;
      this.remoteSessionActive = true;
      this.state = "connected";
      this.lastError = null;
      return this.getStatus(input);
    } catch (error) {
      if (session?.sessionId) {
        this.activeSession = this.normalizeRemoteSession(
          session,
          {
            ...input,
            accountId,
            chainId,
            networkId,
            signingAlgorithm,
          },
          true,
        );
        this.remoteSessionActive = true;
      }
      this.state = "error";
      this.lastError = sanitizeErrorMessage(
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }

  async disconnect(input?: VpnStatusInput): Promise<VpnStatus> {
    if (!this.activeSession) {
      this.activateReceiptsContext(input);
      const controller = await this.reconcile(input);
      this.state = controller.active ? "repair-needed" : "idle";
      return this.buildStatus(controller);
    }

    if (!this.inputMatchesActiveSessionContext(input, this.activeSession)) {
      this.markActiveSessionContextMismatch(input);
      const controller = await this.controller.getStatus();
      return this.buildStatus(controller);
    }
    this.activeSessionContextVisible = true;
    this.state = "disconnecting";
    this.reconcileState = null;
    const session = this.activeSession;
    const controller = await this.controller.disconnect();
    if (controller.repairRequired) {
      this.state = "repair-needed";
      this.lastError = controller.message;
      return this.buildStatus(controller);
    }

    session.awaitingSettlement = true;
    this.remoteSessionActive = true;
    this.state = "settlement-pending";
    this.reconcileState = "remote-active-local-tunnel-down";
    this.lastError =
      "The local tunnel is disconnected. Torii will close the lease only after authenticated relay and client metering evidence is settled, or the lease expires.";
    return this.buildStatus(controller);
  }

  async disconnectLocal(): Promise<VpnStatus> {
    this.state = "disconnecting";
    this.reconcileState = null;
    const controller = await this.controller.disconnect();
    if (controller.repairRequired) {
      this.state = "repair-needed";
      this.lastError = controller.message;
      return this.buildStatus(controller);
    }

    if (!this.activeSession) {
      this.remoteSessionActive = false;
      this.state = "idle";
      this.lastError = null;
      return this.buildLocalControllerStatus(controller);
    }

    this.activeSession.awaitingSettlement = true;
    this.remoteSessionActive = true;
    this.state = "settlement-pending";
    this.reconcileState = "remote-active-local-tunnel-down";
    this.lastError =
      "The local tunnel is disconnected. Torii will close the lease only after authenticated relay and client metering evidence is settled, or the lease expires.";
    return this.buildStatus(controller);
  }

  async repair(): Promise<VpnStatus> {
    await this.controller.repair();
    const controller = await this.controller.getStatus();
    if (controller.repairRequired) {
      this.state = "repair-needed";
      this.reconcileState = "controller-repair-required";
      this.lastError = controller.message;
    } else if (!this.activeSession) {
      this.state = controller.active ? "repair-needed" : "idle";
      this.reconcileState = controller.active
        ? "local-tunnel-active-without-session"
        : null;
      this.lastError = null;
    } else if (this.activeSessionContextVisible) {
      this.state = controller.active
        ? this.activeSession.awaitingSettlement
          ? "settlement-pending"
          : "connected"
        : "reconciling";
      this.reconcileState = controller.active
        ? this.activeSession.awaitingSettlement
          ? "settlement-pending"
          : null
        : "local-controller-repaired-awaiting-live-status";
      this.lastError = null;
    }
    return this.buildLocalControllerStatus(controller);
  }

  async listReceipts(input?: VpnStatusInput): Promise<VpnReceipt[]> {
    if (!input) {
      this.activateReceiptsContext(null);
      return [];
    }
    const receiptContext = this.activateReceiptsContext(input);
    if (!receiptContext) {
      return [];
    }
    const auth = this.resolveAuthInput(input, null);
    if (auth) {
      await this.syncReceiptsFromServer(auth).catch(() => undefined);
    }
    return this.receiptsContextKey === receiptContext.key
      ? [...this.receipts]
      : [];
  }

  private activateReceiptsContext(
    input?: VpnStatusInput | ActiveVpnSession | null,
  ): VpnRuntimeContext | null {
    const context = resolveVpnRuntimeContext(input);
    if (!context) {
      if (this.receiptsContextKey !== null || this.receipts.length > 0) {
        this.receiptsGeneration += 1;
      }
      this.receipts = [];
      this.receiptsContextKey = null;
      return null;
    }
    if (this.receiptsContextKey !== context.key) {
      this.receiptsGeneration += 1;
      this.receipts = [];
      this.receiptsContextKey = context.key;
    }
    return context;
  }

  private inputMatchesActiveSessionContext(
    input: VpnStatusInput | undefined,
    session: ActiveVpnSession,
  ) {
    const ownerContext = resolveVpnRuntimeContext(session);
    const requestedContext = resolveVpnRuntimeContext({
      toriiUrl: input?.toriiUrl ?? session.toriiUrl,
      chainId: input?.chainId ?? session.chainId,
      networkId: input?.networkId ?? session.networkId,
      accountId: input?.accountId ?? session.accountId,
      networkPrefix: input?.networkPrefix ?? session.networkPrefix,
    });
    return Boolean(
      ownerContext &&
        requestedContext &&
        ownerContext.key === requestedContext.key,
    );
  }

  private markActiveSessionContextMismatch(input?: VpnStatusInput) {
    this.activateReceiptsContext(input);
    this.activeSessionContextVisible = false;
    this.remoteSessionActive = false;
    this.state = "repair-needed";
    this.reconcileState = "active-session-context-mismatch";
    this.lastError =
      "An active VPN session belongs to a different endpoint, chain, NetworkId, network prefix, or account. Switch back to its owning wallet to manage it.";
  }

  private isPlatformSupported() {
    return SUPPORTED_PLATFORMS.has(this.platform);
  }

  private getClient(
    toriiUrl: string,
    localNetworkContext?: { networkId: string; networkPrefix: number },
  ) {
    const normalized = toriiUrl.trim();
    const normalizedNetworkId = localNetworkContext
      ? normalizeNetworkId(localNetworkContext.networkId)
      : null;
    const cacheKey = normalizedNetworkId
      ? `${normalized}|${normalizedNetworkId}|${localNetworkContext?.networkPrefix}`
      : normalized;
    const cached = this.clients.get(cacheKey);
    if (cached) {
      return cached;
    }
    const client = new ToriiClient(normalized, {
      fetchImpl: vpnToriiFetch,
      ...(normalizedNetworkId && localNetworkContext
        ? {
            localSigningContext: new LocalSigningContext(
              NetworkId.parse(normalizedNetworkId),
              localNetworkContext.networkPrefix,
            ),
          }
        : {}),
    });
    this.clients.set(cacheKey, client);
    return client;
  }

  private async fetchProfile(toriiUrl: string) {
    const profile = await this.getClient(toriiUrl).getVpnProfile();
    return normalizeProfile(profile as VpnProfile | null, toriiUrl);
  }

  private normalizeRemoteSession(
    session: Awaited<ReturnType<ToriiClient["createVpnSession"]>>,
    auth: VpnRuntimeAuthContext,
    awaitingSettlement = false,
  ): ActiveVpnSession {
    const networkPrefix = normalizeVpnNetworkPrefix(auth.networkPrefix);
    if (networkPrefix === null) {
      throw new Error("networkPrefix is required for a VPN session.");
    }
    if (!isVpnExitClass(session.exitClass)) {
      throw new Error("VPN session returned an unsupported service class.");
    }
    return {
      toriiUrl: auth.toriiUrl,
      chainId: normalizeChainId(String(auth.chainId ?? "")),
      networkId: normalizeNetworkId(String(auth.networkId ?? "")),
      accountId: auth.accountId,
      networkPrefix,
      privateKeyHex: auth.privateKeyHex,
      signingAlgorithm: normalizeVpnSigningAlgorithm(auth.signingAlgorithm),
      sessionId: session.sessionId,
      exitClass: session.exitClass,
      relayEndpoint: resolveVpnRelayEndpoint(
        session.relayEndpoint,
        auth.toriiUrl,
      ),
      leaseSecs: session.leaseSecs,
      expiresAtMs: session.expiresAtMs,
      connectedAtMs: session.connectedAtMs,
      meterFamily: session.meterFamily,
      routePushes: [...session.routePushes],
      excludedRoutes: [...session.excludedRoutes],
      dnsServers: [...session.dnsServers],
      tunnelAddresses: [...session.tunnelAddresses],
      mtuBytes: session.mtuBytes,
      helperTicketHex: session.helperTicketHex,
      bytesIn: session.bytesIn,
      bytesOut: session.bytesOut,
      awaitingSettlement,
    };
  }

  private async syncReceiptsFromServer(auth: VpnRuntimeAuthContext) {
    const context = this.activateReceiptsContext(auth);
    if (!context) {
      return [];
    }
    const generation = ++this.receiptsGeneration;
    const receipts = await this.getClient(auth.toriiUrl, {
      networkId: normalizeNetworkId(String(auth.networkId ?? "")),
      networkPrefix: normalizeVpnNetworkPrefix(auth.networkPrefix)!,
    }).listVpnReceipts({
      canonicalAuth: buildVpnCanonicalAuth(auth, "VPN receipt sync"),
    });
    const normalizedReceipts = receipts.items
      .map((item) => normalizeReceipt(item, auth.toriiUrl))
      .slice(0, MAX_RECEIPTS);
    if (
      this.receiptsContextKey !== context.key ||
      this.receiptsGeneration !== generation
    ) {
      return [];
    }
    this.receipts = normalizedReceipts;
    return [...this.receipts];
  }

  private resolveAuthInput(
    input?: VpnStatusInput,
    session?: ActiveVpnSession | null,
  ): VpnRuntimeAuthContext | null {
    if (session && !this.inputMatchesActiveSessionContext(input, session)) {
      return null;
    }
    const toriiUrl = input?.toriiUrl ?? session?.toriiUrl;
    const chainId = input?.chainId ?? session?.chainId;
    const networkId = input?.networkId ?? session?.networkId;
    const accountIdRaw = input?.accountId ?? session?.accountId;
    const privateKeyHex = input?.privateKeyHex ?? session?.privateKeyHex;
    const networkPrefix = input?.networkPrefix ?? session?.networkPrefix;
    const signingAlgorithm = normalizeVpnSigningAlgorithm(
      input?.signingAlgorithm ?? session?.signingAlgorithm,
    );
    if (
      !toriiUrl ||
      !chainId ||
      !networkId ||
      !accountIdRaw ||
      !privateKeyHex ||
      normalizeVpnNetworkPrefix(networkPrefix) === null
    ) {
      return null;
    }
    return {
      toriiUrl,
      chainId,
      networkId: normalizeNetworkId(networkId),
      accountId: normalizeVpnAccountId(
        accountIdRaw,
        "accountId",
        networkPrefix,
      ),
      privateKeyHex,
      signingAlgorithm,
      networkPrefix: normalizeVpnNetworkPrefix(networkPrefix) ?? undefined,
    };
  }

  private async reconcile(input?: VpnStatusInput) {
    const controller = await this.controller.getStatus();
    if (controller.repairRequired) {
      this.state = "repair-needed";
      this.reconcileState = "controller-repair-required";
      this.lastError = controller.message;
    }

    if (!this.activeSession) {
      this.activeSessionContextVisible = true;
      this.activateReceiptsContext(input);
      this.remoteSessionActive = false;
      if (controller.active && !controller.repairRequired) {
        this.state = "repair-needed";
        this.reconcileState = "local-tunnel-active-without-session";
      } else if (this.state !== "error" && this.state !== "repair-needed") {
        this.state = "idle";
        this.reconcileState = null;
      }
      return controller;
    }

    if (!this.inputMatchesActiveSessionContext(input, this.activeSession)) {
      this.markActiveSessionContextMismatch(input);
      return controller;
    }
    this.activeSessionContextVisible = true;
    this.activateReceiptsContext(input ?? this.activeSession);

    if (this.activeSession.expiresAtMs <= nowMs()) {
      const auth = this.resolveAuthInput(input, this.activeSession);
      this.activeSession = null;
      this.remoteSessionActive = false;
      this.state = "idle";
      this.reconcileState = "expired";
      if (auth) {
        await this.syncReceiptsFromServer(auth).catch(() => undefined);
      }
      return controller;
    }

    const auth = this.resolveAuthInput(input, this.activeSession);
    if (!auth) {
      this.remoteSessionActive = true;
      this.state = this.activeSession.awaitingSettlement
        ? "settlement-pending"
        : controller.active
          ? "connected"
          : "reconciling";
      this.reconcileState = controller.active
        ? null
        : "waiting-for-authenticated-reconciliation";
      return controller;
    }

    const remote = await this.getClient(auth.toriiUrl, {
      networkId: normalizeNetworkId(String(auth.networkId ?? "")),
      networkPrefix: normalizeVpnNetworkPrefix(auth.networkPrefix)!,
    }).getVpnSession(this.activeSession.sessionId, {
      canonicalAuth: buildVpnCanonicalAuth(auth, "VPN status refresh"),
    });

    if (remote) {
      this.activeSession = this.normalizeRemoteSession(
        remote,
        auth,
        this.activeSession.awaitingSettlement,
      );
      this.remoteSessionActive = true;
      if (this.activeSession.awaitingSettlement || !controller.active) {
        this.state = "settlement-pending";
        this.reconcileState = controller.active
          ? "settlement-pending"
          : "remote-active-local-tunnel-down";
      } else if (controller.repairRequired) {
        this.state = "repair-needed";
        this.reconcileState = "controller-repair-required";
      } else {
        this.state = "connected";
        this.reconcileState = null;
        this.lastError = null;
      }
      return controller;
    }

    this.remoteSessionActive = false;
    if (controller.active) {
      this.state = "repair-needed";
      this.reconcileState = "local-tunnel-active-remote-missing";
      return controller;
    }

    this.activeSession = null;
    this.state = "idle";
    this.reconcileState = null;
    this.lastError = null;
    await this.syncReceiptsFromServer(auth).catch(() => undefined);
    return controller;
  }

  private buildStatus(controller: VpnControllerStatus): VpnStatus {
    if (!this.activeSession || !this.activeSessionContextVisible) {
      return emptyStatus({
        state: controller.repairRequired ? "repair-needed" : this.state,
        helperStatus: controller.active
          ? "controller-active"
          : "controller-idle",
        controllerInstalled: controller.installed,
        controllerVersion: controller.version,
        controllerKind: controller.controllerKind,
        reconcileState: this.reconcileState,
        repairRequired: controller.repairRequired,
        remoteSessionActive: false,
        systemTunnelActive: controller.active,
        systemTunnelKind: controller.controllerKind,
        systemTunnelInterface: controller.interfaceName,
        systemTunnelService: controller.networkService,
        bytesIn: controller.bytesIn,
        bytesOut: controller.bytesOut,
        errorMessage: this.lastError,
        lastReceipt: this.receipts[0] ?? null,
      });
    }

    const durationMs = Math.max(0, nowMs() - this.activeSession.connectedAtMs);
    return emptyStatus({
      state: this.state,
      sessionId: this.activeSession.sessionId,
      exitClass: this.activeSession.exitClass,
      relayEndpoint: this.activeSession.relayEndpoint,
      connectedAtMs: this.activeSession.connectedAtMs,
      expiresAtMs: this.activeSession.expiresAtMs,
      durationMs,
      bytesIn: controller.bytesIn || this.activeSession.bytesIn,
      bytesOut: controller.bytesOut || this.activeSession.bytesOut,
      routePushes: this.activeSession.routePushes,
      excludedRoutes: this.activeSession.excludedRoutes,
      dnsServers: this.activeSession.dnsServers,
      tunnelAddresses: this.activeSession.tunnelAddresses,
      mtuBytes: this.activeSession.mtuBytes,
      helperStatus: controller.active ? "controller-active" : "controller-idle",
      controllerInstalled: controller.installed,
      controllerVersion: controller.version,
      controllerKind: controller.controllerKind,
      reconcileState: this.reconcileState,
      repairRequired: controller.repairRequired,
      remoteSessionActive: this.remoteSessionActive,
      systemTunnelActive: controller.active,
      systemTunnelKind: controller.controllerKind,
      systemTunnelInterface: controller.interfaceName,
      systemTunnelService: controller.networkService,
      errorMessage: this.lastError,
      lastReceipt: this.receipts[0] ?? null,
    });
  }

  private buildLocalControllerStatus(
    controller: VpnControllerStatus,
  ): VpnStatus {
    const repairRequired = controller.repairRequired || controller.active;
    return emptyStatus({
      state: repairRequired ? "repair-needed" : "idle",
      helperStatus: controller.active ? "controller-active" : "controller-idle",
      controllerInstalled: controller.installed,
      controllerVersion: controller.version,
      controllerKind: controller.controllerKind,
      reconcileState: controller.repairRequired
        ? "controller-repair-required"
        : controller.active
          ? "local-tunnel-active-without-session-context"
          : null,
      repairRequired,
      remoteSessionActive: false,
      systemTunnelActive: controller.active,
      systemTunnelKind: controller.controllerKind,
      systemTunnelInterface: controller.interfaceName,
      systemTunnelService: controller.networkService,
      bytesIn: controller.bytesIn,
      bytesOut: controller.bytesOut,
      errorMessage: controller.repairRequired ? controller.message : null,
      lastReceipt: null,
    });
  }
}
