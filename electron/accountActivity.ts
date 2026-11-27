import { NetworkId, ListQuery, decodePage } from "@iroha/iroha-js";
import { buildCanonicalJsonRequest } from "@iroha/iroha-js/canonical-request";
import { normalizeEndpointUrl } from "../src/utils/endpoint";
import { normalizeCanonicalAccountIdLiteral } from "./accountAddress";
import { nodeFetch, ResponseByteLimitError } from "./nodeFetch";
import {
  assertExplorerTransactionDetail,
  explorerHashHex,
  extractExplorerTransactionRejectionReason,
} from "./transactionFinality";
import type { CanonicalExplorerReadAuth } from "./canonicalExplorerRead";
import type {
  AccountActivityInput,
  AccountActivityItem,
  AccountActivityPage,
  AccountTransactionDetail,
} from "../src/types/activity";

const fail = (): never => {
  throw new Error(
    "Account activity does not match the current network contract.",
  );
};
const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return fail();
  return value as Record<string, unknown>;
};
const integer = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0;
const HASH = /^[0-9a-f]{64}$/u;
const MAX_ACTIVITY_RESPONSE_BYTES = 1024 * 1024;
const byteBoundError = () =>
  new Error("Activity response exceeds its byte bound.");
const boundedActivityFetch: typeof fetch = async (input, init) => {
  try {
    return await nodeFetch(input, init, {
      maxResponseBytes: MAX_ACTIVITY_RESPONSE_BYTES,
    });
  } catch (error) {
    if (error instanceof ResponseByteLimitError) throw byteBoundError();
    throw error;
  }
};

const readActivityResponse = async (response: Response): Promise<unknown> => {
  const declaredLength = response.headers.get("content-length");
  if (
    declaredLength !== null &&
    (!/^(?:0|[1-9][0-9]*)$/u.test(declaredLength) ||
      Number(declaredLength) > MAX_ACTIVITY_RESPONSE_BYTES)
  ) {
    await response.body?.cancel().catch(() => undefined);
    throw byteBoundError();
  }
  if (!response.body) return fail();
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  try {
    for (
      let next = await reader.read();
      !next.done;
      next = await reader.read()
    ) {
      const { value } = next;
      if (value.byteLength > MAX_ACTIVITY_RESPONSE_BYTES - total)
        throw byteBoundError();
      total += value.byteLength;
      chunks.push(Buffer.from(value));
    }
    const decoder = new TextDecoder("utf-8", { fatal: true });
    return JSON.parse(decoder.decode(Buffer.concat(chunks, total)));
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
};
const requiredRow = [
  "id",
  "source",
  "type",
  "status",
  "direction",
  "account_id",
];
const optionalText = [
  "counterparty_account_id",
  "asset_id",
  "asset_definition_id",
  "amount",
  "tx_hash",
  "operation_id",
  "requesting_fi_id",
];
const requiredNumber = ["block_height", "block_index", "movement_index"];
const optionalNumber = ["timestamp_ms", "expires_at_ms", "finalized_at_ms"];
const allowedRow = new Set([
  ...requiredRow,
  ...requiredNumber,
  ...optionalText,
  ...optionalNumber,
  "result_ok",
]);

export const parseAccountActivity = (
  value: unknown,
  accountId: string,
  limit: number,
): AccountActivityPage => {
  let page: ReturnType<typeof decodePage>;
  try {
    page = decodePage(value);
  } catch {
    return fail();
  }
  if (page.items.length > limit) fail();
  const items = (page.items as unknown[]).map((value) => {
    const row = record(value);
    if (
      Object.keys(row).some((key) => !allowedRow.has(key)) ||
      requiredRow.some((key) => typeof row[key] !== "string") ||
      requiredNumber.some((key) => !integer(row[key])) ||
      row.account_id !== accountId
    )
      fail();
    if (
      optionalText.some((key) => key in row && typeof row[key] !== "string") ||
      optionalNumber.some((key) => key in row && !integer(row[key]))
    )
      fail();
    if (
      ("result_ok" in row && typeof row.result_ok !== "boolean") ||
      ("tx_hash" in row && !HASH.test(row.tx_hash as string))
    )
      fail();
    return row as unknown as AccountActivityItem;
  });
  return { ...page, items };
};

export const readAccountActivity = async (
  input: AccountActivityInput,
  auth: CanonicalExplorerReadAuth,
  fetchImpl: typeof fetch = boundedActivityFetch,
): Promise<AccountActivityPage> => {
  if (
    !integer(input.limit) ||
    input.limit < 1 ||
    input.limit > 25 ||
    "offset" in input ||
    (input.cursor !== undefined &&
      (typeof input.cursor !== "string" || !input.cursor))
  )
    throw new Error("Invalid activity page.");
  const accountId = normalizeCanonicalAccountIdLiteral(
    input.accountId,
    "accountId",
    input.networkPrefix,
  );
  const path = `/v1/accounts/${encodeURIComponent(accountId)}/history`;
  const query = new URLSearchParams(
    ListQuery.from({ limit: input.limit, cursor: input.cursor }).toQueryPairs(),
  );
  const baseUrl = normalizeEndpointUrl(input.toriiUrl);
  const request = await buildCanonicalJsonRequest({
    accountId: auth.accountId,
    networkId: NetworkId.parse(auth.networkId),
    method: "GET",
    path,
    query,
    baseUrl,
    privateKey: auth.privateKey,
  });
  const response = await fetchImpl(`${baseUrl}${path}?${query}`, {
    method: request.method,
    headers: request.headers,
    redirect: "error",
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`Unable to load activity (HTTP ${response.status}).`);
  }
  return parseAccountActivity(
    await readActivityResponse(response),
    accountId,
    input.limit,
  );
};

export const projectTransactionDetail = (
  value: unknown,
  expectedHash: string,
): AccountTransactionDetail => {
  const transaction = assertExplorerTransactionDetail(value);
  const hash = explorerHashHex(transaction.hash, "Explorer transaction.hash");
  if (hash !== expectedHash)
    throw new Error("Transaction detail does not match the requested hash.");
  return {
    hash,
    authority: transaction.authority as string,
    createdAt: transaction.created_at as string,
    blockHeight: transaction.block as number,
    blockHash: null,
    status: transaction.status as string,
    rejectionReason: extractExplorerTransactionRejectionReason(value),
    fee: null,
  };
};
