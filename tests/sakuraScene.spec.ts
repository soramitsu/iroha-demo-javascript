import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPinia, setActivePinia } from "pinia";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SakuraScene from "@/components/SakuraScene.vue";
import {
  THEME_SCHEMA,
  THEME_STORAGE_KEY,
  THEME_VERSION,
  useThemeStore,
} from "@/stores/theme";

type MotionListener = (event: MediaQueryListEvent) => void;

const createCanvasContext = () => ({
  save: vi.fn(),
  restore: vi.fn(),
  translate: vi.fn(),
  rotate: vi.fn(),
  scale: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  bezierCurveTo: vi.fn(),
  fill: vi.fn(),
  drawImage: vi.fn(),
  clearRect: vi.fn(),
  setTransform: vi.fn(),
  fillStyle: "",
  imageSmoothingEnabled: false,
});

const setViewport = (width: number, height: number, pixelRatio: number) => {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
  });
  Object.defineProperty(window, "innerHeight", {
    value: height,
    configurable: true,
  });
  Object.defineProperty(window, "devicePixelRatio", {
    value: pixelRatio,
    configurable: true,
  });
};

const installMotionPreference = (initial: boolean) => {
  let matches = initial;
  const listeners = new Set<MotionListener>();
  const query = {
    get matches() {
      return matches;
    },
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addEventListener: vi.fn((type: string, listener: MotionListener) => {
      if (type === "change") listeners.add(listener);
    }),
    removeEventListener: vi.fn((type: string, listener: MotionListener) => {
      if (type === "change") listeners.delete(listener);
    }),
    addListener: vi.fn((listener: MotionListener) => listeners.add(listener)),
    removeListener: vi.fn((listener: MotionListener) =>
      listeners.delete(listener),
    ),
    dispatchEvent: vi.fn(() => true),
  } as unknown as MediaQueryList;

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => query),
  });

  return {
    query,
    set(next: boolean) {
      matches = next;
      const event = {
        matches: next,
        media: query.media,
      } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
  };
};

const sakuraSource = readFileSync(
  resolve(process.cwd(), "src/components/SakuraScene.vue"),
  "utf8",
);

const persistTheme = (theme: "dark" | "light") =>
  localStorage.setItem(
    THEME_STORAGE_KEY,
    JSON.stringify({ schema: THEME_SCHEMA, version: THEME_VERSION, theme }),
  );

const petalTranslations = (context: ReturnType<typeof createCanvasContext>) =>
  context.translate.mock.calls
    .filter((_, index) => index % 2 === 1)
    .map(([x, y]) => [x, y]);

describe("SakuraScene", () => {
  let context: ReturnType<typeof createCanvasContext>;
  let spriteContext: ReturnType<typeof createCanvasContext>;
  let wrappers: VueWrapper[];
  let hidden = false;
  let nextFrameId = 1;
  let frameCallbacks: Map<number, FrameRequestCallback>;
  let requestFrame: ReturnType<typeof vi.spyOn>;
  let cancelFrame: ReturnType<typeof vi.spyOn>;

  const mountScene = () => {
    const wrapper = mount(SakuraScene);
    wrappers.push(wrapper);
    return wrapper;
  };

  const runFrame = (id: number, timestamp: number) => {
    const callback = frameCallbacks.get(id);
    expect(callback, `animation frame ${id} should be scheduled`).toBeTruthy();
    frameCallbacks.delete(id);
    callback?.(timestamp);
  };

  beforeEach(() => {
    setActivePinia(createPinia());
    context = createCanvasContext();
    spriteContext = createCanvasContext();
    wrappers = [];
    hidden = false;
    nextFrameId = 1;
    frameCallbacks = new Map();
    setViewport(400, 300, 2);
    Object.defineProperty(navigator, "hardwareConcurrency", {
      value: 8,
      configurable: true,
    });

    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => hidden,
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      function (this: HTMLCanvasElement) {
        return (this.classList.contains("sakura-layer")
          ? context
          : spriteContext) as unknown as CanvasRenderingContext2D;
      },
    );
    requestFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback: FrameRequestCallback) => {
        const id = nextFrameId;
        nextFrameId += 1;
        frameCallbacks.set(id, callback);
        return id;
      });
    cancelFrame = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation((id: number) => {
        frameCallbacks.delete(id);
      });
  });

  afterEach(() => {
    wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
    localStorage.removeItem(THEME_STORAGE_KEY);
    document.documentElement.style.removeProperty("--iroha-parallax-x");
    document.documentElement.style.removeProperty("--iroha-parallax-y");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses a Retina backing store while remaining decorative", () => {
    installMotionPreference(false);

    const wrapper = mountScene();
    const canvas = wrapper.get("canvas").element as HTMLCanvasElement;

    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(canvas.getAttribute("aria-hidden")).toBe("true");
    expect(canvas.classList.contains("sakura-layer")).toBe(true);
    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
  });

  it("keeps the decorative canvas behind the app and outside hit testing", () => {
    installMotionPreference(false);

    const canvas = mountScene().get("canvas");

    expect(canvas.attributes("aria-hidden")).toBe("true");
    expect(canvas.classes()).toContain("sakura-layer");
    expect(sakuraSource).toMatch(
      /\.sakura-layer\s*{[^}]*position:\s*fixed;[^}]*inset:\s*0;[^}]*pointer-events:\s*none;[^}]*z-index:\s*0;[^}]*}/s,
    );
  });

  it("draws the sakura layer every SORA Nexus app shares, not a copy", () => {
    expect(sakuraSource).toMatch(
      /import\s*\{\s*SakuraField\s*\}\s*from\s*"@iroha\/connect-widget\/sakura"/u,
    );
    // The scene hosts the shared engine; it imports no local petal model.
    expect(
      [...sakuraSource.matchAll(/^import\b[^;]*?from\s*"([^"]+)"/gmu)].map(
        ([, specifier]) => specifier,
      ),
    ).toEqual(["vue", "@iroha/connect-widget/sakura", "@/stores/theme"]);
    expect(sakuraSource).not.toMatch(
      /bezierCurveTo|requestAnimationFrame|drawImage|getContext/u,
    );
  });

  it.each([
    { pixelRatio: 3, expected: 2, label: "caps oversized DPR" },
    { pixelRatio: Number.NaN, expected: 1, label: "defaults a NaN DPR" },
    { pixelRatio: -1, expected: 1, label: "defaults a negative DPR" },
  ])("$label", ({ pixelRatio, expected }) => {
    setViewport(400, 300, pixelRatio);
    installMotionPreference(false);

    const wrapper = mountScene();
    const canvas = wrapper.get("canvas").element as HTMLCanvasElement;

    expect(canvas.width).toBe(400 * expected);
    expect(canvas.height).toBe(300 * expected);
    expect(context.setTransform).toHaveBeenCalledWith(
      expected,
      0,
      0,
      expected,
      0,
      0,
    );
  });

  it("keeps a static sakura composition when reduced motion is requested", () => {
    installMotionPreference(true);

    mountScene();

    expect(requestFrame).not.toHaveBeenCalled();
    expect(context.drawImage).toHaveBeenCalled();
  });

  it("repaints the same static composition when reduced-motion colors change", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.25);
    persistTheme("dark");
    installMotionPreference(true);
    mountScene();
    const originalComposition = petalTranslations(context).slice(-18);

    context.translate.mockClear();
    useThemeStore().setTheme("light");
    await nextTick();

    expect(requestFrame).not.toHaveBeenCalled();
    expect(petalTranslations(context)).toEqual(originalComposition);
    expect(spriteContext.fillStyle).toBe("rgba(247, 166, 198, 0.92)");
  });

  it.each([
    ["dark", "rgba(252, 181, 212, 0.9)"],
    ["light", "rgba(247, 166, 198, 0.92)"],
  ] as const)("preserves the %s-theme sakura color", (theme, color) => {
    persistTheme(theme);
    installMotionPreference(true);

    mountScene();

    expect(spriteContext.fillStyle).toBe(color);
  });

  it("caches the notched, tapered sakura petal path once", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    installMotionPreference(true);

    mountScene();

    expect(spriteContext.moveTo).toHaveBeenCalledTimes(1);
    expect(spriteContext.bezierCurveTo).toHaveBeenCalledTimes(6);
    expect(context.moveTo).not.toHaveBeenCalled();
    const roundedMove = spriteContext.moveTo.mock.calls[0].map((value) =>
      Number(value.toFixed(4)),
    );
    const roundedCurves = spriteContext.bezierCurveTo.mock.calls
      .slice(0, 6)
      .map((curve) => curve.map((value) => Number(value.toFixed(4))));

    expect(roundedMove).toEqual([0, -23.8336]);
    expect(roundedCurves).toEqual([
      [4.8048, -31.9872, 12.2304, -28.8512, 14.8512, -16.9344],
      [19.656, -0.6272, 13.5408, 14.4256, 4.8048, 29.792],
      [1.7472, 34.8096, 0.6552, 37.632, 0, 38.5728],
      [-1.3104, 36.3776, -3.4944, 32.928, -6.552, 28.224],
      [-16.1616, 10.6624, -20.748, -1.8816, -14.4144, -18.1888],
      [-12.2304, -28.8512, -4.368, -31.9872, 0, -23.8336],
    ]);
  });

  it("uses an offscreen bitmap texture when the browser supports it", () => {
    const bitmap = { close: vi.fn() };
    const offscreenContext = createCanvasContext();
    const transferToImageBitmap = vi.fn(() => bitmap);
    class MockOffscreenCanvas {
      constructor(
        public readonly width: number,
        public readonly height: number,
      ) {}

      getContext() {
        return offscreenContext;
      }

      transferToImageBitmap = transferToImageBitmap;
    }
    vi.stubGlobal("OffscreenCanvas", MockOffscreenCanvas);
    installMotionPreference(true);

    const wrapper = mountScene();
    const canvas = wrapper.get("canvas");

    expect(canvas.attributes("data-renderer")).toBe("offscreen-bitmap");
    expect(transferToImageBitmap).toHaveBeenCalledTimes(1);
    expect(context.drawImage.mock.calls[0]?.[0]).toBe(bitmap);

    wrapper.unmount();
    wrappers = wrappers.filter((candidate) => candidate !== wrapper);
    expect(bitmap.close).toHaveBeenCalledTimes(1);
  });

  it("falls back to a cached canvas when bitmap transfer is blocked", () => {
    class BlockedOffscreenCanvas {
      getContext() {
        return createCanvasContext();
      }

      transferToImageBitmap() {
        throw new Error("bitmap transfer blocked");
      }
    }
    vi.stubGlobal("OffscreenCanvas", BlockedOffscreenCanvas);
    installMotionPreference(true);

    const wrapper = mountScene();

    expect(wrapper.get("canvas").attributes("data-renderer")).toBe(
      "cached-canvas",
    );
    expect(context.drawImage).toHaveBeenCalled();
  });

  it("retains the animation at 30 fps with bounded density on low-power devices", () => {
    Object.defineProperty(navigator, "hardwareConcurrency", {
      value: 2,
      configurable: true,
    });
    setViewport(1440, 1000, 2);
    installMotionPreference(false);
    mountScene();

    runFrame(1, 1);
    expect(context.drawImage).toHaveBeenCalledTimes(36);
    context.drawImage.mockClear();

    runFrame(2, 17);
    expect(context.drawImage).not.toHaveBeenCalled();
    runFrame(3, 35);
    expect(context.drawImage).toHaveBeenCalledTimes(36);
  });

  it("sticks petals to the windward edge and releases them when wind calms", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    installMotionPreference(false);
    mountScene();

    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 0, clientY: 150 }),
    );
    runFrame(2, 1);
    context.translate.mockClear();
    runFrame(1, 1000 / 60);

    expect(context.translate.mock.calls[0]).toEqual([-2, 0]);
    expect(petalTranslations(context).every(([x]) => x === 8)).toBe(true);

    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 200, clientY: 150 }),
    );
    runFrame(4, 20);
    runFrame(3, 2000 / 60);
    context.translate.mockClear();
    runFrame(5, 3000 / 60);

    expect(context.translate.mock.calls[0]).toEqual([0, 0]);
    expect(petalTranslations(context).every(([x]) => x < 8)).toBe(true);
  });

  it("scales petal density and backing dimensions after a viewport resize", () => {
    installMotionPreference(false);
    const wrapper = mountScene();

    context.drawImage.mockClear();
    runFrame(1, 1000 / 60);
    expect(context.drawImage).toHaveBeenCalledTimes(16);

    setViewport(1440, 1000, 2);
    window.dispatchEvent(new Event("resize"));
    context.drawImage.mockClear();
    runFrame(2, 2000 / 60);

    const canvas = wrapper.get("canvas").element as HTMLCanvasElement;
    expect(canvas.width).toBe(2880);
    expect(canvas.height).toBe(2000);
    expect(context.drawImage).toHaveBeenCalledTimes(55);
  });

  it("pauses while hidden and resumes with only one animation frame", () => {
    installMotionPreference(false);
    mountScene();
    expect(requestFrame).toHaveBeenCalledTimes(1);

    hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(cancelFrame).toHaveBeenCalledWith(1);

    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(requestFrame).toHaveBeenCalledTimes(2);
    expect(frameCallbacks.size).toBe(1);
  });

  it("responds to live reduced-motion changes and resets cached parallax", () => {
    const motion = installMotionPreference(false);
    mountScene();
    document.documentElement.style.setProperty("--iroha-parallax-x", "0.42");
    document.documentElement.style.setProperty("--iroha-parallax-y", "-0.31");

    motion.set(true);
    expect(cancelFrame).toHaveBeenCalledWith(1);
    expect(
      document.documentElement.style.getPropertyValue("--iroha-parallax-x"),
    ).toBe("0.000");
    expect(
      document.documentElement.style.getPropertyValue("--iroha-parallax-y"),
    ).toBe("0.000");
    expect(context.drawImage).toHaveBeenCalled();

    motion.set(false);
    motion.set(false);
    expect(requestFrame).toHaveBeenCalledTimes(2);
    expect(frameCallbacks.size).toBe(1);
  });

  it("coalesces pointer input and applies the newest coordinates", () => {
    installMotionPreference(false);
    mountScene();

    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 100, clientY: 50 }),
    );
    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 300, clientY: 150 }),
    );

    expect(requestFrame).toHaveBeenCalledTimes(2);
    runFrame(2, 10);
    expect(
      document.documentElement.style.getPropertyValue("--iroha-parallax-x"),
    ).toBe("0.250");
    expect(
      document.documentElement.style.getPropertyValue("--iroha-parallax-y"),
    ).toBe("0.000");
  });

  it("removes lifecycle listeners and cancels animation and pointer frames", () => {
    const motion = installMotionPreference(false);
    const removeWindowListener = vi.spyOn(window, "removeEventListener");
    const removeDocumentListener = vi.spyOn(document, "removeEventListener");
    const wrapper = mountScene();
    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 100, clientY: 100 }),
    );
    const callsBeforeUnmount = requestFrame.mock.calls.length;

    wrapper.unmount();
    wrappers = wrappers.filter((candidate) => candidate !== wrapper);

    expect(cancelFrame).toHaveBeenCalledWith(1);
    expect(cancelFrame).toHaveBeenCalledWith(2);
    expect(removeWindowListener).toHaveBeenCalledWith(
      "resize",
      expect.any(Function),
    );
    expect(removeWindowListener).toHaveBeenCalledWith(
      "pointermove",
      expect.any(Function),
    );
    expect(removeDocumentListener).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );
    expect(motion.query.removeEventListener).toHaveBeenCalledWith(
      "change",
      expect.any(Function),
    );

    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 200, clientY: 200 }),
    );
    expect(requestFrame).toHaveBeenCalledTimes(callsBeforeUnmount);
  });
});
