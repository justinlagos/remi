import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// The auth screens (/login, /register) are built on another branch. Tests check the links
// point there but never follow them.

const PAGES = [
  { path: "/", h1: "Send money abroad. Just ask Remi." },
  { path: "/send-money", h1: "Send money abroad" },
  { path: "/pricing", h1: "Pricing" },
  { path: "/security", h1: "Security" },
  { path: "/about", h1: "About Remi" },
  { path: "/help", h1: "Help" },
  { path: "/legal/terms", h1: "Terms of use" },
  { path: "/legal/privacy", h1: "Privacy notice" },
  { path: "/legal/cookies", h1: "Cookie notice" },
  { path: "/legal/complaints", h1: "Complaints" },
] as const;

for (const { path, h1 } of PAGES) {
  test(`marketing ${path}: one h1, metadata, accessible, no console errors, no sideways scroll`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto(path);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveCount(1);
    await expect(heading).toHaveText(h1);
    await expect(page).toHaveTitle(/ \| Remi$/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\w/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /\| Remi$/);
    // Pages with a calculator: scan once the quote has loaded.
    if (await page.locator(".mkt-quote").count()) await expect(page.locator(".mkt-quote dl")).toBeVisible();
    await expect(page.getByRole("contentinfo").getByText("Regulatory information: to be supplied by [client].")).toBeVisible();
    await expectNoA11yViolations(page);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expectNoHorizontalScroll(page);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });
}

for (const { path, h1 } of PAGES) {
  test(`marketing ${path} with reduced motion: accessible at 1440 and 390, nothing plays by itself`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    if (await page.locator(".mkt-quote").count()) await expect(page.locator(".mkt-quote dl")).toBeVisible();
    await expect(page.locator("#mkt-intro")).not.toHaveAttribute("data-state", /./);
    await expectNoA11yViolations(page);
    const playing = await page.locator("video").evaluateAll((videos) => videos.filter((video) => !(video as HTMLVideoElement).paused).length);
    expect(playing, "videos playing without being asked").toBe(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });
}

test("the landing calculator updates from a typed amount and handles empty and error input", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  // The hero opens on Ask Remi; the calculator is the card's second tab.
  await page.locator(".mkt-try").getByRole("radio", { name: "Calculator" }).click();
  const quote = page.getByRole("region", { name: "Try an example quote" });
  const send = quote.getByLabel("You send", { exact: true });
  const gets = quote.getByLabel("Recipient gets", { exact: true });
  const status = quote.getByRole("status");

  await expect(gets).toHaveValue("198,500.00");
  await expect(quote.getByText("0.75 GBP")).toBeVisible();
  await expect(quote.getByText("1 GBP = 2,000 NGN")).toBeVisible();

  await send.fill("250");
  await expect(gets).toHaveValue("497,140.00");
  await expect(quote.getByText("1.43 GBP")).toBeVisible();

  await send.fill("0.2");
  await expect(status).toHaveText("That amount is too small to send.");
  await expect(gets).toHaveValue("");

  await send.fill("");
  await expect(status).toHaveText("Enter an amount to see a quote.");

  await expect(quote.getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/register");
  expect(errors).toEqual([]);
});

test("pricing shows the quote's fee breakdown and says the figures are examples", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "These are example figures" })).toBeVisible();
  const breakdown = page.getByRole("region", { name: "Try an example quote" }).locator(".mkt-breakdown");
  await expect(breakdown.getByText("Variable fee")).toBeVisible();
  await expect(breakdown.getByText("0.45 GBP")).toBeVisible();
  await expect(breakdown.getByText("0.30 GBP")).toBeVisible();
  await expect(breakdown.getByText("0.75 GBP")).toBeVisible();
  await page.getByLabel("You send", { exact: true }).fill("250");
  await expect(breakdown.getByText("1.13 GBP")).toBeVisible();
  await expect(breakdown.getByText("1.43 GBP")).toBeVisible();
  await expect(breakdown.getByText("497,140.00 NGN")).toBeVisible();
});

test("desktop header shows the navigation inline and marks the current page", async ({ page }) => {
  await page.goto("/pricing");
  const header = page.getByRole("banner");
  await expect(header.getByRole("button", { name: "Menu" })).toBeHidden();
  await expect(header.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
  await expect(header.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  await expect(header.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", "/register");
});

test.describe("mobile menu sheet", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const focusInside = (page: Page) => page.evaluate(() => Boolean(document.activeElement?.closest("[role=dialog]")));

  test("opens from the keyboard into a modal sheet that traps focus, locks the page and closes with Escape", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(sheet).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();

    // Focus order: skip link, wordmark, then the menu button.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(sheet).toBeVisible();
    const nav = sheet.getByRole("navigation", { name: "Main" });
    // The two panels as accordion groups, then the two plain links.
    await expect(nav.getByRole("button")).toHaveCount(2);
    await expect(nav.getByRole("link")).toHaveCount(2);
    // Focus moves into the sheet, onto its close button, and the next stop is the first group.
    await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("button", { name: "Send money" })).toBeFocused();
    // The trap: however far Tab and Shift+Tab go, focus stays in the sheet.
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Tab");
      expect(await focusInside(page), `focus left the sheet after ${step + 1} Tab presses`).toBe(true);
    }
    for (let step = 0; step < 12; step += 1) {
      await page.keyboard.press("Shift+Tab");
      expect(await focusInside(page), `focus left the sheet after ${step + 1} Shift+Tab presses`).toBe(true);
    }
    // The page behind is out of reach: hidden from assistive technology and not scrolled by the wheel.
    expect(await page.locator(".mkt-main").evaluate((main) => Boolean(main.closest('[aria-hidden="true"], [inert]')))).toBe(true);
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
    await page.mouse.move(20, 500);
    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY), "the page scrolled behind the sheet").toBe(0);
    // Sheet fully in and the scrim over the page.
    await expect.poll(() => sheet.evaluate((element) => Math.round(element.getBoundingClientRect().right))).toBe(390);
    await expect(page.locator(".overlay-scrim")).toBeVisible();
    await expectNoA11yViolations(page);

    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(button).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
    expect(errors).toEqual([]);
  });

  test("the close button closes it, and following a link closes it on the next page", async ({ page }) => {
    await page.goto("/");
    const button = page.getByRole("button", { name: "Menu" });
    const sheet = page.getByRole("dialog", { name: "Menu" });

    // The menu fills the screen, so there is no scrim to tap: the close button is at the top.
    await button.click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toHaveCount(0);
    await expect(button).toBeFocused();

    await page.keyboard.press("Space");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("link", { name: "Pricing" }).click();
    await expect(page).toHaveURL(/\/pricing$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pricing");
    await expect(sheet).toHaveCount(0);
    await expect(button).toHaveAttribute("aria-expanded", "false");

    // On the new page the current page is marked in the menu.
    await button.click();
    await expect(sheet.getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
    await expectNoA11yViolations(page);
  });

  test("with reduced motion it opens and closes at once, without sliding", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet).toBeVisible();
    // No slide: the sheet is in place from its first frame.
    expect(await sheet.evaluate((element) => Math.round(element.getBoundingClientRect().right))).toBe(390);
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0, { timeout: 1000 });
  });

  test("closes when the window widens to the desktop layout", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 844 });
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
    await expect(page.getByRole("banner").getByRole("navigation", { name: "Main" })).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  });
});

test("help answers open and close from the keyboard", async ({ page }) => {
  await page.goto("/help");
  const question = page.locator("summary", { hasText: "Can I cancel a transfer?" });
  const answer = page.getByText("You can cancel a transfer from its page in your account");
  await expect(answer).toBeHidden();
  await question.focus();
  await page.keyboard.press("Enter");
  await expect(answer).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(answer).toBeHidden();
});

test("robots.txt keeps the app out of search and sitemap lists the public pages", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /home");
  expect(robots).not.toMatch(/Disallow: \/send-money/);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const { path } of PAGES) expect(sitemap).toContain(`${path === "/" ? "/" : path}</loc>`);
});
