import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/**
 * Waits until the screen has settled: no loading skeletons left and no entrance or step
 * animation running, so a scan or a screenshot sees what the user sees once it stops moving
 * (text halfway through a fade would be measured at the wrong contrast). Infinite animations,
 * such as spinners, are ignored, and so are scroll-driven ones: an animation on a ScrollTimeline
 * or ViewTimeline reports "running" for as long as the page is open, and only moves when the
 * page scrolls. An animation paused before its end (held back until something else finishes) still
 * counts as moving. Gives up after 5 seconds and lets the caller go on.
 */
export async function settleAnimations(page: Page) {
  await page.waitForFunction(() => {
    // ViewTimeline extends ScrollTimeline, so one check covers both. Not in TypeScript's DOM types yet.
    const ScrollTimelineClass = (window as unknown as { ScrollTimeline?: abstract new () => AnimationTimeline }).ScrollTimeline;
    const scrollDriven = (animation: Animation) => ScrollTimelineClass !== undefined && animation.timeline instanceof ScrollTimelineClass;
    // An entrance held back until something else finishes (the landing hero card waits for the intro
    // curtain) is paused before its end: it has not settled either.
    const heldBack = (animation: Animation) => animation.playState === "paused" && (animation.effect?.getComputedTiming().progress ?? 0) < 1;
    return !document.querySelector(".skeleton") && document.getAnimations().every((animation) =>
      scrollDriven(animation) || animation.effect?.getComputedTiming().iterations === Infinity || (animation.playState !== "running" && !heldBack(animation)));
  }, undefined, { timeout: 5000, polling: 50 }).catch(() => undefined);
}

/** Fails the test on any WCAG 2.2 A or AA violation axe can detect. */
export async function expectNoA11yViolations(page: Page) {
  await settleAnimations(page);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const summary = results.violations.map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length}) e.g. ${violation.nodes[0]?.html.slice(0, 120)}`);
  expect(summary, "accessibility violations").toEqual([]);
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow, "page scrolls horizontally").toBe(false);
}

/** Collects console errors and uncaught exceptions for the life of the page. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}
