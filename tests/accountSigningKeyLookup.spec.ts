// @vitest-environment node

import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_SIGNING_KEY_LOOKUP_TIMEOUT_MS,
  fetchRegisteredAccountSigningKey,
} from "../electron/accountSigningKeyLookup";
import { nodeFetch } from "../electron/nodeFetch";
import { ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES } from "../electron/offchainSigningKey";

const ACCOUNT_ID = "testuﾛ1PaQｽGh1";
const PUBLIC_KEY_HEX = "c2".repeat(32);
const BODY = JSON.stringify({
  public_key: `ed0120${PUBLIC_KEY_HEX.toUpperCase()}`,
  generation: 2,
});
const NOT_FOUND = JSON.stringify({
  code: "account_signing_key_not_found",
  message: "the account has no active off-chain signing key",
});
const OVERSIZED_BYTES = 4 * 1024 * 1024;

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

describe("account signing key lookup", () => {
  let server: Server;
  let toriiUrl: string;
  let handlers: Handler[];
  let requests: Array<{
    method: string | undefined;
    url: string | undefined;
    headers: IncomingMessage["headers"];
  }>;

  beforeEach(async () => {
    handlers = [];
    requests = [];
    server = createServer((req, res) => {
      requests.push({ method: req.method, url: req.url, headers: req.headers });
      const handler = handlers.shift();
      if (!handler) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("unexpected request");
        return;
      }
      handler(req, res);
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    toriiUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const reply =
    (status: number, body: string, headers: Record<string, string> = {}) =>
    (_req: IncomingMessage, res: ServerResponse) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Content-Length": String(Buffer.byteLength(body)),
        ...headers,
      });
      res.end(body);
    };

  /**
   * Streams a chunked body far past the limit and records whether the client
   * cut the connection before the server could finish it.
   */
  const streamOversized = (
    status: number,
    contentType = "application/json",
  ) => {
    const observed = { written: 0, finished: false, closed: false };
    const handler: Handler = (_req, res) => {
      const chunk = Buffer.alloc(512, 0x20);
      res.writeHead(status, { "Content-Type": contentType });
      res.on("close", () => {
        observed.closed = true;
      });
      const pump = () => {
        if (res.destroyed) return;
        if (observed.written >= OVERSIZED_BYTES) {
          observed.finished = true;
          res.end();
          return;
        }
        res.write(chunk);
        observed.written += chunk.length;
        setImmediate(pump);
      };
      pump();
    };
    return { handler, observed };
  };

  const lookup = (fetchImpl?: typeof nodeFetch) =>
    fetchRegisteredAccountSigningKey({
      toriiUrl,
      accountId: ACCOUNT_ID,
      ...(fetchImpl ? { fetchImpl } : {}),
    });

  it("reads the registered key with one public, unsigned GET", async () => {
    expect(ACCOUNT_SIGNING_KEY_LOOKUP_TIMEOUT_MS).toBe(15_000);
    handlers.push(reply(200, BODY));

    await expect(lookup()).resolves.toEqual({
      publicKeyHex: PUBLIC_KEY_HEX,
      generation: 2,
    });

    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      method: "GET",
      url: `/v1/accounts/${encodeURIComponent(ACCOUNT_ID)}/signing-key`,
    });
    expect(requests[0].headers.accept).toBe("application/json");
    for (const header of [
      "authorization",
      "x-iroha-account",
      "x-iroha-signature",
      "x-iroha-timestamp-ms",
      "x-iroha-nonce",
    ]) {
      expect(requests[0].headers[header]).toBeUndefined();
    }
  });

  it("returns null for the endpoint's 404", async () => {
    handlers.push(reply(404, NOT_FOUND));
    await expect(lookup()).resolves.toBeNull();
    expect(requests).toHaveLength(1);
  });

  it("cuts off an oversized chunked success body at the transport", async () => {
    const { handler, observed } = streamOversized(200);
    handlers.push(handler);

    await expect(lookup()).rejects.toThrow(
      `nodeFetch response body exceeds ${ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES} bytes.`,
    );

    // The client dropped the connection long before the body was complete.
    await vi.waitFor(() => expect(observed.closed).toBe(true));
    expect(observed.finished).toBe(false);
    expect(observed.written).toBeLessThan(OVERSIZED_BYTES);
    expect(requests).toHaveLength(1);
  });

  it("cuts off an oversized error, not-found or rate-limit body the same way", async () => {
    for (const status of [500, 404, 429]) {
      requests.length = 0;
      const { handler, observed } = streamOversized(status, "text/plain");
      handlers.push(handler);

      await expect(lookup()).rejects.toThrow(
        `nodeFetch response body exceeds ${ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES} bytes.`,
      );

      await vi.waitFor(() => expect(observed.closed).toBe(true));
      expect(observed.finished).toBe(false);
      // An unbounded body is a failure, never "no key" and never retried.
      expect(requests).toHaveLength(1);
    }
  });

  it("refuses a declared oversized body before reading it", async () => {
    handlers.push((_req, res) => {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Content-Length": String(ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES + 1),
      });
      res.write(BODY);
    });
    await expect(lookup()).rejects.toThrow(
      `nodeFetch response body exceeds ${ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES} bytes.`,
    );
  });

  it("bounds every attempt, including the retry after a rate limit", async () => {
    handlers.push(
      reply(429, JSON.stringify({ code: "rate_limited" }), {
        "Retry-After": "0",
      }),
      reply(200, BODY),
    );
    const fetchImpl = vi.fn<typeof nodeFetch>((...args) => nodeFetch(...args));

    await expect(lookup(fetchImpl)).resolves.toEqual({
      publicKeyHex: PUBLIC_KEY_HEX,
      generation: 2,
    });

    expect(requests).toHaveLength(2);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    for (const call of fetchImpl.mock.calls) {
      expect(call[1]).toMatchObject({ method: "GET", redirect: "error" });
      expect(call[1]?.signal).toBeInstanceOf(AbortSignal);
      expect(call[2]).toEqual({
        maxResponseBytes: ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES,
      });
    }
  });

  it("fails on other statuses and on bodies that are not the exact record", async () => {
    handlers.push(reply(500, JSON.stringify({ code: "internal" })));
    await expect(lookup()).rejects.toThrow("lookup failed with HTTP 500");

    handlers.push(reply(302, "", { Location: "https://example.test/" }));
    await expect(lookup()).rejects.toThrow("lookup failed with HTTP 302");

    handlers.push(reply(200, BODY, { "Content-Type": "text/plain" }));
    await expect(lookup()).rejects.toThrow("did not return application/json");

    for (const body of [
      "not json",
      JSON.stringify({ public_key: `ed0120${PUBLIC_KEY_HEX}`, generation: 2 }),
      JSON.stringify({ ...JSON.parse(BODY), generation: 0 }),
      JSON.stringify({ ...JSON.parse(BODY), account: ACCOUNT_ID }),
      `{"generation":1,"generation":2,"public_key":"ed0120${PUBLIC_KEY_HEX.toUpperCase()}"}`,
    ]) {
      handlers.push(reply(200, body));
      await expect(lookup()).rejects.toThrow();
    }
  });

  it("stops at the caller's deadline", async () => {
    handlers.push(() => {
      // Never answers.
    });
    await expect(
      fetchRegisteredAccountSigningKey({
        toriiUrl,
        accountId: ACCOUNT_ID,
        signal: AbortSignal.timeout(50),
      }),
    ).rejects.toThrow();
    expect(requests).toHaveLength(1);
  });

  it("makes no request for a non-canonical endpoint or a missing account", async () => {
    for (const input of [
      { toriiUrl: `${toriiUrl}/`, accountId: ACCOUNT_ID },
      { toriiUrl: `${toriiUrl}/proxy`, accountId: ACCOUNT_ID },
      { toriiUrl: "http://example.test", accountId: ACCOUNT_ID },
      { toriiUrl, accountId: "" },
    ]) {
      await expect(fetchRegisteredAccountSigningKey(input)).rejects.toThrow();
    }
    expect(requests).toHaveLength(0);
  });
});
