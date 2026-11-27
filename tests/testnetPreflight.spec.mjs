// @vitest-environment node
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { resolveCurrentIrohaSdkRoot } from "../scripts/iroha-sdk-current.mjs";
import { TAIRA_NETWORK_ID } from "../src/constants/chains";
import { sccpSnapshot } from "./helpers/sccpSnapshot";
import {
  DEFAULT_NETWORK_ID,
  OPENAPI_MAX_BYTES,
  REQUIRED_OPERATIONS,
  normalizeToriiUrl,
  readBoundedText,
  runPublicTestnetPreflight,
} from "../scripts/e2e/testnet-preflight.mjs";

const fixture = ({
  mismatch = false,
  missing = "",
  readiness = "Ready",
  invalidNetworkId = false,
  genesisHash = DEFAULT_NETWORK_ID,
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
  const capabilities = {
    ...sccpSnapshot().capabilities,
    committed_height: 1,
    network_id: invalidNetworkId
      ? DEFAULT_NETWORK_ID.slice(5, 69).toLowerCase()
      : mismatch
        ? "11".repeat(32)
        : DEFAULT_NETWORK_ID.slice(5, 69),
  };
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
        network_id: DEFAULT_NETWORK_ID,
        network_prefix: 369,
        allowed_signing: ["ed25519"],
      });
    }
    if (path === "/v1/explorer/blocks/1") {
      return Response.json({
        hash: genesisHash,
        height: 1,
        prev_block_hash: null,
        created_at: "2026-11-18T00:00:00Z",
      });
    }
    const body =
      path === "/openapi.json"
        ? { paths }
        : path === "/v1/sccp/capabilities"
          ? capabilities
          : path === "/v1/sccp/registry"
            ? []
            : { messages: [], next_before: null };
    return new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json" },
    });
  };
  return { requests, fetchImpl };
};

describe("public testnet preflight", () => {
  beforeAll(async () => {
    // Transform and load the exact SDK used by the CLI before timing fixture reads.
    const root = resolveCurrentIrohaSdkRoot({ log: () => {} });
    await import(pathToFileURL(join(root, "dist/index.js")).href);
  }, 60_000);

  it("pins the current wallet identity and limits success to public reads", async () => {
    expect(DEFAULT_NETWORK_ID).toBe(TAIRA_NETWORK_ID);
    const { requests, fetchImpl } = fixture();
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.public_preflight_passed).toBe(true);
    expect(report.authenticated_reads_tested).toBe(false);
    expect(report.live_writes_tested).toBe(false);
    expect(report.finality_verified).toBe(false);
    expect(report.monetary_readiness_verified).toBe(false);
    expect(report.checks.sccp.parliament_binding_ballot_available).toBe(false);
    expect(report.checks.sccp.reconciliation_available).toBe(false);
    expect(report.checks.identity).toMatchObject({
      passed: true,
      network_id: TAIRA_NETWORK_ID,
      network_prefix: 369,
      genesis_hash_hex: TAIRA_NETWORK_ID.slice(5, 69).toLowerCase(),
    });
    expect(requests).toHaveLength(8);
    for (const { path, init } of requests) {
      expect(init.method).toBe("GET");
      expect(init.credentials).toBe("omit");
      expect(init.redirect).toBe("error");
      const headers = new Headers(init.headers);
      for (const name of [
        "authorization",
        "cookie",
        "x-iroha-account",
        "x-iroha-signature",
        "x-api-key",
      ]) {
        expect(headers.has(name)).toBe(false);
      }
      expect(path.startsWith("/v1/kagemusha/")).toBe(false);
    }
  });

  it("fails a conflicting genesis even when feature metadata matches", async () => {
    const { fetchImpl } = fixture({
      genesisHash:
        "hash:CC62233AC63EC4131207A35C28B84D5FB22F0C954BD7B2D0F2EDC50541117121#1C42",
    });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.checks.identity.passed).toBe(false);
    expect(report.checks.sccp.passed).toBe(true);
    expect(report.public_preflight_passed).toBe(false);
  });

  it("fails a foreign NetworkId before registry or message requests", async () => {
    const { requests, fetchImpl } = fixture({ mismatch: true });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.public_preflight_passed).toBe(false);
    expect(report.expected_network_id).toBe(DEFAULT_NETWORK_ID);
    expect(report.checks.sccp.expected_network_id_matches).toBe(false);
    expect(requests.map(({ path }) => path)).not.toContain("/v1/sccp/registry");
    expect(requests.map(({ path }) => path)).not.toContain(
      "/v1/sccp/messages/recent",
    );
  });

  it("fails when an offline operation is absent or node admission is not Ready", async () => {
    const missing =
      "GET /v1/kagemusha/{scheme}/wallets/{wallet}/loads/{request}/finality";
    const { fetchImpl } = fixture({ missing, readiness: "Not ready" });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.public_preflight_passed).toBe(false);
    expect(report.checks.operations.missing).toEqual([missing]);
    expect(report.checks.readiness.passed).toBe(false);
  });

  it("reports SDK wire rejection without coercion or downstream reads", async () => {
    const { requests, fetchImpl } = fixture({ invalidNetworkId: true });
    const report = await runPublicTestnetPreflight({ fetchImpl });
    expect(report.public_preflight_passed).toBe(false);
    expect(report.checks.sccp.error).toContain("uppercase hex");
    expect(requests).toHaveLength(6);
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
