import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { flushPromises } from "@vue/test-utils";
import { useThemeStore } from "@/stores/theme";
import { AppearanceReadiness } from "../electron/appearanceReadiness";
import type {
  AppearanceReadyResult,
  AppearanceState,
} from "@/types/appearance";
import type { IrohaBridge } from "@/types/iroha";

describe("native appearance store", () => {
  let listener: (state: AppearanceState) => void;
  const unsubscribe = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      queueMicrotask(() => callback(0));
      return 1;
    });
    localStorage.clear();
    setActivePinia(createPinia());
    window.iroha = {
      getAppearance: vi.fn(async () => ({
        preference: "system",
        effective: "dark",
      })),
      setAppearance: vi.fn(async (preference) => ({
        preference,
        effective: preference === "dark" ? "dark" : "light",
      })),
      appearanceReady: vi.fn(async (state: AppearanceState) => ({
        ready: true,
        state,
      })),
      onAppearanceChanged: vi.fn((callback) => {
        listener = callback;
        return unsubscribe;
      }),
    } as unknown as IrohaBridge;
  });
  afterEach(() => vi.unstubAllGlobals());
  it("hydrates the native system result and follows OS changes", async () => {
    const theme = useThemeStore();
    await theme.hydrate();
    expect(theme.preference).toBe("system");
    expect(theme.current).toBe("dark");
    listener({ preference: "system", effective: "light" });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
    theme.dispose();
    expect(unsubscribe).toHaveBeenCalled();
  });
  it("delegates persistence to native appearance and reports failures without changing the theme", async () => {
    const theme = useThemeStore();
    await theme.hydrate();
    await theme.setTheme("light");
    expect(window.iroha.setAppearance).toHaveBeenCalledWith("light");
    expect(theme.preference).toBe("light");
    expect(localStorage.length).toBe(0);
    vi.mocked(window.iroha.setAppearance).mockRejectedValueOnce(
      new Error("disk failed"),
    );
    await theme.setTheme("dark");
    expect(theme.preference).toBe("light");
    expect(theme.error).toContain("Unable");
  });
  it("does not apply a stale startup result over a newer native change", async () => {
    let resolve!: (state: AppearanceState) => void;
    vi.mocked(window.iroha.getAppearance).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const theme = useThemeStore();
    const hydration = theme.hydrate();
    listener({ preference: "system", effective: "light" });
    resolve({ preference: "system", effective: "dark" });
    await hydration;
    expect(theme.current).toBe("light");
    expect(theme.hydrated).toBe(true);
  });

  it("reveals only after applying and painting the native light appearance", async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    const native: AppearanceState = { preference: "light", effective: "light" };
    document.documentElement.setAttribute("data-theme", "dark");
    document.documentElement.style.colorScheme = "dark";
    const reveal = vi.fn(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
      expect(document.documentElement.style.colorScheme).toBe("light");
    });
    const readiness = new AppearanceReadiness(() => native, reveal);
    vi.mocked(window.iroha.getAppearance).mockResolvedValue(native);
    vi.mocked(window.iroha.appearanceReady).mockImplementation(
      async (applied) => readiness.confirmApplied(applied),
    );

    const theme = useThemeStore();
    const hydration = theme.hydrate();
    await flushPromises();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(reveal).not.toHaveBeenCalled();
    expect(theme.hydrated).toBe(false);
    frames.shift()!(0);
    await flushPromises();
    expect(reveal).not.toHaveBeenCalled();
    frames.shift()!(1);
    await hydration;
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(theme.hydrated).toBe(true);
  });

  it("repaints a native change rejected at the readiness boundary before revealing", async () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    let native: AppearanceState = { preference: "system", effective: "dark" };
    const reveal = vi.fn(() => {
      expect(document.documentElement.dataset.theme).toBe("light");
    });
    const readiness = new AppearanceReadiness(() => native, reveal);
    vi.mocked(window.iroha.appearanceReady).mockImplementation(
      async (applied) => readiness.confirmApplied(applied),
    );
    const theme = useThemeStore();
    const hydration = theme.hydrate();
    await flushPromises();
    // Native changed before its renderer event arrived. The main process still
    // refuses to reveal the old painted frame and returns its current state.
    native = { preference: "system", effective: "light" };
    frames.shift()!(0);
    frames.shift()!(1);
    await flushPromises();
    expect(reveal).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.theme).toBe("light");
    frames.shift()!(2);
    frames.shift()!(3);
    await hydration;
    expect(reveal).toHaveBeenCalledTimes(1);
    expect(window.iroha.appearanceReady).toHaveBeenCalledTimes(2);
  });

  it("keeps a newer OS event when a rejected readiness response arrives late", async () => {
    let resolve!: (value: AppearanceReadyResult) => void;
    vi.mocked(window.iroha.appearanceReady).mockReturnValueOnce(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const theme = useThemeStore();
    const hydration = theme.hydrate();
    await flushPromises();
    listener({ preference: "light", effective: "light" });
    resolve({
      ready: false,
      state: { preference: "system", effective: "dark" },
    });
    await hydration;
    expect(theme.preference).toBe("light");
    expect(theme.current).toBe("light");
    expect(window.iroha.appearanceReady).toHaveBeenLastCalledWith({
      preference: "light",
      effective: "light",
    });
  });
});
