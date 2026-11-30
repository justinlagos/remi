import { expect, test } from "@playwright/test";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// The auth screens (/login, /register) are built on another branch. Tests check the links
// point there but never follow them.

const PAGES = [
  { path: "/", h1: "Send money abroad and see the numbers first." },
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

  await expect(quote.getByRole("link", { name: "Sign up to send money" })).toHaveAttribute("href", "/register");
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

test("mobile menu opens and closes with the keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = page.getByRole("button", { name: "Menu" });
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(nav).toBeHidden();

  // Focus order: skip link, wordmark, then the menu button.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(nav.getByRole("link", { name: "Send money" })).toBeFocused();
  await expectNoA11yViolations(page);

  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();

  await page.keyboard.press("Space");
  await expect(nav).toBeVisible();
  await page.keyboard.press("Space");
  await expect(nav).toBeHidden();

  // Following a link from the menu closes it on the next page.
  await page.keyboard.press("Enter");
  await nav.getByRole("link", { name: "Pricing" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pricing");
  await expect(nav).toBeHidden();
  await expect(button).toHaveAttribute("aria-expanded", "false");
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
