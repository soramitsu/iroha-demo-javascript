import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const preloadSource = readFileSync(
  resolve(process.cwd(), "electron/preload.ts"),
  "utf8",
);

const sourceBetween = (start: string, end: string): string => {
  const startIndex = preloadSource.indexOf(start);
  const endIndex = preloadSource.indexOf(end, startIndex + start.length);
  expect(startIndex).toBeGreaterThanOrEqual(0);
  expect(endIndex).toBeGreaterThan(startIndex);
  return preloadSource.slice(startIndex, endIndex);
};

describe("subscription preload boundary", () => {
  it("decodes exact raw current list and detail responses", () => {
    const reads = sourceBetween(
      "const listSubscriptionPlansFromTorii",
      "const SUBSCRIPTION_PLAN_LOOKUP_PAGE_SIZE",
    );

    expect(reads).toContain('count_mode: "exact"');
    expect(reads).toContain("decodeSubscriptionPlanListResponse(");
    expect(reads).toContain("decodeSubscriptionListResponse(");
    expect(reads).toContain("decodeSubscriptionListItemResponse(");
    expect(reads).not.toContain(".listSubscriptionPlans(");
    expect(reads).not.toContain(".listSubscriptions(");
    expect(reads).not.toContain(".getSubscription(");
  });

  it("validates exact authenticated drafts before fee quoting and signing", () => {
    const create = sourceBetween(
      "const createSubscriptionOnTorii",
      "const postSubscriptionActionToTorii",
    );
    const action = sourceBetween(
      "const postSubscriptionActionToTorii",
      "const reconcileSubscriptionMutationOnTorii",
    );

    expect(create).toContain("postExactSubscriptionDraft({");
    expect(action).toContain("postExactSubscriptionDraft({");
    expect(create).not.toContain(".createSubscription(");
    expect(action).not.toMatch(
      /\.(?:pauseSubscription|resumeSubscription|cancelSubscription|keepSubscription|chargeSubscriptionNow)\(/u,
    );
    expect(
      create.indexOf("decodeSubscriptionCreateMutationDraft("),
    ).toBeLessThan(create.indexOf("quoteAndSignInstructionTransaction({"));
    expect(
      action.indexOf("decodeSubscriptionActionMutationDraft("),
    ).toBeLessThan(action.indexOf("quoteAndSignInstructionTransaction({"));
    expect(preloadSource).toContain("inspectSubscriptionTriggerAction(");
    expect(preloadSource).not.toContain("/v1/pipeline/preflight");
  });

  it("decodes draft account identities with the verified network prefix", () => {
    for (const [start, end] of [
      [
        "const createSubscriptionOnTorii",
        "const postSubscriptionActionToTorii",
      ],
      [
        "const postSubscriptionActionToTorii",
        "const reconcileSubscriptionMutationOnTorii",
      ],
    ]) {
      const mutation = sourceBetween(start, end);
      expect(mutation).toMatch(
        /decodeSubscriptionDraftInstruction\(\s*payloadHex,\s*writeConnection\.networkPrefix,?\s*\)/u,
      );
      expect(mutation).toMatch(
        /inspectSubscriptionDraftTriggerAction\(\s*encodedAction,\s*writeConnection\.networkPrefix,?\s*\)/u,
      );
    }
  });
});
