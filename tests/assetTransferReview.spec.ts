import { describe, expect, it, vi } from "vitest";
import {
  AssetTransferReviewBoundary,
  AssetTransferRejectedError,
  projectTransferFees,
  type AssetTransferReviewDependencies,
  type PreparedTransferDraft,
} from "../electron/assetTransferReview";
import type { FeeQuoteResponse } from "@iroha/iroha-js";
import type { PrepareAssetTransferInput } from "../src/types/assetTransfer";

const context = {
  toriiUrl: "https://torii.example",
  chainId: "chain",
  networkId: "exact-network",
  networkPrefix: 369,
  accountId: "alice",
};
const input: PrepareAssetTransferInput = {
  ...context,
  assetDefinitionId: "asset-a",
  destinationAccountId: "bob",
  quantity: "10",
  memo: "lunch",
};
const decode = (literal: string) => {
  const [integer, fraction = ""] = literal.split(".");
  return { mantissa: BigInt(integer + fraction), scale: fraction.length };
};
const fee = (
  amount = "0.2",
  asset = "asset-a",
  kind: "nexus" | "pipeline_gas" = "nexus",
) => ({
  kind: { kind, value: null },
  asset_definition_id: asset,
  max_amount: amount,
});
const quote = (components = [fee()]): FeeQuoteResponse => ({
  intent: {
    payer: "authority",
    value: { charge_limits: components, gas_limit: null },
  },
  components,
  observation: {
    ledger_time_ms: 1000,
    next_block_height: 7,
    route_dataspace_id: 0,
  },
  capacities: [],
  decision: {
    status: "accepted",
    value: {
      debit_source: { kind: "account", value: "alice" },
      program_revision: null,
    },
  },
});
const draft = (): PreparedTransferDraft => {
  const payload = {
    authority: "alice",
    creation_time_ms: 1000,
    time_to_live_ms: null,
    nonce: 17,
    metadata: { memo: "lunch" },
    instructions: ["frozen-transfer"],
  };
  return {
    context: { ...context },
    transfer: {
      destinationAccountId: "bob",
      assetDefinitionId: "asset-a",
      quantity: "10",
      memo: "lunch",
    },
    draft: {
      payload,
      payloadJson: JSON.stringify(payload),
      payloadBytes: Buffer.from("exact-unsigned-payload"),
      payloadHash: Buffer.from("hash"),
    },
    quote: quote(),
  };
};
const hash = "ab".repeat(32);
const result = () => ({
  hash,
  finality: {
    status: "finalized" as const,
    transactionHash: hash,
    blockHeight: 7,
    blockHash: "cd".repeat(32),
    finalizedBlockHeight: 9,
  },
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};
const fixture = () => {
  let clock = 1000;
  let token = 0;
  const prepared = draft();
  const dependencies = {
    prepare: vi.fn().mockResolvedValue(prepared),
    verifyContext: vi.fn().mockResolvedValue(undefined),
    quote: vi.fn().mockResolvedValue(quote()),
    sign: vi
      .fn()
      .mockResolvedValue({ signedTransaction: Buffer.from("signed"), hash }),
    submit: vi.fn().mockResolvedValue(undefined),
    waitForFinality: vi.fn().mockResolvedValue(result()),
    decodeQuantity: decode,
    now: () => clock,
    randomToken: () => `review-${++token}`,
  } satisfies AssetTransferReviewDependencies;
  const boundary = new AssetTransferReviewBoundary(dependencies);
  return {
    boundary,
    dependencies,
    prepared,
    tick: (milliseconds: number) => {
      clock += milliseconds;
    },
  };
};

describe("asset transfer review boundary", () => {
  it("quotes before review and signs only the privately retained exact draft and intent", async () => {
    const { boundary, dependencies, prepared } = fixture();
    const review = await boundary.prepare(input);
    expect(dependencies.sign).not.toHaveBeenCalled();
    expect(dependencies.submit).not.toHaveBeenCalled();
    expect(review.maximumDebits).toEqual([
      { assetDefinitionId: "asset-a", maximumAmount: "10.2" },
    ]);
    review.transfer.destinationAccountId = "mallory";
    review.feeLines[0].maximumAmount = "999";
    prepared.draft.payload.metadata = { memo: "tampered after prepare" };
    prepared.quote.intent.value.charge_limits = [fee("900")];
    const outcome = await boundary.confirm({
      reviewToken: review.reviewToken,
      expectedContext: context,
    });
    expect(outcome).toEqual({ kind: "finalized", result: result() });
    const [signedDraft, signedQuote] = dependencies.sign.mock.calls[0];
    expect(signedDraft.payloadJson).toContain('"memo":"lunch"');
    expect(signedQuote.intent.value.charge_limits[0].max_amount).toBe("0.2");
    expect(dependencies.quote.mock.calls[0][0]).toBe(signedDraft);
  });

  it("requires a new review for changed fee limits, including lower fees", async () => {
    const { boundary, dependencies } = fixture();
    const review = await boundary.prepare(input);
    dependencies.quote.mockResolvedValue(quote([fee("0.1")]));
    const outcome = await boundary.confirm({
      reviewToken: review.reviewToken,
      expectedContext: context,
    });
    expect(outcome.kind).toBe("review_changed");
    expect(dependencies.sign).not.toHaveBeenCalled();
    if (outcome.kind !== "review_changed") throw new Error("missing review");
    expect(outcome.review.reviewToken).not.toBe(review.reviewToken);
    expect(outcome.review.maximumDebits[0].maximumAmount).toBe("10.1");
    await expect(
      boundary.confirm({
        reviewToken: review.reviewToken,
        expectedContext: context,
      }),
    ).rejects.toThrow(/Review/);
    await boundary.confirm({
      reviewToken: outcome.review.reviewToken,
      expectedContext: context,
    });
    expect(dependencies.sign).toHaveBeenCalledTimes(1);
    expect(
      dependencies.sign.mock.calls[0][1].intent.value.charge_limits[0]
        .max_amount,
    ).toBe("0.1");
  });

  it.each([
    "accountId",
    "networkId",
    "chainId",
    "toriiUrl",
    "networkPrefix",
  ] as const)("invalidates unsigned review when %s changes", async (key) => {
    const { boundary, dependencies } = fixture();
    const review = await boundary.prepare(input);
    const changed = {
      ...context,
      [key]: key === "networkPrefix" ? 753 : "changed",
    };
    await expect(
      boundary.confirm({
        reviewToken: review.reviewToken,
        expectedContext: changed,
      }),
    ).rejects.toThrow(/changed/);
    expect(dependencies.sign).not.toHaveBeenCalled();
    await expect(
      boundary.confirm({
        reviewToken: review.reviewToken,
        expectedContext: context,
      }),
    ).rejects.toThrow(/Review/);
  });

  it("expires locally after two minutes without inventing a quote expiry", async () => {
    const { boundary, dependencies, tick } = fixture();
    const review = await boundary.prepare(input);
    expect(review.reviewExpiresAtMs).toBe(121000);
    tick(120000);
    await expect(
      boundary.confirm({
        reviewToken: review.reviewToken,
        expectedContext: context,
      }),
    ).rejects.toThrow(/timed out/);
    expect(dependencies.sign).not.toHaveBeenCalled();
  });

  it("honors an earlier signed transaction TTL", async () => {
    const { boundary, prepared } = fixture();
    prepared.draft.payload.time_to_live_ms = 30000;
    prepared.draft.payloadJson = JSON.stringify(prepared.draft.payload);
    const review = await boundary.prepare(input);
    expect(review.reviewExpiresAtMs).toBe(31000);
  });

  it("cancels an in-flight preparation even when the backend ignores AbortSignal", async () => {
    const { boundary, dependencies } = fixture();
    const pending = deferred<PreparedTransferDraft>();
    dependencies.prepare.mockReturnValueOnce(pending.promise);
    const preparing = boundary.prepare(input);
    const assertion = expect(preparing).rejects.toThrow(/cancelled/);
    boundary.cancel({});
    pending.resolve(draft());
    await assertion;
    expect(dependencies.sign).not.toHaveBeenCalled();
  });

  it("discards an older preparation that completes after a newer one", async () => {
    const { boundary, dependencies } = fixture();
    const old = deferred<PreparedTransferDraft>();
    dependencies.prepare.mockReturnValueOnce(old.promise);
    const first = boundary.prepare(input);
    const assertion = expect(first).rejects.toThrow(/cancelled/);
    const latest = await boundary.prepare(input);
    old.resolve(draft());
    await assertion;
    await boundary.confirm({
      reviewToken: latest.reviewToken,
      expectedContext: context,
    });
    expect(dependencies.submit).toHaveBeenCalledTimes(1);
  });

  it.each(["verifyContext", "quote", "sign"] as const)(
    "cancels safely while %s is pending",
    async (phase) => {
      const { boundary, dependencies } = fixture();
      const pause = deferred<any>();
      dependencies[phase].mockReturnValueOnce(pause.promise);
      const review = await boundary.prepare(input);
      const confirming = boundary.confirm({
        reviewToken: review.reviewToken,
        expectedContext: context,
      });
      const assertion = expect(confirming).rejects.toThrow(/cancelled/);
      // Allow the confirmation to arrive at the selected dependency.
      for (let i = 0; i < 6; i++) await Promise.resolve();
      expect(dependencies[phase]).toHaveBeenCalled();
      boundary.cancel({ reviewToken: review.reviewToken });
      pause.resolve(
        phase === "quote"
          ? quote()
          : phase === "sign"
            ? { signedTransaction: Buffer.from("signed"), hash }
            : undefined,
      );
      await assertion;
      expect(dependencies.submit).not.toHaveBeenCalled();
    },
  );

  it("deduplicates confirmation during submission and after completion", async () => {
    const { boundary, dependencies } = fixture();
    const pending = deferred<void>();
    dependencies.submit.mockReturnValueOnce(pending.promise);
    const review = await boundary.prepare(input);
    const args = { reviewToken: review.reviewToken, expectedContext: context };
    const first = boundary.confirm(args);
    const second = boundary.confirm(args);
    expect(first).toBe(second);
    pending.resolve(undefined);
    await expect(first).resolves.toEqual({
      kind: "finalized",
      result: result(),
    });
    await boundary.confirm(args);
    expect(dependencies.sign).toHaveBeenCalledTimes(1);
    expect(dependencies.submit).toHaveBeenCalledTimes(1);
  });

  it("retains an uncertain submission hash and only checks status on retry, even after expiry/cancel", async () => {
    const { boundary, dependencies, tick } = fixture();
    dependencies.submit.mockRejectedValueOnce(new Error("socket closed"));
    const review = await boundary.prepare(input);
    const args = { reviewToken: review.reviewToken, expectedContext: context };
    await expect(boundary.confirm(args)).resolves.toEqual({
      kind: "pending",
      transactionHash: hash,
    });
    tick(300000);
    boundary.cancel({});
    expect(boundary.getPending(context)).toEqual({
      review,
      transactionHash: hash,
    });
    expect(
      boundary.getPending({ ...context, accountId: "another-account" }),
    ).toBeNull();
    const recovered = boundary.getPending(context)!;
    recovered.review.transfer.quantity = "999";
    expect(boundary.getPending(context)!.review.transfer.quantity).toBe(
      review.transfer.quantity,
    );
    await expect(boundary.confirm(args)).resolves.toEqual({
      kind: "finalized",
      result: result(),
    });
    expect(dependencies.submit).toHaveBeenCalledTimes(1);
    expect(dependencies.sign).toHaveBeenCalledTimes(1);
    expect(dependencies.waitForFinality).toHaveBeenCalledWith(hash, context);
    expect(boundary.getPending(context)).toBeNull();
  });

  it("recovers an in-flight submission after navigation and joins its existing confirmation", async () => {
    const { boundary, dependencies } = fixture();
    const submission = deferred<void>();
    const submitting = deferred<void>();
    dependencies.submit.mockImplementationOnce(() => {
      submitting.resolve(undefined);
      return submission.promise;
    });
    const review = await boundary.prepare(input);
    expect(boundary.getPending(context)).toBeNull();
    const args = { reviewToken: review.reviewToken, expectedContext: context };
    const first = boundary.confirm(args);
    await submitting.promise;
    boundary.cancel({});
    const recovered = boundary.getPending(context)!;
    expect(recovered).toEqual({ review, transactionHash: hash });
    expect(
      boundary.getPending({ ...context, networkId: "another-network" }),
    ).toBeNull();
    const afterNavigation = boundary.confirm({
      reviewToken: recovered.review.reviewToken,
      expectedContext: context,
    });
    expect(afterNavigation).toBe(first);
    submission.resolve(undefined);
    await expect(afterNavigation).resolves.toEqual({
      kind: "finalized",
      result: result(),
    });
    expect(dependencies.sign).toHaveBeenCalledTimes(1);
    expect(dependencies.submit).toHaveBeenCalledTimes(1);
    expect(boundary.getPending(context)).toBeNull();
  });

  it("does not classify a finality timeout or mismatched evidence as failure or success", async () => {
    const { boundary, dependencies } = fixture();
    dependencies.waitForFinality.mockRejectedValueOnce(new Error("timeout"));
    const review = await boundary.prepare(input);
    const args = { reviewToken: review.reviewToken, expectedContext: context };
    await expect(boundary.confirm(args)).resolves.toEqual({
      kind: "pending",
      transactionHash: hash,
    });
    dependencies.waitForFinality.mockResolvedValueOnce({
      ...result(),
      hash: "wrong",
    });
    await expect(boundary.confirm(args)).resolves.toEqual({
      kind: "pending",
      transactionHash: hash,
    });
    expect(dependencies.submit).toHaveBeenCalledTimes(1);
  });

  it("exposes authoritative rejection and never resubmits it", async () => {
    const { boundary, dependencies } = fixture();
    dependencies.waitForFinality.mockRejectedValueOnce(
      new AssetTransferRejectedError("Rejected by the ledger"),
    );
    const review = await boundary.prepare(input);
    const args = { reviewToken: review.reviewToken, expectedContext: context };
    const rejected = {
      kind: "rejected",
      transactionHash: hash,
      message: "Rejected by the ledger",
    };
    await expect(boundary.confirm(args)).resolves.toEqual(rejected);
    await expect(boundary.confirm(args)).resolves.toEqual(rejected);
    expect(dependencies.submit).toHaveBeenCalledTimes(1);
  });
});

describe("review maximum amounts", () => {
  it("aggregates same-asset components exactly and keeps other fee assets separate", () => {
    const transfer = {
      ...draft().transfer,
      quantity: "9007199254740993.0000000000000000000000000001",
    };
    const projected = projectTransferFees(
      transfer,
      quote([
        fee("0.0000000000000000000000000001"),
        fee("0.0000000000000000000000000002", "asset-a", "pipeline_gas"),
        fee("3.5", "asset-b"),
      ]),
      decode,
    );
    expect(projected.maximumDebits).toEqual([
      {
        assetDefinitionId: "asset-a",
        maximumAmount: "9007199254740993.0000000000000000000000000004",
      },
      { assetDefinitionId: "asset-b", maximumAmount: "3.5" },
    ]);
    expect(projected.feeLines).toHaveLength(3);
  });

  it("supports a zero fee without losing integer zeroes in totals", () => {
    expect(
      projectTransferFees(
        { ...draft().transfer, quantity: "100" },
        quote([fee("0")]),
        decode,
      ).maximumDebits[0].maximumAmount,
    ).toBe("100");
    expect(
      projectTransferFees(
        { ...draft().transfer, quantity: "100" },
        quote([fee("0.1"), fee("0.9")]),
        decode,
      ).maximumDebits[0].maximumAmount,
    ).toBe("101");
  });
});
