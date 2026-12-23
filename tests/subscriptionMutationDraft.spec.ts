// @vitest-environment node

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { inspectSubscriptionTriggerAction } from "@iroha/iroha-js";
import {
  classifySubscriptionStateConfirmation,
  decodeSubscriptionActionMutationDraft,
  decodeSubscriptionCreateMutationDraft,
  subscriptionPlanSnapshotsMatch,
  subscriptionStateMatchesDraft,
} from "../electron/subscriptionMutationDraft";
import {
  decodeDraftInstruction,
  type DraftInstruction,
} from "../electron/draftInstruction";
import { installGlobalIrohaJsNativeBinding } from "../electron/irohaJsNativeDir";
import drafts from "./fixtures/torii-drafts/drafts.json";

const NETWORK_PREFIX = 369;
const SUBSCRIPTION_ID = drafts.create.subscription_id;
const PLAN_ID = drafts.create.plan_id;
const CHARGE_ASSET_ID = "6TEAJqbb8oEPmLncoNiMRbLEK6tw";
const SUBSCRIBER_ID = drafts.create.authority;
const PROVIDER_ID = drafts.create.resulting_subscription.provider;
const BILLING_TRIGGER_ID = drafts.create.billing_trigger_id;
const CHARGE_AT_MS = 1_800_000_000_000;
const ACTION_CHARGE_AT_MS = CHARGE_AT_MS + 1_000;
const PERIOD_MS = 2_592_000_000;

const fixedPlan = () => ({
  provider: PROVIDER_ID,
  billing: {
    cadence: {
      kind: "fixed_period",
      detail: { period_ms: PERIOD_MS },
    },
    bill_for: { period: "next_period", value: null },
    retry_backoff_ms: 86_400_000,
    max_failures: 3,
    grace_ms: 604_800_000,
  },
  pricing: {
    kind: "fixed",
    detail: {
      amount: "120",
      asset_definition: CHARGE_ASSET_ID,
    },
  },
});

const usagePlan = () => ({
  ...fixedPlan(),
  pricing: {
    kind: "usage",
    detail: {
      unit_price: "0.024",
      unit_key: "compute_ms",
      asset_definition: CHARGE_ASSET_ID,
    },
  },
});

const state = (
  status:
    | "active"
    | "paused"
    | "past_due"
    | "canceled"
    | "suspended" = "active",
) => ({
  plan_id: PLAN_ID,
  provider: PROVIDER_ID,
  subscriber: SUBSCRIBER_ID,
  status: { status, value: null },
  current_period_start_ms: CHARGE_AT_MS,
  current_period_end_ms: CHARGE_AT_MS + PERIOD_MS,
  next_charge_ms: CHARGE_AT_MS,
  cancel_at_period_end: false,
  cancel_at_ms: null as number | null,
  failure_count: 0,
  usage_accumulated: {},
  billing_trigger_id: BILLING_TRIGGER_ID,
});

type Json = Record<string, any>;
type Mutation = (decoded: Json) => Json;
type TriggerActionInspector = (action: string) => unknown;

const decodeReal = (instruction: DraftInstruction) =>
  decodeDraftInstruction(instruction, NETWORK_PREFIX);
const inspectReal = (action: string) =>
  inspectSubscriptionTriggerAction(action, NETWORK_PREFIX);

/** Decodes the real bytes, then swaps the instruction at one position. */
const decodeWith = (index: number, mutate: Mutation) => {
  let position = 0;
  return (instruction: DraftInstruction) => {
    const decoded = decodeReal(instruction) as Json;
    return position++ === index ? mutate(decoded) : decoded;
  };
};

const createDraft = (withUsage = false) =>
  structuredClone(withUsage ? drafts.create_usage : drafts.create);

const createExpected = (change: Json = {}) => ({
  authority: SUBSCRIBER_ID,
  subscriptionId: SUBSCRIPTION_ID,
  planId: PLAN_ID,
  plan: fixedPlan(),
  firstChargeMs: CHARGE_AT_MS,
  networkPrefix: NETWORK_PREFIX,
  ...change,
});

const decodeCreate = (
  payload: unknown,
  change: Json = {},
  decode: (instruction: DraftInstruction) => unknown = decodeReal,
  inspect: (action: string) => unknown = inspectReal,
) =>
  decodeSubscriptionCreateMutationDraft(
    payload,
    createExpected(change),
    decode,
    inspect,
  );

const actionCases = {
  pause: { action: "pause" },
  resume: { action: "resume", chargeAtMs: ACTION_CHARGE_AT_MS },
  charge_at: { action: "charge_now", chargeAtMs: ACTION_CHARGE_AT_MS },
  charge_now: {
    action: "charge_now",
    resolvedChargeWindow: {
      requestStartedAtMs: ACTION_CHARGE_AT_MS - 10,
      responseReceivedAtMs: ACTION_CHARGE_AT_MS + 10,
      clockSkewMs: 30_000,
    },
  },
  keep: { action: "keep" },
  cancel_period_end: { action: "cancel", cancelMode: "period_end" },
  cancel_immediate: { action: "cancel", cancelMode: "immediate" },
} as const;
type ActionCase = keyof typeof actionCases;

const decodeAction = (
  name: ActionCase,
  {
    mutate = () => undefined,
    decode = decodeReal,
    inspect = inspectReal,
    expected = {},
  }: {
    mutate?: (response: Json) => void;
    decode?: (instruction: DraftInstruction) => unknown;
    inspect?: (action: string) => unknown;
    expected?: Json;
  } = {},
) => {
  const fixture = structuredClone(drafts[name]) as Json;
  mutate(fixture.response);
  return decodeSubscriptionActionMutationDraft(
    fixture.response,
    {
      authority: SUBSCRIBER_ID,
      subscriptionId: SUBSCRIPTION_ID,
      currentSubscription: fixture.current,
      currentPlan: fixedPlan(),
      networkPrefix: NETWORK_PREFIX,
      ...actionCases[name],
      ...expected,
    },
    decode,
    inspect,
  );
};

// Use the staged addon the built preload loads; source files resolve another.
beforeAll(() => {
  installGlobalIrohaJsNativeBinding(
    pathToFileURL(resolve("dist/preload/preload.cjs")).href,
  );
});

describe("subscription unsigned mutation drafts", () => {
  it("accepts a fully bound fixed-plan creation draft", () => {
    const decoded = decodeCreate(createDraft());
    expect(decoded.action).toBe("create");
    expect(decoded.decoded_instructions).toHaveLength(2);
  });

  it("binds provider, pricing kind, grant, period, and trigger behavior to the live plan", () => {
    expect(() =>
      decodeCreate(createDraft(), {
        plan: { ...fixedPlan(), provider: SUBSCRIBER_ID },
      }),
    ).toThrow("provider");

    const wrongPeriod = createDraft();
    wrongPeriod.resulting_subscription.current_period_end_ms += 1;
    expect(() => decodeCreate(wrongPeriod)).toThrow("current_period_end_ms");

    expect(() => decodeCreate(createDraft(), { plan: usagePlan() })).toThrow(
      "usage_trigger_id presence",
    );
  });

  it("accepts only the exact usage trigger and provider permission required by a usage plan", () => {
    const plan = usagePlan();
    const usage = (
      index = -1,
      mutate: Mutation = (decoded) => decoded,
      inspect: TriggerActionInspector = inspectReal,
    ) =>
      decodeCreate(
        createDraft(true),
        { plan },
        decodeWith(index, mutate),
        inspect,
      );
    expect(usage().decoded_instructions).toHaveLength(4);
    expect(() =>
      usage(3, (decoded) => {
        decoded.Grant.Permission.destination = SUBSCRIBER_ID;
        return decoded;
      }),
    ).toThrow("destination");
    expect(() =>
      usage(3, (decoded) => {
        decoded.Grant.Permission.object.payload.trigger = BILLING_TRIGGER_ID;
        return decoded;
      }),
    ).toThrow("payload.trigger");
    // A usage recorder compiled for another NFT must not pass.
    expect(() =>
      usage(undefined, undefined, (action) => {
        const summary = inspectReal(action) as Json;
        return summary.kind === "usage"
          ? { ...summary, subscription_id: "other$subscriptions.universal" }
          : summary;
      }),
    ).toThrow("trigger action summary");
  });

  it("binds omitted charge times to the request window", () => {
    const window = (requestStartedAtMs: number, clockSkewMs: number) => ({
      firstChargeMs: undefined,
      resolvedChargeWindow: {
        requestStartedAtMs,
        responseReceivedAtMs: requestStartedAtMs + 20,
        clockSkewMs,
      },
    });
    expect(() =>
      decodeCreate(createDraft(), window(CHARGE_AT_MS - 10, 30_000)),
    ).not.toThrow();
    expect(() =>
      decodeCreate(createDraft(), window(CHARGE_AT_MS + 60_000, 1_000)),
    ).toThrow("plan-bound request-time window");
  });

  it("rejects trigger IDs that Torii did not derive from the subscription", () => {
    const renamed = createDraft();
    renamed.billing_trigger_id = "sub_bill_other";
    expect(() => decodeCreate(renamed)).toThrow("billing_trigger_id");
  });

  it("rejects noncanonical, undecodable, reordered, and semantically substituted instructions", () => {
    const uppercase = createDraft();
    uppercase.tx_instructions[0]!.payload_hex =
      uppercase.tx_instructions[0]!.payload_hex.toUpperCase();
    expect(() => decodeCreate(uppercase)).toThrow(
      "lowercase canonical framed hex",
    );

    const relabelled = createDraft();
    relabelled.tx_instructions[0]!.wire_id = "iroha.unregister";
    expect(() => decodeCreate(relabelled)).toThrow("could not be decoded");

    const truncated = createDraft();
    truncated.tx_instructions[1]!.payload_hex =
      truncated.tx_instructions[1]!.payload_hex.slice(0, -2);
    expect(() => decodeCreate(truncated)).toThrow("could not be decoded");

    const reordered = createDraft();
    reordered.tx_instructions.reverse();
    expect(() => decodeCreate(reordered)).toThrow("missing Nft");

    expect(() =>
      decodeCreate(
        createDraft(),
        {},
        decodeWith(0, (decoded) => {
          delete decoded.Register.Nft.content.subscription_live_0;
          return decoded;
        }),
      ),
    ).toThrow("missing subscription_live_0");
    expect(() =>
      decodeCreate(createDraft(), {}, decodeReal, () => ({
        version: 1,
        kind: "usage",
        authority: SUBSCRIBER_ID,
        subscription_id: SUBSCRIPTION_ID,
        trigger_id: BILLING_TRIGGER_ID,
      })),
    ).toThrow("summary");
  });

  it.each(Object.keys(actionCases) as ActionCase[])(
    "accepts the exact %s sequence that Torii returns",
    (name) => {
      const decoded = decodeAction(name);
      expect(decoded.details.resulting_subscription).toEqual(
        drafts[name].response.details.resulting_subscription,
      );
      expect(decoded.decoded_instructions).toHaveLength(
        drafts[name].response.tx_instructions.length,
      );
    },
  );

  it.each(Object.keys(actionCases) as ActionCase[])(
    "rejects a %s draft with a missing, repeated or reordered step",
    (name) => {
      const { length } = drafts[name].response.tx_instructions;
      for (let index = 0; index < length; index += 1) {
        expect(() =>
          decodeAction(name, {
            mutate: ({ tx_instructions }) => tx_instructions.splice(index, 1),
          }),
        ).toThrow("unexpected instruction sequence");
        expect(() =>
          decodeAction(name, {
            mutate: ({ tx_instructions }) =>
              tx_instructions.push(tx_instructions[index]),
          }),
        ).toThrow("unexpected instruction sequence");
        expect(() =>
          decodeAction(name, {
            mutate: ({ tx_instructions }) => {
              const [moved] = tx_instructions.splice(index, 1);
              tx_instructions.splice((index + 1) % length, 0, moved);
            },
          }),
        ).toThrow();
      }
    },
  );

  it.each<[string, ActionCase, number, Mutation]>([
    [
      "a revision of another subscription",
      "pause",
      1,
      () => ({
        RemoveKeyValue: {
          Nft: {
            object: "other$subscriptions.universal",
            key: "subscription_live_7",
          },
        },
      }),
    ],
    [
      "a live revision for resume",
      "resume",
      1,
      () => ({
        RemoveKeyValue: {
          Nft: { object: SUBSCRIPTION_ID, key: "subscription_live_7" },
        },
      }),
    ],
    [
      "a noncanonical revision number",
      "pause",
      1,
      () => ({
        RemoveKeyValue: {
          Nft: { object: SUBSCRIPTION_ID, key: "subscription_live_07" },
        },
      }),
    ],
    [
      "an unrelated metadata key",
      "pause",
      1,
      () => ({
        RemoveKeyValue: {
          Nft: { object: SUBSCRIPTION_ID, key: "subscription" },
        },
      }),
    ],
    [
      "a different trigger invocation",
      "pause",
      2,
      () => ({ ExecuteTrigger: { trigger: "other", args: {} } }),
    ],
    [
      "extra invocation arguments",
      "pause",
      2,
      (decoded) => {
        decoded.ExecuteTrigger.args = { extra: true };
        return decoded;
      },
    ],
    [
      "a skipped revision",
      "pause",
      3,
      () => ({
        SetKeyValue: {
          Nft: {
            object: SUBSCRIPTION_ID,
            key: "subscription_pause_9",
            value: true,
          },
        },
      }),
    ],
    [
      "another subscription's trigger binding",
      "keep",
      4,
      (decoded) => {
        decoded.RemoveKeyValue.Trigger.key = `subscription_binding_${"f".repeat(64)}`;
        return decoded;
      },
    ],
    [
      "an unregistered foreign trigger",
      "pause",
      5,
      () => ({ Unregister: { Trigger: "other" } }),
    ],
  ])("rejects an action draft with %s", (_label, name, index, mutate) => {
    expect(() =>
      decodeAction(name, { decode: decodeWith(index, mutate) }),
    ).toThrow();
  });

  it("requires the guard to write the reviewed state for the reviewed action", () => {
    const guardWith = (change: Json) => (action: string) => {
      const summary = inspectReal(action) as Json;
      return summary.kind === "owner" ? { ...summary, ...change } : summary;
    };
    for (const change of [
      { actions: ["keep"] },
      { paused: true },
      { authority: PROVIDER_ID },
      { trigger_id: "sub_guard_other" },
      { subscription_id: "other$subscriptions.universal" },
      { resulting_subscription: drafts.pause.current },
    ]) {
      expect(() =>
        decodeAction("pause", { inspect: guardWith(change) }),
      ).toThrow("Subscription action draft.tx_instructions[0]");
    }
  });

  it("allows an unscheduled billing trigger only for an immediate charge", () => {
    // The immediate draft runs at PreCommit, so it carries no schedule.
    expect(() =>
      decodeAction("charge_now", {
        expected: {
          chargeAtMs: ACTION_CHARGE_AT_MS,
          resolvedChargeWindow: undefined,
        },
      }),
    ).toThrow("trigger action summary");
    expect(() =>
      decodeAction("charge_at", {
        expected: {
          chargeAtMs: undefined,
          resolvedChargeWindow: actionCases.charge_now.resolvedChargeWindow,
        },
      }),
    ).toThrow("trigger action summary");
  });

  it("requires the tagged cancel mode the user reviewed", () => {
    expect(() =>
      decodeAction("cancel_period_end", {
        mutate: ({ details }) => {
          details.cancel_mode = "period_end";
        },
      }),
    ).toThrow("cancel_mode");
    expect(() =>
      decodeAction("cancel_period_end", {
        expected: { cancelMode: "immediate" },
      }),
    ).toThrow("cancel_mode");
  });

  it("matches only the exact committed resulting state", () => {
    const expected = state();
    expect(subscriptionStateMatchesDraft(expected, expected, 369)).toBe(true);
    expect(
      subscriptionStateMatchesDraft(
        { ...expected, next_charge_ms: expected.next_charge_ms + 1 },
        expected,
        369,
      ),
    ).toBe(false);
  });

  it("accepts an immediate invoice-proven billing successor after the signed transaction commits", () => {
    const expected = state();
    const advanced = {
      ...expected,
      next_charge_ms: CHARGE_AT_MS + PERIOD_MS,
    };
    const invoice = {
      subscription_nft_id: SUBSCRIPTION_ID,
      period_start_ms: CHARGE_AT_MS,
      period_end_ms: CHARGE_AT_MS + PERIOD_MS,
      attempted_at_ms: CHARGE_AT_MS + 1,
      amount: "120",
      asset_definition: CHARGE_ASSET_ID,
      status: { status: "paid", value: null },
      tx_hash: null,
    };
    expect(
      classifySubscriptionStateConfirmation({
        actual: advanced,
        expected,
        plan: fixedPlan(),
        invoice,
        subscriptionId: SUBSCRIPTION_ID,
        networkPrefix: 369,
      }),
    ).toBe("advanced");
    expect(
      classifySubscriptionStateConfirmation({
        actual: advanced,
        expected,
        plan: fixedPlan(),
        invoice: { ...invoice, amount: "121" },
        subscriptionId: SUBSCRIPTION_ID,
        networkPrefix: 369,
      }),
    ).toBeNull();
  });

  it("compares the complete live plan snapshot, not only provider and cadence", () => {
    expect(subscriptionPlanSnapshotsMatch(fixedPlan(), fixedPlan(), 369)).toBe(
      true,
    );
    const changedPrice = fixedPlan();
    changedPrice.pricing.detail.amount = "121";
    expect(subscriptionPlanSnapshotsMatch(fixedPlan(), changedPrice, 369)).toBe(
      false,
    );
    const changedRetry = fixedPlan();
    changedRetry.billing.retry_backoff_ms += 1;
    expect(subscriptionPlanSnapshotsMatch(fixedPlan(), changedRetry, 369)).toBe(
      false,
    );
  });
});
