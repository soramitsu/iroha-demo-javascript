import { describe, expect, it, vi } from "vitest";

import {
  extractExplorerTransactionRejectionReason,
  explorerHashHex,
  parseGlobalPipelineStatus,
  TransactionFinalityIntegrityError,
  waitForFinalizedTransaction,
} from "../electron/transactionFinality";

const HASH = "ab".repeat(32);
const BLOCK_HASH = "cd".repeat(32);
const HASH_LITERAL =
  "hash:ABABABABABABABABABABABABABABABABABABABABABABABABABABABABABABABAB#B99E";
const BLOCK_HASH_LITERAL =
  "hash:CDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCDCD#2A02";
const OTHER_HASH_LITERAL =
  "hash:EFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEFEF#D4FC";

const status = (
  kind: string,
  options: {
    resolvedFrom?: "queue" | "cache" | "state";
    blockHeight?: number | null;
    hash?: string;
  } = {},
) => ({
  hash: options.hash ?? HASH,
  status: {
    kind,
    ...(options.blockHeight === undefined
      ? {}
      : { block_height: options.blockHeight }),
  },
  scope: "global",
  resolved_from: options.resolvedFrom ?? "state",
});

const transaction = {
  authority: "test-authority",
  hash: HASH_LITERAL,
  block: 17,
  created_at: "2026-08-31T00:00:00Z",
  executable: "Instructions",
  status: "Committed",
  rejection_reason: null,
  executable_payload: {},
  metadata: {},
  nonce: null,
  signature: "signature",
  time_to_live: null,
};

const block = {
  hash: BLOCK_HASH_LITERAL,
  height: 17,
  created_at: "2026-08-31T00:00:00Z",
  prev_block_hash: OTHER_HASH_LITERAL,
  transactions_hash: HASH_LITERAL,
  transactions_rejected: 0,
  transactions_total: 1,
};

const dependencies = (
  getGlobalStatus: () => Promise<unknown>,
  overrides: Partial<{
    getExplorerTransaction: () => Promise<unknown>;
    getExplorerBlock: (height: number) => Promise<unknown>;
    wait: (delayMs: number) => Promise<void>;
    now: () => number;
  }> = {},
) => ({
  hashHex: HASH,
  timeoutMs: 1_000,
  intervalMs: 1,
  getGlobalStatus,
  getExplorerTransaction:
    overrides.getExplorerTransaction ?? (async () => transaction),
  getExplorerBlock: overrides.getExplorerBlock ?? (async () => block),
  wait: overrides.wait ?? (async () => undefined),
  ...(overrides.now ? { now: overrides.now } : {}),
});

describe("transaction finalized-block boundary", () => {
  it("projects only checksummed native explorer Hash literals to digest bytes", () => {
    expect(explorerHashHex(HASH_LITERAL, "hash")).toBe(HASH);
  });

  it.each([
    HASH,
    HASH.toUpperCase(),
    HASH_LITERAL.toLowerCase(),
    ` ${HASH_LITERAL}`,
    `${HASH_LITERAL}\n`,
    `${HASH_LITERAL}\r\n`,
    `${HASH_LITERAL.slice(0, -4)}0000`,
    "hash:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA#0E5B",
  ])("rejects retired or invalid explorer hash %s", (value) => {
    expect(() => explorerHashHex(value, "hash")).toThrow(
      TransactionFinalityIntegrityError,
    );
  });

  it("requires absent rather than null block_height when the DTO has no height", () => {
    expect(
      parseGlobalPipelineStatus(
        status("Queued", { resolvedFrom: "queue" }),
        HASH,
      ),
    ).toMatchObject({ kind: "Queued", blockHeight: null });

    expect(() =>
      parseGlobalPipelineStatus(
        status("Queued", { resolvedFrom: "queue", blockHeight: null }),
        HASH,
      ),
    ).toThrow(TransactionFinalityIntegrityError);
  });

  it("does not accept Committed and resolves only after stable Applied state plus finalized block evidence", async () => {
    const getGlobalStatus = vi
      .fn()
      .mockResolvedValueOnce(
        status("Committed", { resolvedFrom: "cache", blockHeight: 17 }),
      )
      .mockResolvedValue(
        status("Applied", { resolvedFrom: "state", blockHeight: 17 }),
      );

    await expect(
      waitForFinalizedTransaction(dependencies(getGlobalStatus)),
    ).resolves.toEqual({
      proof: {
        status: "finalized",
        transactionHash: HASH,
        blockHeight: 17,
        blockHash: BLOCK_HASH,
        finalizedBlockHeight: 17,
      },
      statusPayload: status("Applied", {
        resolvedFrom: "state",
        blockHeight: 17,
      }),
      transactionPayload: transaction,
    });
    expect(getGlobalStatus).toHaveBeenCalledTimes(3);
  });

  it("times out rather than treating accepted or Committed as success", async () => {
    let clock = 0;
    const getGlobalStatus = vi
      .fn()
      .mockResolvedValue(
        status("Committed", { resolvedFrom: "cache", blockHeight: 17 }),
      );

    await expect(
      waitForFinalizedTransaction({
        ...dependencies(getGlobalStatus, {
          now: () => clock,
          wait: async (delayMs) => {
            clock += Math.max(1, delayMs);
          },
        }),
        timeoutMs: 2,
      }),
    ).rejects.toThrow(
      `Transaction ${HASH} stayed in Committed and was not proven in a finalized block`,
    );
  });

  it("requires Applied state to remain stable across account-visible evidence reads", async () => {
    const getGlobalStatus = vi
      .fn()
      .mockResolvedValueOnce(status("Applied", { blockHeight: 17 }))
      .mockResolvedValueOnce(
        status("Committed", { resolvedFrom: "cache", blockHeight: 17 }),
      )
      .mockResolvedValue(status("Applied", { blockHeight: 17 }));
    const getExplorerBlock = vi.fn().mockResolvedValue(block);
    await expect(
      waitForFinalizedTransaction(
        dependencies(getGlobalStatus, { getExplorerBlock }),
      ),
    ).resolves.toMatchObject({
      proof: { blockHeight: 17, finalizedBlockHeight: 17 },
    });
    expect(getGlobalStatus).toHaveBeenCalledTimes(4);
    expect(getExplorerBlock).toHaveBeenCalledTimes(4);
  });

  it.each(["Rejected", "Expired"])(
    "stops on terminal %s during confirmation even with a custom failure formatter",
    async (kind) => {
      const getGlobalStatus = vi
        .fn()
        .mockResolvedValueOnce(status("Applied", { blockHeight: 17 }))
        .mockResolvedValueOnce(status(kind, { blockHeight: 17 }))
        .mockResolvedValue(status("Applied", { blockHeight: 17 }));
      const failure = new Error(`Formatted ${kind} reason`);
      const buildTerminalFailure = vi.fn().mockResolvedValue(failure);
      const wait = vi.fn();
      await expect(
        waitForFinalizedTransaction({
          ...dependencies(getGlobalStatus, { wait }),
          buildTerminalFailure,
        }),
      ).rejects.toBe(failure);
      expect(getGlobalStatus).toHaveBeenCalledTimes(2);
      expect(buildTerminalFailure).toHaveBeenCalledWith(
        kind,
        status(kind, { blockHeight: 17 }),
      );
      expect(wait).not.toHaveBeenCalled();
    },
  );

  it("confirms ordinary-account writes with only transaction and block reads", async () => {
    const getExplorerBlock = vi.fn().mockResolvedValue(block);
    const getExplorerTransaction = vi.fn().mockResolvedValue(transaction);
    await expect(
      waitForFinalizedTransaction(
        dependencies(async () => status("Applied", { blockHeight: 17 }), {
          getExplorerBlock,
          getExplorerTransaction,
        }),
      ),
    ).resolves.toMatchObject({ proof: { finalizedBlockHeight: 17 } });
    expect(getExplorerTransaction).toHaveBeenCalledTimes(1);
    expect(getExplorerBlock).toHaveBeenCalledTimes(2);
    expect(getExplorerBlock).toHaveBeenNthCalledWith(1, 17);
    expect(getExplorerBlock).toHaveBeenNthCalledWith(2, 17);
  });

  it.each([
    { hash: OTHER_HASH_LITERAL },
    { transactions_hash: OTHER_HASH_LITERAL },
    { created_at: "2026-08-31T00:00:01Z" },
    { height: 18 },
  ])(
    "rejects a changed containing block after Applied confirmation: %j",
    async (changed) => {
      const getExplorerBlock = vi
        .fn()
        .mockResolvedValueOnce(block)
        .mockResolvedValue({ ...block, ...changed });
      await expect(
        waitForFinalizedTransaction(
          dependencies(async () => status("Applied", { blockHeight: 17 }), {
            getExplorerBlock,
          }),
        ),
      ).rejects.toThrow(
        "The transaction block changed across authoritative Applied confirmations.",
      );
    },
  );

  it("fails closed when Applied is not resolved from authoritative state", async () => {
    await expect(
      waitForFinalizedTransaction(
        dependencies(async () =>
          status("Applied", {
            resolvedFrom: "cache",
            blockHeight: 17,
          }),
        ),
      ),
    ).rejects.toBeInstanceOf(TransactionFinalityIntegrityError);
  });

  it("fails closed when explorer inclusion points at a different hash", async () => {
    await expect(
      waitForFinalizedTransaction(
        dependencies(
          async () =>
            status("Applied", {
              resolvedFrom: "state",
              blockHeight: 17,
            }),
          {
            getExplorerTransaction: async () => ({
              ...transaction,
              hash: OTHER_HASH_LITERAL,
            }),
          },
        ),
      ),
    ).rejects.toThrow(
      "Explorer transaction hash does not match the submitted transaction.",
    );
  });

  it("rejects a block summary that does not expose its transaction root", async () => {
    await expect(
      waitForFinalizedTransaction(
        dependencies(
          async () =>
            status("Applied", {
              resolvedFrom: "state",
              blockHeight: 17,
            }),
          {
            getExplorerBlock: async () => ({
              ...block,
              transactions_hash: null,
            }),
          },
        ),
      ),
    ).rejects.toThrow(
      "Explorer block.transactions_hash must be a canonical marked Iroha Hash literal.",
    );
  });

  it("rejects missing or unknown fields in fixed explorer DTOs", async () => {
    const getGlobalStatus = async () =>
      status("Applied", { resolvedFrom: "state", blockHeight: 17 });

    await expect(
      waitForFinalizedTransaction(
        dependencies(getGlobalStatus, {
          getExplorerTransaction: async () => ({
            ...transaction,
            legacy_reason: null,
          }),
        }),
      ),
    ).rejects.toThrow(
      "Explorer transaction must contain exactly: authority, hash, block, created_at, executable, status, rejection_reason, executable_payload, metadata, nonce, signature, time_to_live.",
    );

    const incompleteBlock: Partial<typeof block> = { ...block };
    delete incompleteBlock.transactions_rejected;
    await expect(
      waitForFinalizedTransaction(
        dependencies(getGlobalStatus, {
          getExplorerBlock: async () => incompleteBlock,
        }),
      ),
    ).rejects.toThrow("Explorer block must contain exactly:");
  });

  it("decodes only the exact current rejection DTO", () => {
    expect(
      extractExplorerTransactionRejectionReason({
        ...transaction,
        status: "Rejected",
        rejection_reason: {
          reason: "AQI=",
          message: "denied",
        },
      }),
    ).toBe("denied");

    expect(() =>
      extractExplorerTransactionRejectionReason({
        ...transaction,
        status: "Rejected",
        rejection_reason: "denied",
      }),
    ).toThrow("Explorer transaction.rejection_reason must be an object.");

    expect(() =>
      extractExplorerTransactionRejectionReason({
        ...transaction,
        status: "Rejected",
        rejection_reason: {
          encoded: "0102",
          json: { NotPermitted: "denied" },
          message: "denied",
        },
      }),
    ).toThrow("exactly: reason, message");

    expect(() =>
      extractExplorerTransactionRejectionReason({
        ...transaction,
        status: "Rejected",
        rejection_reason: {
          reason: { NotPermitted: "denied" },
          message: "denied",
        },
      }),
    ).toThrow("rejection_reason.reason must be a string");

    const withoutCurrentReason: Partial<typeof transaction> & {
      rejectionReason?: { message: string };
    } = { ...transaction };
    delete withoutCurrentReason.rejection_reason;
    expect(() =>
      extractExplorerTransactionRejectionReason({
        ...withoutCurrentReason,
        rejectionReason: { message: "denied" },
      }),
    ).toThrow("Explorer transaction must contain exactly:");
  });

  it("rejects unknown fields in the fixed pipeline status DTO", async () => {
    await expect(
      waitForFinalizedTransaction(
        dependencies(async () => ({
          ...status("Applied", {
            resolvedFrom: "state",
            blockHeight: 17,
          }),
          legacy_status: "Applied",
        })),
      ),
    ).rejects.toThrow("Global pipeline status must contain exactly:");
  });
});
