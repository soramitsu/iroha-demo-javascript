import { NetworkId } from "@iroha/iroha-js";
import { describe, expect, it } from "vitest";
import type { EndpointInspection } from "@/types/endpointInspection";
import {
  assertIrohaConnectEndpointCanPair,
  buildIrohaConnectApprovalRequest,
  buildIrohaConnectTokenProtocol,
  buildIrohaConnectWebSocketUrl,
  isIrohaConnectUri,
  parseIrohaConnectUri,
  validateIrohaConnectNetworkClaim,
} from "@/utils/irohaConnect";
import { TAIRA_CHAIN_ID, TAIRA_NETWORK_ID } from "@/constants/chains";

const SID = Buffer.from(new Uint8Array(32).fill(0xce)).toString("base64url");
const APP_PK = Buffer.from(new Uint8Array(32).fill(0xab)).toString("base64url");
const NONCE = Buffer.from(new Uint8Array(16).fill(0x17)).toString("base64url");
const TOKEN = Buffer.from(new Uint8Array(32).fill(0x31)).toString("base64url");
const RELAY = Buffer.from(new Uint8Array(32).fill(0x42)).toString("base64url");

const connectUri = (protocol = "iroha") => {
  const query = new URLSearchParams({
    sid: SID,
    network_id: TAIRA_NETWORK_ID,
    app_pk: APP_PK,
    nonce: NONCE,
    node: "https://taira.sora.org",
    v: "1",
    role: "wallet",
    token: TOKEN,
    relay: RELAY,
  });
  return `${protocol}://connect?${query.toString()}`;
};

describe("current IrohaConnect URI", () => {
  it("parses the exact relay-bound v1 wallet URI", () => {
    const parsed = parseIrohaConnectUri(connectUri());

    expect(parsed).toMatchObject({
      sid: SID,
      networkId: TAIRA_NETWORK_ID,
      appPublicKeyBase64Url: APP_PK,
      nonceBase64Url: NONCE,
      node: "https://taira.sora.org",
      role: "wallet",
      token: TOKEN,
      relayToken: RELAY,
      version: "1",
    });
    expect(parsed.canonicalUri.startsWith("iroha://connect?")).toBe(true);
    expect(parsed.launchUri.startsWith("irohaconnect://connect?")).toBe(true);
  });

  it("accepts the launch protocol and rejects partial or extended URIs", () => {
    expect(parseIrohaConnectUri(connectUri("irohaconnect")).sid).toBe(SID);
    expect(isIrohaConnectUri("iroha://kaigi/join?call=abc")).toBe(false);

    const missing = new URL(connectUri());
    missing.searchParams.delete("network_id");
    expect(() => parseIrohaConnectUri(missing.toString())).toThrow(
      "missing network_id",
    );

    const extended = new URL(connectUri());
    extended.searchParams.set("chain_id", TAIRA_CHAIN_ID);
    expect(() => parseIrohaConnectUri(extended.toString())).toThrow(
      "unsupported parameter chain_id",
    );
  });

  it("builds the relay WebSocket request and token subprotocol", () => {
    const parsed = parseIrohaConnectUri(connectUri());
    expect(buildIrohaConnectWebSocketUrl(parsed, "https://fallback.test")).toBe(
      `wss://taira.sora.org/v1/connect/ws?sid=${SID}&role=wallet`,
    );
    expect(buildIrohaConnectTokenProtocol(TOKEN)).toMatch(
      /^iroha-connect\.token\.v1\.[A-Za-z0-9_-]+$/u,
    );
    expect(
      buildIrohaConnectApprovalRequest({
        session: parsed,
        accountId: " testu1connected ",
        fallbackToriiUrl: "https://fallback.test",
      }),
    ).toEqual({
      url: `wss://taira.sora.org/v1/connect/ws?sid=${SID}&role=wallet`,
      protocols: [buildIrohaConnectTokenProtocol(TOKEN)],
    });
  });
});

describe("current IrohaConnect network authorization", () => {
  const active = {
    toriiUrl: "https://taira.sora.org",
    chainId: TAIRA_CHAIN_ID,
    networkId: TAIRA_NETWORK_ID,
    networkPrefix: 369,
  };

  it("binds exact NetworkId and endpoint origin", () => {
    expect(
      validateIrohaConnectNetworkClaim(
        {
          node: "https://TAIRA.SORA.ORG/untrusted/path",
          networkId: TAIRA_NETWORK_ID,
        },
        active,
        { requireNetworkId: true, requireNode: true },
      ),
    ).toEqual(active);
  });

  it("rejects another or missing NetworkId before pairing", () => {
    const foreign = NetworkId.fromBytes(new Uint8Array(32).fill(9)).literal;
    expect(() =>
      validateIrohaConnectNetworkClaim(
        { node: active.toriiUrl, networkId: foreign },
        active,
        { requireNetworkId: true, requireNode: true },
      ),
    ).toThrow("different NetworkId");
    expect(() =>
      validateIrohaConnectNetworkClaim({ node: active.toriiUrl }, active, {
        requireNetworkId: true,
        requireNode: true,
      }),
    ).toThrow("missing its NetworkId");
  });

  it("requires a write-authorized endpoint with Connect advertised", () => {
    const inspection = {
      accessMode: "read-write",
      features: { irohaConnectSessions: { supported: true } },
      diagnostic: { message: "Endpoint identity mismatch." },
    } as unknown as EndpointInspection;

    expect(() => assertIrohaConnectEndpointCanPair(inspection)).not.toThrow();
    expect(() =>
      assertIrohaConnectEndpointCanPair({
        ...inspection,
        accessMode: "read-only",
      }),
    ).toThrow("Endpoint identity mismatch.");
  });
});
