import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  AppearanceController,
  type NativeAppearance,
} from "../electron/appearance";
import type { AppearancePreference } from "@/types/appearance";
class NativeTheme implements NativeAppearance {
  themeSource: AppearancePreference = "system";
  systemDark = true;
  listener = () => {};
  get shouldUseDarkColors() {
    return this.themeSource === "system"
      ? this.systemDark
      : this.themeSource === "dark";
  }
  on(_event: "updated", listener: () => void) {
    this.listener = listener;
  }
  off() {
    this.listener = () => {};
  }
}
describe("native appearance persistence", () => {
  it("follows system, pins explicit preferences, and restores before window creation", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wallet-appearance-"));
    try {
      const native = new NativeTheme();
      const path = join(dir, "appearance.json");
      const appearance = new AppearanceController(native, path);
      expect(await appearance.hydrate()).toEqual({
        preference: "system",
        effective: "dark",
      });
      const updates: string[] = [];
      appearance.subscribe((state) => updates.push(state.effective));
      native.systemDark = false;
      native.listener();
      expect(updates).toEqual(["light"]);
      await appearance.set("dark");
      native.listener();
      expect(appearance.get().effective).toBe("dark");
      expect(JSON.parse(await readFile(path, "utf8"))).toEqual({
        schema: "iroha-wallet-appearance/v1",
        preference: "dark",
      });
      const restarted = new AppearanceController(new NativeTheme(), path);
      expect(await restarted.hydrate()).toEqual({
        preference: "dark",
        effective: "dark",
      });
      await expect(appearance.set("automatic")).rejects.toThrow();
      await appearance.set("system");
      expect(appearance.get().effective).toBe("light");
      appearance.dispose();
      restarted.dispose();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
