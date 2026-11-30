import type { Page } from "@playwright/test";
import { CHAPTER_IDS } from "../src/components/brand/data";
import { brandEn } from "../src/messages/brand.en";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// The brand standards are public pages; nothing here needs a session.
test.use({ signedIn: false });

/** CSS animations running inside the motion chapter's demos. */
function demoAnimations(page: Page, state: "running" | "any") {
  return page.evaluate((wanted) => document.getAnimations().filter((animation) => {
    const target = (animation.effect as KeyframeEffect | null)?.target;
    return target instanceof Element && target.closest("[data-motion-demo]") !== null && (wanted === "any" || animation.playState === "running");
  }).length, state);
}

test("/brand: every chapter, accessible at 1440 and 390, no sideways scroll, no console errors", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/brand");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(brandEn.status);
  await expect(page).toHaveTitle(`${brandEn.meta.title} | Remi`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\w/);

  const nav = page.getByRole("navigation", { name: brandEn.nav.label });
  for (const [index, id] of CHAPTER_IDS.entries()) {
    const name = `${index + 1} ${brandEn.chapters[id].name}`;
    await expect(page.locator(`section#${id}`).getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    await expect(nav.getByRole("link", { name, exact: true })).toHaveAttribute("href", `#${id}`);
  }

  // The motion demos loop for as long as they run, so a scan at any moment can land mid
  // crossfade and measure a figure at partial opacity (pausing freezes it there too). Scan the
  // demos at rest instead: with reduced motion each shows its still frame, and every element
  // on the page is still checked. The running demos are covered by the motion test below.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => demoAnimations(page, "running")).toBe(0);
  await expectNoA11yViolations(page);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  await page.setViewportSize({ width: 320, height: 700 });
  await expectNoHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test("/brand: the chapter navigation jumps to a chapter and marks it as current", async ({ page }) => {
  await page.goto("/brand");
  const link = page.getByRole("navigation", { name: brandEn.nav.label }).getByRole("link", { name: `7 ${brandEn.chapters.motion.name}`, exact: true });
  await link.click();
  await expect(page).toHaveURL(/#motion$/);
  await expect(page.locator("section#motion h2")).toBeInViewport();
  await expect(link).toHaveAttribute("aria-current", "true");
});

test("/brand: the motion demos run, pause on request and stop under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/brand");
  await expect.poll(() => demoAnimations(page, "running")).toBeGreaterThan(3);
  await expect(page.getByText(brandEn.motion.reducedNote)).toBeHidden();

  const pause = page.getByRole("button", { name: brandEn.nav.pause });
  await expect(pause).toHaveAttribute("aria-pressed", "false");
  await pause.click();
  await expect(pause).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => demoAnimations(page, "running")).toBe(0);
  await pause.click();
  await expect.poll(() => demoAnimations(page, "running")).toBeGreaterThan(3);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => demoAnimations(page, "any")).toBe(0);
  await expect(page.getByText(brandEn.motion.reducedNote)).toBeVisible();
  await page.reload();
  await expect.poll(() => demoAnimations(page, "any")).toBe(0);
});

test("/brand: the PDF and every logo file can be downloaded", async ({ page, request }) => {
  await page.goto("/brand");
  const links = page.locator("#downloads a[download]");
  await expect(links).toHaveCount(brandEn.downloads.files.length + 1);
  for (const href of await links.evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")!))) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
  }
  await expect(page.getByRole("link", { name: brandEn.hero.download })).toHaveAttribute("href", "/brand/Remi-Brand-Standards-v03.pdf");
});

test("/brand/print: noindex, 16:9 slides that do not overflow, contents linked to every chapter", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/brand/print");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(brandEn.status);

  const contents = page.locator(".bs-contents a");
  await expect(contents).toHaveCount(CHAPTER_IDS.length);
  for (const [index, id] of CHAPTER_IDS.entries()) {
    await expect(contents.nth(index)).toHaveAttribute("href", `#${id}`);
    await expect(page.locator(`section.bs-slide#${id}`)).toHaveCount(1);
  }

  const slides = await page.locator(".bs-slide").evaluateAll((nodes) => nodes.map((node) => {
    const box = node.getBoundingClientRect();
    const body = node.querySelector<HTMLElement>(".bs-slide__body");
    return { width: Math.round(box.width), height: Math.round(box.height), overflow: body ? body.scrollHeight - body.clientHeight : 0 };
  }));
  expect(slides.length).toBeGreaterThan(30);
  expect(slides.filter((slide) => slide.width !== 1920 || slide.height !== 1080), "slides that are not 1920 by 1080").toEqual([]);
  const overflowing = slides.flatMap((slide, index) => (slide.overflow > 1 ? [`page ${index + 1}: ${slide.overflow}px`] : []));
  expect(overflowing, "slides whose content overflows").toEqual([]);
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});
