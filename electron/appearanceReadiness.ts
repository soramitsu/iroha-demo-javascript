import type {
  AppearanceReadyResult,
  AppearanceState,
} from "../src/types/appearance";

/** A window stays hidden until its painted appearance matches native state. */
export class AppearanceReadiness {
  private revealed = false;

  constructor(
    private readonly readNative: () => AppearanceState,
    private readonly reveal: () => void,
  ) {}

  get ready(): boolean {
    return this.revealed;
  }

  confirmApplied(input: unknown): AppearanceReadyResult {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      throw new Error("Invalid applied appearance.");
    }
    const applied = input as Record<string, unknown>;
    const keys = Object.keys(applied);
    if (
      keys.length !== 2 ||
      !keys.includes("preference") ||
      !keys.includes("effective") ||
      typeof applied.preference !== "string" ||
      typeof applied.effective !== "string" ||
      !["system", "light", "dark"].includes(applied.preference) ||
      !["light", "dark"].includes(applied.effective)
    ) {
      throw new Error("Invalid applied appearance.");
    }
    const state = { ...this.readNative() };
    if (
      applied.preference !== state.preference ||
      applied.effective !== state.effective
    ) {
      return { ready: false, state };
    }
    if (!this.revealed) {
      this.reveal();
      this.revealed = true;
    }
    return { ready: true, state };
  }
}
