import { describe, expect, it, vi } from "vitest";
import { AppearanceReadiness } from "../electron/appearanceReadiness";
import type { AppearanceState } from "@/types/appearance";

describe("native appearance readiness", () => {
  it("keeps the window hidden until both native preference and effective appearance match", () => {
    const native: AppearanceState = {
      preference: "system",
      effective: "light",
    };
    const reveal = vi.fn();
    const readiness = new AppearanceReadiness(() => native, reveal);
    expect(readiness.ready).toBe(false);
    expect(reveal).not.toHaveBeenCalled();
    expect(
      readiness.confirmApplied({ preference: "system", effective: "dark" }),
    ).toEqual({ ready: false, state: native });
    expect(
      readiness.confirmApplied({ preference: "light", effective: "light" }),
    ).toEqual({ ready: false, state: native });
    expect(reveal).not.toHaveBeenCalled();
    expect(readiness.confirmApplied(native)).toEqual({
      ready: true,
      state: native,
    });
    expect(readiness.ready).toBe(true);
    readiness.confirmApplied(native);
    expect(reveal).toHaveBeenCalledTimes(1);
  });

  it.each([
    undefined,
    [],
    { preference: "system" },
    { preference: "automatic", effective: "light" },
    { preference: "light", effective: "auto" },
    { preference: "light", effective: "light", extra: true },
    { preference: { toString: (): string => "light" }, effective: "light" },
  ])("rejects invalid acknowledgments without revealing: %j", (applied) => {
    const reveal = vi.fn();
    const readiness = new AppearanceReadiness(
      () => ({ preference: "light", effective: "light" }),
      reveal,
    );
    expect(() => readiness.confirmApplied(applied)).toThrow(
      "Invalid applied appearance.",
    );
    expect(reveal).not.toHaveBeenCalled();
  });
});
