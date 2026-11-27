// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import {
  DEFAULT_TORII_URL,
  OPENAPI_MAX_BYTES,
  REQUIRED_OPERATIONS,
  normalizeToriiUrl,
  readBoundedText,
  runPublicTestnetPreflight,
} from "../scripts/e2e/testnet-preflight.mjs";

// Canonical checksummed literals (marker bit set) for two unrelated networks.
const NETWORK_ID =
  "hash:2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B2B#DD3F";
const OTHER_NETWORK_ID =
  "hash:CC62233AC63EC4131207A35C28B84D5FB22F0C954BD7B2D0F2EDC50541117121#1C42";

const fixture = ({
  missing = "",
  readiness = "Ready",
  genesisHash = NETWORK_ID,
  networkPrefix = 369,
  governance = "agree",
} = {}) => {
  const requests = [];
  const paths = {};
  for (const operation of REQUIRED_OPERATIONS) {
    if (operation === missing) continue;
    const [method, template] = operation.split(" ");
    const path = template.replace(/\{([^}]+)\}/gu, "{$1_id}");
    paths[path] ??= {};
    paths[path][method.toLowerCase()] = {};
  }
  const fetchImpl = async (url, init) => {
    const path = new URL(url).pathname;
    requests.push({ path, init });
    if (path === "/health" || path === "/readyz") {
      return new Response(path === "/health" ? "Healthy" : readiness, {
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
    if (path === "/v1/accounts/capabilities") {
      return Response.json({
        schema_version: 1,
        network_id: NETWORK_ID,
        network_prefix: networkPrefix,
        allowed_signing: ["ed25519"],
      });
    }
    if (path === "/v1/explorer/blocks/1") {
      return Response.json({
        hash: genesisHash,
        height: 1,
        prev_block_hash: null,
        created_at: "2026-11-25T00:00:00Z",
      });
    }
    if (path === "/v1/gov/capabilities") {
      if (governance === "unauthorized") {
        return Response.json({ code: "auth_required" }, { status: 401 });
      }
      if (governance === "missing") {
        return Response.json({ code: "not_found" }, { status: 404 });
      }
      return Response.json({
        schema: "iroha.governance.capabilities.v1",
        network_id: governance === "disagree" ? OTHER_NETWORK_ID : NETWORK_ID,
        network_prefix: networkPrefix,
        supported_routes: ["/v1/gov/capabilities", "/v1/gov/future-route"],
      });
    }
    if (path === "/openapi.json") {
      return Response.json({ paths });
    }
    return Response.json({ code: "not_found" }, { status: 404 });
  };
  return { requests, fetchImpl };
};

describe("public testnet preflight", () => {
  beforeAll(async () => {
    // Transform and load the exact sibling SDK once before timing fixture reads.
    await runPublicTestnetPreflight({ fetchImpl: fixture().fetchImpl });
  }, 120_000);

  it("passes on agreeing public identity and limits success to public reads", async () => {
    const { requests, fetchImpl } = fixture();
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.errors).toEqual([]);
    expect(report.public_preflight_passed).toBe(true);
    expect(report.endpoint).toBe(DEFAULT_TORII_URL);
    expect(report.expected_network_id).toBeNull();
    expect(report.authenticated_reads_tested).toBe(false);
    expect(report.live_writes_tested).toBe(false);
    expect(report.finality_verified).toBe(false);
    expect(report.monetary_readiness_verified).toBe(false);
    expect(report.checks.identity).toMatchObject({
      passed: true,
      network_id: NETWORK_ID,
      network_prefix: 369,
      genesis_hash_hex: NETWORK_ID.slice(5, 69).toLowerCase(),
    });
    expect(report.checks.governance).toMatchObject({
      passed: true,
      available: true,
      agrees_with_identity: true,
    });
    expect(requests.map(({ path }) => path).sort()).toEqual(
      [
        "/health",
        "/openapi.json",
        "/readyz",
        "/v1/accounts/capabilities",
        "/v1/explorer/blocks/1",
        "/v1/gov/capabilities",
      ].sort(),
    );
    for (const { init } of requests) {
      expect(init.method ?? "GET").toBe("GET");
      expect(init.credentials).toBe("omit");
      expect(init.redirect).toBe("error");
      expect(init.body ?? null).toBeNull();
      const headers = new Headers(init.headers);
      for (const name of [
        "authorization",
        "cookie",
        "x-iroha-account",
        "x-iroha-signature",
        "x-iroha-timestamp-ms",
        "x-iroha-nonce",
        "x-api-key",
      ]) {
        expect(headers.has(name)).toBe(false);
      }
    }
  });

  it("fails a genesis block that contradicts the account bootstrap", async () => {
    const { fetchImpl } = fixture({ genesisHash: OTHER_NETWORK_ID });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.checks.identity.passed).toBe(false);
    expect(report.checks.identity.error).toMatch(/genesis/u);
    expect(report.checks.governance).toMatchObject({
      passed: false,
      cross_check: "skipped: no agreeing identity",
    });
    expect(report.public_preflight_passed).toBe(false);
  });

  it("requires an explicitly supplied NetworkId exactly", async () => {
    const { fetchImpl } = fixture();
    const report = await runPublicTestnetPreflight({
      fetchImpl,
      expectedNetworkId: OTHER_NETWORK_ID,
    });
    expect(report.expected_network_id).toBe(OTHER_NETWORK_ID);
    expect(report.checks.identity.passed).toBe(false);
    expect(report.public_preflight_passed).toBe(false);
  });

  it("rejects a foreign prefix on the public TAIRA endpoint", async () => {
    const { fetchImpl } = fixture({ networkPrefix: 753 });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.checks.identity.passed).toBe(false);
    expect(report.public_preflight_passed).toBe(false);
  });

  it("treats a missing or access-controlled governance contract as unavailable, not as an identity failure", async () => {
    for (const governance of ["unauthorized", "missing"]) {
      const { fetchImpl } = fixture({ governance });
      const report = await runPublicTestnetPreflight({ fetchImpl });
      expect(report.checks.governance).toEqual({
        passed: true,
        available: false,
        http_status: governance === "unauthorized" ? 401 : 404,
      });
      expect(report.public_preflight_passed).toBe(true);
    }
  });

  it("accepts a governance upgrade that keeps identity and fails one that changes it", async () => {
    const upgraded = await runPublicTestnetPreflight({
      fetchImpl: fixture().fetchImpl,
    });
    expect(upgraded.checks.governance.agrees_with_identity).toBe(true);
    const disagreeing = await runPublicTestnetPreflight({
      fetchImpl: fixture({ governance: "disagree" }).fetchImpl,
    });
    expect(disagreeing.checks.identity.passed).toBe(true);
    expect(disagreeing.checks.governance).toMatchObject({
      passed: false,
      agrees_with_identity: false,
      network_id: OTHER_NETWORK_ID,
    });
    expect(disagreeing.public_preflight_passed).toBe(false);
  });

  it("fails when a wallet operation is absent or node admission is not Ready", async () => {
    const missing = "GET /v1/kaigi/calls/{call_id}/signals";
    const { fetchImpl } = fixture({ missing, readiness: "Not ready" });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.public_preflight_passed).toBe(false);
    expect(report.checks.operations.missing).toEqual([missing]);
    expect(report.checks.readiness.passed).toBe(false);
    expect(report.errors).toContain(`operations: missing ${missing}`);
  });

  it("enforces streaming and declared response bounds", async () => {
    expect(OPENAPI_MAX_BYTES).toBe(32 * 1024 * 1024);
    await expect(readBoundedText(new Response("12345"), 4)).rejects.toThrow(
      "4-byte limit",
    );
    await expect(
      readBoundedText(
        new Response("{}", {
          headers: { "content-length": String(OPENAPI_MAX_BYTES + 1) },
        }),
        OPENAPI_MAX_BYTES,
      ),
    ).rejects.toThrow("byte limit");
  });

  it("refuses credentials and insecure remote endpoints before fetching", () => {
    expect(() => normalizeToriiUrl("https://alice:secret@example.com")).toThrow(
      "credentials",
    );
    expect(() => normalizeToriiUrl("http://example.com")).toThrow("HTTPS");
    expect(() => normalizeToriiUrl("https://example.com?token=secret")).toThrow(
      "query",
    );
    expect(normalizeToriiUrl("http://127.0.0.1:29080/")).toBe(
      "http://127.0.0.1:29080",
    );
  });
});
