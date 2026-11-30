import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INTRO_DURATION_MS, INTRO_SKIP_MS, INTRO_STORAGE_KEY, SMOOTH_ATTRIBUTE, introScript, smoothScrollScript } from "./intro-script";
import { pickActiveStep, pickVideoSource, plateForStep, shouldPlay, toggleIntent, type PlaybackInput } from "./motion";

const base: PlaybackInput = { intent: "auto", reducedMotion: false, inView: true, pageVisible: true };

describe("shouldPlay", () => {
  it("autoplays on screen in a visible tab when motion is welcome", () => {
    expect(shouldPlay(base)).toBe(true);
  });

  it("never plays off screen or in a hidden tab, whatever was asked", () => {
    for (const intent of ["auto", "play", "pause"] as const) {
      expect(shouldPlay({ ...base, intent, inView: false })).toBe(false);
      expect(shouldPlay({ ...base, intent, pageVisible: false })).toBe(false);
    }
  });

  it("does not autoplay with reduced motion or save data, but plays when the person asks", () => {
    expect(shouldPlay({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldPlay({ ...base, saveData: true })).toBe(false);
    expect(shouldPlay({ ...base, reducedMotion: true, intent: "play" })).toBe(true);
    expect(shouldPlay({ ...base, saveData: true, intent: "play" })).toBe(true);
  });

  it("keeps a pause from the person, even after the video comes back on screen", () => {
    expect(shouldPlay({ ...base, intent: "pause" })).toBe(false);
  });

  it("toggles to the opposite of the current state", () => {
    expect(toggleIntent(true)).toBe("pause");
    expect(toggleIntent(false)).toBe("play");
  });
});

describe("pickActiveStep", () => {
  it("picks the step with the most of itself in the middle band", () => {
    expect(pickActiveStep(0, new Map([[0, 40], [1, 120]]))).toBe(1);
    expect(pickActiveStep(2, new Map([[1, 10], [2, 4], [3, 90]]))).toBe(3);
  });

  it("keeps the current step on a tie or when nothing overlaps", () => {
    expect(pickActiveStep(1, new Map([[1, 50], [2, 50]]))).toBe(1);
    expect(pickActiveStep(2, new Map())).toBe(2);
    expect(pickActiveStep(2, new Map([[0, 0], [1, 0]]))).toBe(2);
  });

  it("moves backwards as well as forwards", () => {
    expect(pickActiveStep(3, new Map([[2, 200], [3, 12]]))).toBe(2);
  });
});

describe("plateForStep", () => {
  it("shows the violet plate for the first half and midnight for the rest", () => {
    expect([0, 1, 2, 3].map((index) => plateForStep(index, 4))).toEqual(["violet", "violet", "midnight", "midnight"]);
    expect([0, 1, 2].map((index) => plateForStep(index, 3))).toEqual(["violet", "violet", "midnight"]);
  });
});

/** A small stand-in for the browser, enough to run the inline intro script. */
function fakeBrowser({ path = "/", reduced = false, stored = null as string | null, storageThrows = false } = {}) {
  const attributes = new Map<string, string>();
  const listeners = new Map<string, () => void>();
  const store = new Map<string, string>(stored ? [[INTRO_STORAGE_KEY, stored]] : []);
  const element = {
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => { attributes.set(name, value); },
  };
  const window = {
    location: { pathname: path },
    matchMedia: (query: string) => ({ matches: reduced && query.includes("reduce") }),
    sessionStorage: {
      getItem: (key: string) => { if (storageThrows) throw new Error("blocked"); return store.get(key) ?? null; },
      setItem: (key: string, value: string) => { if (storageThrows) throw new Error("blocked"); store.set(key, value); },
    },
    addEventListener: (type: string, handler: () => void) => { listeners.set(type, handler); },
    removeEventListener: (type: string) => { listeners.delete(type); },
    setTimeout: (handler: () => void, ms: number) => setTimeout(handler, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  };
  const document = { getElementById: () => element };
  const run = () => new Function("window", "document", introScript())(window, document);
  return { run, state: () => attributes.get("data-state") ?? null, listeners, store };
}

describe("intro script", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("plays once on the landing page and ends by itself", () => {
    const browser = fakeBrowser();
    browser.run();
    expect(browser.state()).toBe("play");
    expect(browser.store.get(INTRO_STORAGE_KEY)).toBe("1");
    expect([...browser.listeners.keys()].sort()).toEqual(["keydown", "pointerdown", "scroll", "touchstart", "wheel"]);
    vi.advanceTimersByTime(INTRO_DURATION_MS + 100);
    expect(browser.state()).toBe("done");
    expect(browser.listeners.size).toBe(0);
  });

  it("is skipped by the first key, click, touch, wheel or scroll", () => {
    for (const event of ["keydown", "pointerdown", "wheel", "touchstart", "scroll"]) {
      const browser = fakeBrowser();
      browser.run();
      browser.listeners.get(event)!();
      expect(browser.state()).toBe("skip");
      expect(browser.listeners.size).toBe(0);
      vi.advanceTimersByTime(INTRO_SKIP_MS + 10);
      expect(browser.state()).toBe("done");
    }
  });

  it("does not play again in the same session, with reduced motion, off the landing page, or without storage", () => {
    for (const options of [{ stored: "1" }, { reduced: true }, { path: "/pricing" }, { storageThrows: true }]) {
      const browser = fakeBrowser(options);
      browser.run();
      expect(browser.state(), JSON.stringify(options)).toBeNull();
      expect(browser.listeners.size).toBe(0);
    }
  });
});

describe("pickVideoSource", () => {
  const clips = [{ width: 1920, height: 1080 }, { width: 1280, height: 720 }];

  it("takes the 1080p clip for a full-bleed 1440 x 900 hero, which crops to 1600 wide", () => {
    expect(pickVideoSource(clips, { width: 1440, height: 900 }).width).toBe(1920);
  });

  it("takes the 720p clip where it covers the box without visible upscaling", () => {
    expect(pickVideoSource(clips, { width: 1280, height: 720 }).width).toBe(1280);
    expect(pickVideoSource(clips, { width: 800, height: 450 }, 1).width).toBe(1280);
  });

  it("counts pixel density", () => {
    expect(pickVideoSource(clips, { width: 800, height: 450 }, 2).width).toBe(1920);
  });

  it("falls back to the largest clip when none is big enough", () => {
    expect(pickVideoSource(clips, { width: 2560, height: 1440 }).width).toBe(1920);
  });
});

describe("smooth scrolling script", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const fake = (readyState: string) => {
    const attributes = new Map<string, string>();
    const listeners = new Map<string, () => void>();
    const window = { addEventListener: (type: string, handler: () => void) => { listeners.set(type, handler); }, setTimeout: (handler: () => void, ms: number) => setTimeout(handler, ms) };
    const document = { readyState, documentElement: { setAttribute: (name: string, value: string) => { attributes.set(name, value); } } };
    new Function("window", "document", smoothScrollScript())(window, document);
    return { attributes, listeners };
  };

  it("switches smooth scrolling on only after the page has loaded, so a hash in the address lands at once", () => {
    const page = fake("loading");
    vi.runAllTimers();
    expect(page.attributes.has(SMOOTH_ATTRIBUTE)).toBe(false);
    page.listeners.get("load")!();
    vi.runAllTimers();
    expect(page.attributes.has(SMOOTH_ATTRIBUTE)).toBe(true);
  });

  it("switches it on straight away when the page has already loaded", () => {
    const page = fake("complete");
    vi.runAllTimers();
    expect(page.attributes.has(SMOOTH_ATTRIBUTE)).toBe(true);
    expect(page.listeners.size).toBe(0);
  });
});
