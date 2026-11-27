import { randomBytes } from "node:crypto";
import type {
  FeeQuoteResponse,
  TransactionPayloadDraftResult,
} from "@iroha/iroha-js";
import type {
  AssetTransferConfirmation,
  AssetTransferContext,
  CancelAssetTransferInput,
  ConfirmAssetTransferInput,
  PreparedAssetTransfer,
  PrepareAssetTransferInput,
} from "../src/types/assetTransfer";
import type { TransactionSubmissionResult } from "../src/types/iroha";

const REVIEW_LIFETIME_MS = 120_000;
const MAX_RETAINED_TRANSFERS = 32;
const CONTEXT_KEYS = [
  "toriiUrl",
  "chainId",
  "networkId",
  "networkPrefix",
  "accountId",
] as const;

type Decimal = { mantissa: bigint; scale: number };
export type PreparedTransferDraft = {
  context: AssetTransferContext;
  transfer: PreparedAssetTransfer["transfer"];
  draft: TransactionPayloadDraftResult;
  quote: FeeQuoteResponse;
};

export interface AssetTransferReviewDependencies {
  prepare(
    input: PrepareAssetTransferInput,
    signal: AbortSignal,
  ): Promise<PreparedTransferDraft>;
  verifyContext(
    context: AssetTransferContext,
    signal: AbortSignal,
  ): Promise<void>;
  quote(
    draft: TransactionPayloadDraftResult,
    context: AssetTransferContext,
    signal: AbortSignal,
  ): Promise<FeeQuoteResponse>;
  sign(
    draft: TransactionPayloadDraftResult,
    quote: FeeQuoteResponse,
    context: AssetTransferContext,
  ): Promise<{ signedTransaction: Buffer; hash: string }>;
  submit(
    signedTransaction: Buffer,
    context: AssetTransferContext,
  ): Promise<void>;
  waitForFinality(
    hash: string,
    context: AssetTransferContext,
  ): Promise<TransactionSubmissionResult>;
  decodeQuantity(literal: string): Decimal;
  now?: () => number;
  randomToken?: () => string;
}

/** Only authoritative terminal evidence may classify a submitted transfer as rejected. */
export class AssetTransferRejectedError extends Error {}

type Entry = {
  prepared: PreparedTransferDraft;
  review: PreparedAssetTransfer;
  controller: AbortController;
  state: "prepared" | "confirming" | "submitted" | "complete";
  hash?: string;
  inFlight?: Promise<AssetTransferConfirmation>;
  result?: AssetTransferConfirmation;
};

const copyJson = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const freezeJson = <T>(value: T): T => {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freezeJson);
    Object.freeze(value);
  }
  return value;
};
const snapshot = (input: PreparedTransferDraft): PreparedTransferDraft => ({
  context: freezeJson(copyJson(input.context)),
  transfer: freezeJson(copyJson(input.transfer)),
  quote: freezeJson(copyJson(input.quote)),
  draft: Object.freeze({
    payload: freezeJson(JSON.parse(input.draft.payloadJson)),
    payloadJson: input.draft.payloadJson,
    payloadBytes: Buffer.from(input.draft.payloadBytes),
    payloadHash: Buffer.from(input.draft.payloadHash),
  }),
});

const decimalString = ({ mantissa, scale }: Decimal): string => {
  if (scale === 0) return mantissa.toString();
  const digits = mantissa.toString().padStart(scale + 1, "0");
  return `${digits.slice(0, -scale)}.${digits.slice(-scale)}`.replace(
    /\.?0+$/u,
    "",
  );
};
const addDecimal = (left: Decimal, right: Decimal): Decimal => {
  const scale = Math.max(left.scale, right.scale);
  return {
    mantissa:
      left.mantissa * 10n ** BigInt(scale - left.scale) +
      right.mantissa * 10n ** BigInt(scale - right.scale),
    scale,
  };
};

/** Quote maxima are separate by asset; unlike assets are never added together. */
export const projectTransferFees = (
  transfer: PreparedAssetTransfer["transfer"],
  quote: FeeQuoteResponse,
  decode: AssetTransferReviewDependencies["decodeQuantity"],
) => {
  if (quote.intent.payer !== "authority") {
    throw new Error("This transfer requires an authority-paid fee quote.");
  }
  const feeLines = quote.components.map((component) => ({
    kind: component.kind.kind,
    assetDefinitionId: component.asset_definition_id,
    maximumAmount: component.max_amount,
  }));
  const totals = new Map<string, Decimal>([
    [transfer.assetDefinitionId, decode(transfer.quantity)],
  ]);
  for (const line of feeLines) {
    const fee = decode(line.maximumAmount);
    if (fee.mantissa < 0n)
      throw new Error("Fee quote amount must not be negative.");
    const previous = totals.get(line.assetDefinitionId) ?? {
      mantissa: 0n,
      scale: 0,
    };
    totals.set(line.assetDefinitionId, addDecimal(previous, fee));
  }
  return {
    feeLines,
    maximumDebits: [...totals].map(([assetDefinitionId, amount]) => ({
      assetDefinitionId,
      maximumAmount: amount.mantissa === 0n ? "0" : decimalString(amount),
    })),
  };
};

const contextsMatch = (
  left: AssetTransferContext,
  right: AssetTransferContext,
) =>
  right &&
  Object.keys(right).length === CONTEXT_KEYS.length &&
  CONTEXT_KEYS.every((key) => left[key] === right[key]);

export class AssetTransferReviewBoundary {
  private readonly entries = new Map<string, Entry>();
  private preparation: AbortController | null = null;
  private readonly now: () => number;
  private readonly randomToken: () => string;

  constructor(private readonly dependencies: AssetTransferReviewDependencies) {
    this.now = dependencies.now ?? Date.now;
    this.randomToken =
      dependencies.randomToken ?? (() => randomBytes(32).toString("base64url"));
  }

  async prepare(
    input: PrepareAssetTransferInput,
  ): Promise<PreparedAssetTransfer> {
    this.cancel({});
    this.prune();
    if (this.entries.size >= MAX_RETAINED_TRANSFERS) {
      throw new Error(
        "Check pending transfers before preparing another payment.",
      );
    }
    const controller = new AbortController();
    this.preparation = controller;
    try {
      const prepared = await this.dependencies.prepare(
        copyJson(input),
        controller.signal,
      );
      this.assertCurrent(controller);
      return this.createReview(snapshot(prepared), controller);
    } finally {
      if (this.preparation === controller) this.preparation = null;
    }
  }

  confirm(
    input: ConfirmAssetTransferInput,
  ): Promise<AssetTransferConfirmation> {
    if (
      !input ||
      Object.keys(input).length !== 2 ||
      typeof input.reviewToken !== "string" ||
      !Object.prototype.hasOwnProperty.call(input, "expectedContext")
    ) {
      return Promise.reject(
        new Error("Payment confirmation contains unsupported fields."),
      );
    }
    const entry = this.entries.get(input.reviewToken);
    if (!entry)
      return Promise.reject(
        new Error("Review this payment again before sending."),
      );
    if (!contextsMatch(entry.prepared.context, input.expectedContext)) {
      if (entry.state === "prepared" || entry.state === "confirming")
        this.cancel({ reviewToken: input.reviewToken });
      return Promise.reject(
        new Error("The wallet or network changed. Review this payment again."),
      );
    }
    if (entry.inFlight) return entry.inFlight;
    if (entry.state === "complete" && entry.result)
      return Promise.resolve(copyJson(entry.result));
    if (
      entry.state === "prepared" &&
      this.now() >= entry.review.reviewExpiresAtMs
    ) {
      this.cancel({ reviewToken: input.reviewToken });
      return Promise.reject(
        new Error("Review timed out. Review this payment again."),
      );
    }
    // Set state synchronously before starting asynchronous work: duplicate clicks
    // share this promise and never reach a second signing/submission path.
    if (entry.state === "prepared") entry.state = "confirming";
    const work =
      entry.state === "submitted"
        ? this.checkFinality(entry)
        : this.signAndSubmit(entry);
    entry.inFlight = work.finally(() => {
      entry.inFlight = undefined;
    });
    return entry.inFlight;
  }

  getPending(
    context: AssetTransferContext,
  ): { review: PreparedAssetTransfer; transactionHash: string } | null {
    for (const entry of this.entries.values()) {
      if (
        entry.state === "submitted" &&
        entry.hash &&
        contextsMatch(entry.prepared.context, context)
      ) {
        return { review: copyJson(entry.review), transactionHash: entry.hash };
      }
    }
    return null;
  }

  cancel(input: CancelAssetTransferInput): void {
    if (!input.reviewToken) {
      this.preparation?.abort();
      this.preparation = null;
    }
    for (const [token, entry] of this.entries) {
      if (input.reviewToken && token !== input.reviewToken) continue;
      if (entry.state === "prepared" || entry.state === "confirming") {
        entry.controller.abort();
        this.entries.delete(token);
      }
    }
  }

  private assertCurrent(controller: AbortController) {
    if (controller.signal.aborted)
      throw new Error("Payment review was cancelled.");
  }

  private assertConfirmable(entry: Entry) {
    this.assertCurrent(entry.controller);
    if (this.now() >= entry.review.reviewExpiresAtMs) {
      throw new Error("Review timed out. Review this payment again.");
    }
  }

  private createReview(
    prepared: PreparedTransferDraft,
    controller: AbortController,
  ) {
    const created = prepared.draft.payload.creation_time_ms;
    const ttl = prepared.draft.payload.time_to_live_ms;
    const draftDeadline =
      typeof created === "number" && typeof ttl === "number"
        ? created + ttl
        : Infinity;
    const deadline = Math.min(this.now() + REVIEW_LIFETIME_MS, draftDeadline);
    if (deadline <= this.now())
      throw new Error("Review timed out. Review this payment again.");
    const review: PreparedAssetTransfer = {
      reviewToken: this.randomToken(),
      context: copyJson(prepared.context),
      transfer: copyJson(prepared.transfer),
      ...projectTransferFees(
        prepared.transfer,
        prepared.quote,
        this.dependencies.decodeQuantity,
      ),
      observation: {
        ledgerTimeMs: prepared.quote.observation.ledger_time_ms,
        nextBlockHeight: prepared.quote.observation.next_block_height,
        routeDataspaceId: prepared.quote.observation.route_dataspace_id,
      },
      reviewExpiresAtMs: deadline,
    };
    this.entries.set(review.reviewToken, {
      prepared,
      review: freezeJson(review),
      controller,
      state: "prepared",
    });
    return copyJson(review);
  }

  private async signAndSubmit(
    entry: Entry,
  ): Promise<AssetTransferConfirmation> {
    try {
      this.assertConfirmable(entry);
      await this.dependencies.verifyContext(
        entry.prepared.context,
        entry.controller.signal,
      );
      this.assertConfirmable(entry);
      const quote = await this.dependencies.quote(
        entry.prepared.draft,
        entry.prepared.context,
        entry.controller.signal,
      );
      this.assertConfirmable(entry);
      if (
        JSON.stringify(quote.intent) !==
        JSON.stringify(entry.prepared.quote.intent)
      ) {
        this.entries.delete(entry.review.reviewToken);
        return {
          kind: "review_changed",
          review: this.createReview(
            snapshot({ ...entry.prepared, quote }),
            entry.controller,
          ),
        };
      }
      const signed = await this.dependencies.sign(
        entry.prepared.draft,
        entry.prepared.quote,
        entry.prepared.context,
      );
      this.assertConfirmable(entry);
      entry.hash = signed.hash;
      entry.state = "submitted";
      try {
        await this.dependencies.submit(
          signed.signedTransaction,
          entry.prepared.context,
        );
      } catch {
        // A transport failure does not prove that Torii rejected the request.
        // The hash is retained; subsequent confirmations only read finality.
        return { kind: "pending", transactionHash: signed.hash };
      }
      return await this.checkFinality(entry);
    } catch (error) {
      if (entry.state !== "submitted") {
        entry.controller.abort();
        this.entries.delete(entry.review.reviewToken);
      }
      throw error;
    }
  }

  private async checkFinality(
    entry: Entry,
  ): Promise<AssetTransferConfirmation> {
    const hash = entry.hash!;
    try {
      const result = await this.dependencies.waitForFinality(
        hash,
        entry.prepared.context,
      );
      if (
        result.hash !== hash ||
        result.finality.status !== "finalized" ||
        result.finality.transactionHash !== hash
      ) {
        throw new Error(
          "Finality evidence does not match the submitted payment.",
        );
      }
      entry.result = { kind: "finalized", result };
      entry.state = "complete";
      return copyJson(entry.result);
    } catch (error) {
      if (error instanceof AssetTransferRejectedError) {
        entry.result = {
          kind: "rejected",
          transactionHash: hash,
          message: error.message,
        };
        entry.state = "complete";
        return copyJson(entry.result);
      }
      return { kind: "pending", transactionHash: hash };
    }
  }

  private prune() {
    for (const [token, entry] of this.entries) {
      if (entry.state === "complete") this.entries.delete(token);
    }
  }
}
