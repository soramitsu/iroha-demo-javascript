import { describe, expect, it } from "vitest";
import { getAccountDisplayLabel, getPublicAccountId } from "@/utils/accountId";

describe("accountId utilities", () => {
  it("returns the one stored canonical accountId unchanged", () => {
    expect(
      getPublicAccountId({
        displayName: "",
        accountId: "testuCanonicalAccountId1234567890",
      }),
    ).toBe("testuCanonicalAccountId1234567890");
  });

  it("prefers a display name for labels", () => {
    expect(
      getAccountDisplayLabel(
        {
          displayName: "Alice",
          accountId: "testuCanonicalAccountId1234567890",
        },
        "fallback",
      ),
    ).toBe("Alice");
  });

  it("falls back from accountId to the supplied label", () => {
    expect(
      getAccountDisplayLabel(
        { displayName: " ", accountId: "testuCanonicalAccountId1234567890" },
        "fallback",
      ),
    ).toBe("testuCanonicalAccountId1234567890");
    expect(getAccountDisplayLabel(null, "fallback")).toBe("fallback");
  });
});
