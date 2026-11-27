// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseAccountActivity,
  projectTransactionDetail,
  readAccountActivity,
} from "../electron/accountActivity";
import { nodeFetch, ResponseByteLimitError } from "../electron/nodeFetch";
import { buildCanonicalJsonRequest } from "@iroha/iroha-js/canonical-request";

vi.mock("@iroha/iroha-js/canonical-request", () => ({
  buildCanonicalJsonRequest: vi.fn(async () => ({
    method: "GET",
    headers: { "X-Iroha-Account": "signed-viewer" },
  })),
}));
vi.mock("../electron/nodeFetch", () => ({
  nodeFetch: vi.fn(),
  ResponseByteLimitError: class extends Error {},
}));

const accountId = "testuﾛ1PｸCｶrﾑhyﾜｴﾄhｳﾔSqP2GFGﾗヱﾐｹﾇﾏzﾍｵﾐMﾇﾖﾄksJヱRRJXVB";
const networkId =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
const hash = "ab".repeat(32);
const input = {
  toriiUrl: "https://torii.example",
  accountId,
  networkId,
  networkPrefix: 369,
  limit: 25,
};
const auth = {
  accountId,
  networkId,
  networkPrefix: 369,
  privateKey: Buffer.alloc(32, 1),
};
const item = () => ({
  block_height: 8,
  block_index: 0,
  movement_index: 1,
  id: "tx:one",
  source: "transaction",
  type: "transfer",
  direction: "outgoing",
  account_id: accountId,
  counterparty_account_id: accountId,
  asset_id: `6TEAJqbb8oEPmLncoNiMRbLEK6tw#${accountId}`,
  asset_definition_id: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  amount: "1250.5",
  tx_hash: hash,
  timestamp_ms: 1000,
  status: "committed",
  result_ok: true,
});
const page = () => ({
  items: [item()],
  next_cursor: null,
});
const decodedPage = () => ({
  items: [item()],
  nextCursor: null,
  total: undefined,
});
const streamResponse = (chunks: Uint8Array[], headers: HeadersInit = {}) => {
  const cancel = vi.fn();
  let index = 0;
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (index < chunks.length) controller.enqueue(chunks[index++]);
        else controller.close();
      },
      cancel,
    },
    { highWaterMark: 0 },
  );
  const response = new Response(body, { headers });
  const arrayBuffer = vi.spyOn(response, "arrayBuffer");
  return { response, cancel, arrayBuffer, reads: () => index };
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("strict account activity projection", () => {
  it("preserves the typed transfer detail and permits an empty page with continuation", () => {
    expect(parseAccountActivity(page(), accountId, 25)).toEqual(decodedPage());
    expect(
      parseAccountActivity(
        { ...page(), items: [], next_cursor: "more" },
        accountId,
        25,
      ).items,
    ).toEqual([]);
  });

  it.each([
    ["invalid total", () => ({ ...page(), total: -1 })],
    [
      "renamed items",
      () => ({ ...page(), items: undefined, transactions: [item()] }),
    ],
    ["unbounded count mode", () => ({ ...page(), count_mode: "exact" })],
    ["another query source", () => ({ ...page(), query_source: "fallback" })],
    ["coerced boolean", () => ({ ...page(), has_more: "false" })],
    ["missing cursor", () => ({ items: [item()] })],
    ["empty cursor", () => ({ ...page(), next_cursor: "" })],
    ["non-string cursor", () => ({ ...page(), next_cursor: 1 })],
    [
      "missing block coordinate",
      () => ({ ...page(), items: [{ ...item(), block_index: undefined }] }),
    ],
    [
      "unsafe block coordinate",
      () => ({
        ...page(),
        items: [{ ...item(), block_height: Number.MAX_SAFE_INTEGER + 1 }],
      }),
    ],
    [
      "negative movement index",
      () => ({ ...page(), items: [{ ...item(), movement_index: -1 }] }),
    ],
    [
      "another account",
      () => ({ ...page(), items: [{ ...item(), account_id: "another" }] }),
    ],
    [
      "retired row field",
      () => ({ ...page(), items: [{ ...item(), authority: accountId }] }),
    ],
    [
      "null optional amount",
      () => ({ ...page(), items: [{ ...item(), amount: null }] }),
    ],
    [
      "negative timestamp",
      () => ({ ...page(), items: [{ ...item(), timestamp_ms: -1 }] }),
    ],
    [
      "coerced result",
      () => ({ ...page(), items: [{ ...item(), result_ok: 1 }] }),
    ],
    [
      "noncanonical transaction hash",
      () => ({ ...page(), items: [{ ...item(), tx_hash: "ab" }] }),
    ],
  ])("rejects %s without compatibility coercion", (_label, invalid) => {
    expect(() => parseAccountActivity(invalid(), accountId, 25)).toThrow(
      "current network contract",
    );
  });

  it("rejects a response with more rows than requested", () => {
    expect(() =>
      parseAccountActivity(
        { ...page(), items: [item(), item()] },
        accountId,
        1,
      ),
    ).toThrow("current network contract");
  });

  it("requires exact transaction detail and a matching hash without inventing a fee or block hash", () => {
    const detail = {
      authority: accountId,
      hash: "hash:ABABABABABABABABABABABABABABABABABABABABABABABABABABABABABABABAB#B99E",
      block: 8,
      created_at: "2026-09-05T00:00:00Z",
      executable: "Instructions",
      status: "Rejected",
      rejection_reason: {
        reason: "AQI=",
        message: "Permission denied",
      },
      executable_payload: [],
      metadata: {},
      nonce: null,
      signature: "00",
      time_to_live: null,
    };
    expect(projectTransactionDetail(detail, hash)).toEqual({
      hash,
      authority: accountId,
      createdAt: detail.created_at,
      blockHeight: 8,
      blockHash: null,
      status: "Rejected",
      rejectionReason: "Permission denied",
      fee: null,
    });
    expect(() => projectTransactionDetail(detail, "ef".repeat(32))).toThrow(
      "requested hash",
    );
    expect(() =>
      projectTransactionDetail({ ...detail, fee: "1" }, hash),
    ).toThrow("exactly");
  });
});

describe("bounded authenticated activity read", () => {
  it("signs the exact current history route and decodes UTF-8 split across chunks", async () => {
    const bytes = Buffer.from(JSON.stringify(page()));
    const firstMultibyte = bytes.findIndex((byte) => byte > 127);
    const { response, arrayBuffer } = streamResponse([
      bytes.subarray(0, firstMultibyte + 1),
      bytes.subarray(firstMultibyte + 1),
    ]);
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(response);
    await expect(readAccountActivity(input, auth, fetchImpl)).resolves.toEqual(
      decodedPage(),
    );
    const path = `/v1/accounts/${encodeURIComponent(accountId)}/history`;
    expect(buildCanonicalJsonRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId,
        method: "GET",
        path,
        privateKey: auth.privateKey,
        baseUrl: input.toriiUrl,
        query: new URLSearchParams("limit=25"),
      }),
    );
    expect(
      String(vi.mocked(buildCanonicalJsonRequest).mock.calls[0][0].networkId),
    ).toBe(networkId);
    expect(fetchImpl).toHaveBeenCalledWith(
      `${input.toriiUrl}${path}?limit=25`,
      {
        method: "GET",
        headers: { "X-Iroha-Account": "signed-viewer" },
        redirect: "error",
      },
    );
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it("signs and sends opaque continuation cursors without offset or count mode", async () => {
    const cursor = "opaque_-cursor";
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ items: [], next_cursor: "another-page" }),
        ),
      );
    await expect(
      readAccountActivity({ ...input, cursor }, auth, fetchImpl),
    ).resolves.toEqual({
      items: [],
      nextCursor: "another-page",
      total: undefined,
    });
    const signed = vi.mocked(buildCanonicalJsonRequest).mock.calls[0][0];
    expect(signed.query).toEqual(new URLSearchParams({ limit: "25", cursor }));
    const url = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(url.searchParams.get("cursor")).toBe(cursor);
    expect([...url.searchParams.keys()].sort()).toEqual(["cursor", "limit"]);
  });

  it("requests the byte bound from the default Node transport before buffering", async () => {
    vi.mocked(nodeFetch).mockResolvedValueOnce(
      new Response(JSON.stringify(page())),
    );
    await expect(readAccountActivity(input, auth)).resolves.toEqual(
      decodedPage(),
    );
    expect(nodeFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(Object),
      { maxResponseBytes: 1024 * 1024 },
    );
    vi.mocked(nodeFetch).mockRejectedValueOnce(new ResponseByteLimitError());
    await expect(readAccountActivity(input, auth)).rejects.toThrow(
      "Activity response exceeds its byte bound.",
    );
  });

  it("rejects declared oversize before reading the stream", async () => {
    const { response, cancel, reads } = streamResponse([Buffer.alloc(1)], {
      "content-length": "1048577",
    });
    await expect(
      readAccountActivity(
        input,
        auth,
        vi.fn<typeof fetch>().mockResolvedValue(response),
      ),
    ).rejects.toThrow("byte bound");
    expect(reads()).toBe(0);
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it.each([{} as Record<string, string>, { "content-length": "1" }])(
    "stops an oversized chunked response even with misleading length %j",
    async (headers) => {
      const { response, cancel, reads, arrayBuffer } = streamResponse(
        [
          Buffer.alloc(1024 * 1024, 32),
          Buffer.alloc(1, 32),
          Buffer.alloc(100, 32),
        ],
        headers,
      );
      await expect(
        readAccountActivity(
          input,
          auth,
          vi.fn<typeof fetch>().mockResolvedValue(response),
        ),
      ).rejects.toThrow("byte bound");
      expect(reads()).toBe(2);
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(arrayBuffer).not.toHaveBeenCalled();
    },
  );

  it("accepts the exact byte limit and rejects damaged UTF-8 instead of replacement characters", async () => {
    const bytes = Buffer.from(JSON.stringify(page()));
    const exact = streamResponse([
      bytes,
      Buffer.alloc(1024 * 1024 - bytes.length, 32),
    ]);
    await expect(
      readAccountActivity(
        input,
        auth,
        vi.fn<typeof fetch>().mockResolvedValue(exact.response),
      ),
    ).resolves.toEqual(decodedPage());
    const invalid = streamResponse([
      Buffer.from([123, 34, 120, 34, 58, 34, 255, 34, 125]),
    ]);
    await expect(
      readAccountActivity(
        input,
        auth,
        vi.fn<typeof fetch>().mockResolvedValue(invalid.response),
      ),
    ).rejects.toThrow();
  });

  it.each([{ limit: 0 }, { limit: 26 }, { offset: 0 }, { cursor: "" }])(
    "rejects invalid page input %j before authenticating",
    async (invalid) => {
      await expect(
        readAccountActivity({ ...input, ...invalid }, auth),
      ).rejects.toThrow("Invalid activity page");
      expect(buildCanonicalJsonRequest).not.toHaveBeenCalled();
      expect(nodeFetch).not.toHaveBeenCalled();
    },
  );
});
