import { beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { useVpnStore, VPN_STORAGE_KEY } from "@/stores/vpn";

const ACCOUNT_ID =
  "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";
const OPERATOR_ACCOUNT_ID =
  "soraQｺFﾂﾀPWEｦﾇrﾚｻｹnkrﾕwｿvSﾕﾏAuE8ｲCｹﾉfpKﾎQヱｵｼQｹofｦｸHJNﾁﾛc2ﾅｹtryrPH76M3";
const VPN_SESSION_ID = "12".repeat(16);

describe("vpn store", () => {
  beforeEach(() => {
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("hydrates clean defaults and removes the legacy global cache", () => {
    localStorage.setItem(
      VPN_STORAGE_KEY,
      JSON.stringify({ selectedExitClass: "high-security" }),
    );
    const store = useVpnStore();
    store.hydrate();

    expect(store.selectedExitClass).toBe("standard");
    expect(store.lastProfile).toBeNull();
    expect(store.receipts).toEqual([]);
    expect(store.helperHealth).toBeNull();
    expect(localStorage.getItem(VPN_STORAGE_KEY)).toBeNull();
  });

  it("keeps selected exit class, profile, receipts, and health in memory only", () => {
    const store = useVpnStore();
    store.hydrate();
    store.setSelectedExitClass("high-security");
    store.setLastProfile({
      available: true,
      relayEndpoint: "/dns/torii.exit.example/udp/9443/quic",
      supportedExitClasses: ["standard", "low-latency", "high-security"],
      defaultExitClass: "standard",
      leaseSecs: 600,
      dnsPushIntervalSecs: 90,
      meterFamily: "soranet.vpn.standard",
      routePushes: [],
      excludedRoutes: [],
      dnsServers: ["1.1.1.1"],
      tunnelAddresses: ["10.208.0.2/32"],
      mtuBytes: 1280,
      displayBillingLabel: "standard · soranet.vpn.standard",
    });
    store.setReceipts([
      {
        sessionId: VPN_SESSION_ID,
        accountId: ACCOUNT_ID,
        exitClass: "high-security",
        relayEndpoint: "/dns/torii.exit.example/udp/9443/quic",
        meterFamily: "soranet.vpn.standard",
        connectedAtMs: 1,
        disconnectedAtMs: 2,
        durationMs: 1,
        bytesIn: 0,
        bytesOut: 0,
        status: "disconnected",
        receiptSource: "torii",
        quoteId: "11".repeat(32),
        paymentTxHash: "cd".repeat(32),
        feeAssetId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
        escrowAccountId: ACCOUNT_ID,
        operatorAccountId: OPERATOR_ACCOUNT_ID,
        leaseFee: "10",
        earnedFee: "7",
        refundedFee: "3",
        leaseIdHex: "34".repeat(32),
        settleLeaseInstruction: {
          wireId: "SettleVpnLease",
          payloadHex: "abcd",
        },
      },
    ]);
    store.setHelperHealth({
      platformSupported: true,
      helperManaged: true,
      helperReady: true,
      serverReachable: true,
      profileAvailable: true,
      actionsEnabled: true,
      status: "ready",
      message: "ready",
      helperVersion: "embedded-1.0.0",
      platform: "darwin",
      controllerInstalled: true,
      controllerVersion: "1.0.0",
      controllerKind: "macos-network-extension",
      controllerPath: "/tmp/sora-vpn-controller",
      repairRequired: false,
      systemTunnelConfigured: true,
      systemTunnelActive: false,
      systemTunnelKind: "macos-networksetup",
      systemTunnelInterface: "utun7",
      systemTunnelService: "Wi-Fi",
    });

    expect(store.selectedExitClass).toBe("high-security");
    expect(store.lastProfile?.relayEndpoint).toBe(
      "/dns/torii.exit.example/udp/9443/quic",
    );
    expect(store.receipts[0]?.sessionId).toBe(VPN_SESSION_ID);
    expect(store.helperHealth?.helperReady).toBe(true);
    expect(localStorage.getItem(VPN_STORAGE_KEY)).toBeNull();
  });

  it("does not migrate legacy renderer snapshots", () => {
    localStorage.setItem(
      VPN_STORAGE_KEY,
      JSON.stringify({
        selectedExitClass: "invalid",
        receipts: [{ sessionId: "sess_2" }],
      }),
    );

    const store = useVpnStore();
    store.hydrate();

    expect(store.selectedExitClass).toBe("standard");
    expect(store.receipts).toEqual([]);
    expect(localStorage.getItem(VPN_STORAGE_KEY)).toBeNull();
  });
});
