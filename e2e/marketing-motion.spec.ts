import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// Motion on the landing page: the intro curtain, the hero video and its control, the example
// quote chips, the pinned product story, and the performance budget for the opening scene.
// See docs/MARKETING-MOTION.md.

const HERO = "Send money abroad and see the numbers first.";
const HERO_PAUSE = "Pause the video of a morning in a kitchen";
const HERO_PLAY = "Play the video of a morning in a kitchen";
const VERANDA_PAUSE = "Pause the video of an afternoon on a veranda";
const VERANDA_PLAY = "Play the video of an afternoon on a veranda";
const STEPS = ["Choose your recipient", "Check the quote", "Review and pay", "Follow the transfer"];
const SCREENS = [
  "Example Remi screen: choosing who to send money to.",
  "Example Remi screen: an amount and its quote, with the fee, the rate and what the recipient gets.",
  "Example Remi screen: the summary to review before confirming.",
  "Example Remi screen: a transfer's own page, showing its status.",
];

const heroVideo = (page: Page) => page.locator(".mkt-hero video");
const isPlaying = (page: Page, selector: string) =>
  page.locator(selector).evaluate((video) => !(video as HTMLVideoElement).paused && (video as HTMLVideoElement).readyState > 2);

test.describe("intro", () => {
  test("plays on the first visit, never blocks the primary action, and does not repeat in the session", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const intro = page.locator("#mkt-intro");
    await expect(intro).toHaveAttribute("data-state", /^(play|skip|done)$/);
    // Straight away, while the curtain may still be up: the click lands on the page.
    await page.getByRole("region", { name: HERO }).getByRole("link", { name: "Sign up" }).click();
    await expect(page).toHaveURL(/\/register$/);

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(HERO);
    await expect(intro).not.toHaveAttribute("data-state", /./);
    expect(errors).toEqual([]);
  });

  test("any key skips it", async ({ page }) => {
    // Time stands still until the test moves it, so the intro cannot finish on its own first.
    await page.clock.install({ time: new Date("2026-11-30T09:00:00Z") });
    await page.clock.pauseAt(new Date("2026-11-30T09:00:00.050Z"));
    await page.goto("/");
    const intro = page.locator("#mkt-intro");
    await expect(intro).toHaveAttribute("data-state", "play");
    await page.keyboard.press("Shift");
    await expect(intro).toHaveAttribute("data-state", "skip");
    await page.clock.runFor(400);
    await expect(intro).toHaveAttribute("data-state", "done");
    await expect(intro).toBeHidden();
  });

  test("runs to the end without input and then gets out of the way", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-11-30T09:00:00Z") });
    await page.clock.pauseAt(new Date("2026-11-30T09:00:00.050Z"));
    await page.goto("/");
    const intro = page.locator("#mkt-intro");
    await expect(intro).toHaveAttribute("data-state", "play");
    await page.clock.runFor(1400);
    await expect(intro).toHaveAttribute("data-state", "done");
    await expect(intro).toBeHidden();
  });

  test("does not run with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(HERO);
    await expect(page.locator("#mkt-intro")).not.toHaveAttribute("data-state", /./);
    await expect(page.locator("#mkt-intro")).toBeHidden();
  });

  test("does not run on other pages", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.locator("#mkt-intro")).not.toHaveAttribute("data-state", /./);
  });
});

test.describe("hero video", () => {
  test("autoplays muted and has a visible pause control that works", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    const pause = page.getByRole("button", { name: HERO_PAUSE });
    await expect(pause).toBeVisible();
    await expect.poll(() => isPlaying(page, ".mkt-hero video")).toBe(true);
    expect(await heroVideo(page).evaluate((video) => (video as HTMLVideoElement).muted && (video as HTMLVideoElement).loop)).toBe(true);

    await pause.click();
    const play = page.getByRole("button", { name: HERO_PLAY });
    await expect(play).toBeVisible();
    await expect(play).toBeFocused();
    expect(await heroVideo(page).evaluate((video) => (video as HTMLVideoElement).paused)).toBe(true);

    // A pause from the person holds after the hero leaves the screen and comes back.
    await page.locator(".mkt-people").scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(play).toBeVisible();
    expect(await heroVideo(page).evaluate((video) => (video as HTMLVideoElement).paused)).toBe(true);

    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: HERO_PAUSE })).toBeVisible();
    await expect.poll(() => isPlaying(page, ".mkt-hero video")).toBe(true);
    expect(errors).toEqual([]);
  });

  test("pauses while off screen and resumes when it comes back", async ({ page }) => {
    await page.goto("/");
    await expect.poll(() => isPlaying(page, ".mkt-hero video")).toBe(true);
    await page.locator(".mkt-safety").scrollIntoViewIfNeeded();
    await expect.poll(() => heroVideo(page).evaluate((video) => (video as HTMLVideoElement).paused)).toBe(true);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect.poll(() => isPlaying(page, ".mkt-hero video")).toBe(true);
  });

  test("with reduced motion nothing autoplays: the poster shows with a play control", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const play = page.getByRole("button", { name: HERO_PLAY });
    await expect(play).toBeVisible();
    await expect(page.locator(".mkt-hero__still")).toBeVisible();
    await page.waitForTimeout(1200);
    expect(await heroVideo(page).evaluate((video) => (video as HTMLVideoElement).paused)).toBe(true);

    await page.locator(".mkt-people").scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: VERANDA_PLAY })).toBeVisible();
    await page.waitForTimeout(600);
    expect(await page.locator(".mkt-people video").evaluate((video) => (video as HTMLVideoElement).paused)).toBe(true);

    // The person can still choose to play it.
    await page.evaluate(() => window.scrollTo(0, 0));
    await play.click();
    await expect(page.getByRole("button", { name: HERO_PAUSE })).toBeVisible();
    await expect.poll(() => isPlaying(page, ".mkt-hero video")).toBe(true);
  });

  test("small screens get the portrait still and no hero video", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(HERO);
    await expect(heroVideo(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: HERO_PAUSE })).toHaveCount(0);
    await expect.poll(() => page.locator(".mkt-hero__still").evaluate((img) => (img as HTMLImageElement).currentSrc)).toContain("hero-kitchen-portrait");
  });

  test("the veranda video in the people section has its own pause control", async ({ page }) => {
    await page.goto("/");
    await page.locator(".mkt-people video").scrollIntoViewIfNeeded();
    await expect.poll(() => isPlaying(page, ".mkt-people video")).toBe(true);
    await page.getByRole("button", { name: VERANDA_PAUSE }).click();
    await expect(page.getByRole("button", { name: VERANDA_PLAY })).toBeVisible();
    expect(await page.locator(".mkt-people video").evaluate((video) => (video as HTMLVideoElement).paused)).toBe(true);
  });
});

test.describe("hero quote chips", () => {
  test("show the example quote from the API: send amount, fee, rate and what the recipient gets", async ({ page }) => {
    await page.goto("/");
    const chips = page.getByRole("region", { name: HERO }).getByRole("group", { name: /^Example quote/ });
    await expect(chips.getByText("Demo data")).toBeVisible();
    for (const [label, value] of [["You send", "100.00 GBP"], ["Fee", "0.75 GBP"], ["Exchange rate", "1 GBP = 2,000 NGN"], ["Recipient gets", "198,500.00 NGN"]]) {
      await expect(chips.getByText(label, { exact: true })).toBeVisible();
      await expect(chips.getByText(value, { exact: true })).toBeVisible();
    }
  });

  test("on a small screen they sit below the actions, two by two, without sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const chips = page.getByRole("group", { name: /^Example quote/ });
    await expect(chips.getByText("198,500.00 NGN", { exact: true })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});

test.describe("product story", () => {
  test("is reachable by keyboard and shows each step's caption and screen", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    const story = page.locator(".mkt-story");
    const links = page.getByRole("navigation", { name: "Steps" }).getByRole("link");
    await expect(links).toHaveCount(STEPS.length);

    // Tab from the hero's last action lands on the first step link.
    await page.getByRole("region", { name: HERO }).getByRole("link", { name: "How fees work" }).focus();
    await page.keyboard.press("Tab");
    for (const [index, title] of STEPS.entries()) {
      if (index > 0) await page.keyboard.press("Tab");
      const link = links.nth(index);
      await expect(link).toBeFocused();
      await expect(link).toHaveAccessibleName(`${index + 1} ${title}`);
      await page.keyboard.press("Enter");
      await expect(story).toHaveAttribute("data-active-step", String(index + 1));
      await expect(page.getByRole("heading", { name: `Step ${index + 1}: ${title}` })).toBeInViewport();
      await expect(link).toHaveAttribute("aria-current", "step");
      await expect(link).toBeFocused();
      // The phone on the stage shows this step's screen: violet plate for the first two, midnight after.
      await expect(story.locator(`.mkt-story__act[data-act=${index < 2 ? "violet" : "midnight"}] [role=img]`)).toHaveAccessibleName(SCREENS[index]!);
    }
    await expect(story).toHaveAttribute("data-plate", "midnight");
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("the phone screens show figures from the example quote and say they are examples", async ({ page }) => {
    await page.goto("/");
    const stage = page.locator(".mkt-story__stage");
    await expect(stage.getByText("Example screens. The names are invented and the figures are an example quote from a test system.")).toBeVisible();
    // Step 2, the amount screen: the amounts, every fee part, the total fee, the rate and the estimate.
    const amount = stage.locator(".mkt-story__act[data-act=violet] .mkt-story__screen").nth(1);
    for (const text of ["100.00", "198,500.00", "Variable fee", "0.45 GBP", "Fixed fee", "0.30 GBP", "0.75 GBP", "1 GBP = 2,000 NGN", "Within 1 working day"]) {
      await expect(amount.getByText(text, { exact: true })).toHaveCount(1);
    }
    // Step 3, the review screen: what the recipient gets and the total to pay.
    const review = stage.locator(".mkt-story__act[data-act=midnight] .mkt-story__screen").nth(0);
    await expect(review.getByText("198,500.00 NGN", { exact: true })).toHaveCount(1);
    await expect(review.getByText("100.00 GBP", { exact: true })).toHaveCount(2);
  });

  test("fits each live screen to its phone's glass", async ({ page }) => {
    await page.goto("/");
    await page.locator("#story-step-1").scrollIntoViewIfNeeded();
    const screen = page.locator(".mkt-story__act[data-act=violet] .mkt-phone__screen");
    await expect(screen).toHaveAttribute("data-ready", "true");
    expect(await screen.evaluate((element) => getComputedStyle(element).transform)).toMatch(/^matrix3d\(/);
  });

  for (const [label, setup] of [
    ["on a small screen", async (page: Page) => page.setViewportSize({ width: 390, height: 844 })],
    ["with reduced motion", async (page: Page) => page.emulateMedia({ reducedMotion: "reduce" })],
  ] as const) {
    test(`is a stacked, unpinned list ${label}, each step with its own phone and caption`, async ({ page }) => {
      await setup(page);
      await page.goto("/");
      await expect(page.locator(".mkt-story__act").first()).toBeHidden();
      for (const [index, title] of STEPS.entries()) {
        const step = page.locator(`#story-step-${index + 1}`);
        await step.scrollIntoViewIfNeeded();
        await expect(step.getByRole("heading", { name: `Step ${index + 1}: ${title}` })).toBeVisible();
        await expect(step.getByRole("img", { name: /^Example Remi screen/ })).toBeVisible();
      }
      expect(await page.locator(".mkt-story__stage").evaluate((element) => getComputedStyle(element).position)).not.toBe("sticky");
      await expectNoHorizontalScroll(page);
    });
  }
});

test.describe("performance", () => {
  for (const { width, height, file } of [{ width: 1440, height: 900, file: "hero-poster.webp" }, { width: 390, height: 844, file: "hero-kitchen-portrait.webp" }]) {
    test(`at ${width}px the hero still is preloaded and the LCP is the hero's own content, nothing shifts, lower media lazy loads`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        const store = window as unknown as { lcp: { url: string; id: string; time: number }[]; cls: number };
        store.lcp = [];
        store.cls = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { url: string; id: string })[]) store.lcp.push({ url: entry.url, id: entry.id, time: entry.startTime });
        }).observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) store.cls += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto("/");
      const preload = page.locator(`link[rel="preload"][as="image"][href="/media/${file}"]`);
      await expect(preload).toHaveCount(1);
      await expect(preload).toHaveAttribute("fetchpriority", "high");
      // Wait for the chips to fill in and the intro to finish: neither may shift the layout.
      await expect(page.getByRole("group", { name: /^Example quote/ }).getByText("198,500.00 NGN", { exact: true })).toBeVisible();
      await page.waitForTimeout(1500);
      const { lcp, cls, still } = await page.evaluate((name) => {
        const store = window as unknown as { lcp: { url: string; id: string; time: number }[]; cls: number };
        const resource = performance.getEntriesByType("resource").find((entry) => entry.name.endsWith(`/media/${name}`)) as PerformanceResourceTiming | undefined;
        return { lcp: store.lcp.at(-1), cls: store.cls, still: resource ? { initiator: resource.initiatorType, end: resource.responseEnd } : null };
      }, file);
      // Chrome leaves an image that fills the whole viewport out of LCP (it treats it as background),
      // so the LCP is the headline painted over the still at the same moment. Either way it must be
      // the hero's own content, early, and never the intro curtain or the video.
      expect(lcp, "largest contentful paint").toBeDefined();
      expect(lcp!.id === "hero-title" || lcp!.url.endsWith(`/media/${file}`), `LCP was ${JSON.stringify(lcp)}`).toBe(true);
      expect(lcp!.time).toBeLessThan(2500);
      expect(still?.initiator, "the still is fetched by its preload").toBe("link");
      expect(cls, "cumulative layout shift").toBeLessThan(0.01);
      const eager = await page.locator(".mkt-people img, .mkt-products img, .mkt-phone__plate").evaluateAll((images) => images.filter((img) => img.getAttribute("loading") !== "lazy").length);
      expect(eager, "below-the-fold images that do not lazy load").toBe(0);
      await expect(page.locator(".mkt-people video")).toHaveAttribute("preload", "metadata");
    });
  }
});
