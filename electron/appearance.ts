import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { dirname } from "node:path";
import type {
  AppearancePreference,
  AppearanceState,
} from "../src/types/appearance";

export interface NativeAppearance {
  themeSource: AppearancePreference;
  readonly shouldUseDarkColors: boolean;
  on(event: "updated", listener: () => void): unknown;
  off(event: "updated", listener: () => void): unknown;
}
export const isAppearancePreference = (
  value: unknown,
): value is AppearancePreference =>
  value === "system" || value === "light" || value === "dark";

export class AppearanceController {
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<(state: AppearanceState) => void>();
  private updated = () => {
    for (const listener of this.listeners) listener(this.get());
  };
  constructor(
    private native: NativeAppearance,
    private path: string,
  ) {
    native.on("updated", this.updated);
  }
  async hydrate() {
    let preference: AppearancePreference = "system";
    try {
      const value = JSON.parse(await readFile(this.path, "utf8"));
      if (
        value?.schema === "iroha-wallet-appearance/v1" &&
        Object.keys(value).length === 2 &&
        isAppearancePreference(value.preference)
      ) {
        preference = value.preference;
      }
    } catch {
      /* Missing or invalid preferences use the system appearance. */
    }
    this.native.themeSource = preference;
    return this.get();
  }
  get(): AppearanceState {
    return {
      preference: this.native.themeSource,
      effective: this.native.shouldUseDarkColors ? "dark" : "light",
    };
  }
  set(preference: unknown): Promise<AppearanceState> {
    if (!isAppearancePreference(preference))
      return Promise.reject(new Error("Invalid appearance preference."));
    const operation = this.queue
      .catch(() => undefined)
      .then(async () => {
        await mkdir(dirname(this.path), { recursive: true });
        await writeFile(
          `${this.path}.tmp`,
          JSON.stringify({ schema: "iroha-wallet-appearance/v1", preference }),
          { mode: 0o600 },
        );
        await rename(`${this.path}.tmp`, this.path);
        this.native.themeSource = preference;
        this.updated();
        return this.get();
      });
    this.queue = operation;
    return operation;
  }
  subscribe(listener: (state: AppearanceState) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  dispose() {
    this.native.off("updated", this.updated);
    this.listeners.clear();
  }
}
