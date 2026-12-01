import type { APIRequestContext, Page } from "@playwright/test";
import { COLOURS } from "../src/components/brand/data";
import { mockApi } from "../src/lib/api/mock";
import { MOCK_STORE_KEY, resetMockStore } from "../src/lib/api/mock-store";
import type { Kyc } from "../src/lib/api/types";
import { formatMoney } from "../src/lib/format";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll } from "./helpers";

// The app shell (tabs, sidebar, bell, account menu), Profile and its pages, and the installable
// app: the manifest and its icons, the service worker and the offline page.

const PROFILE_PAGES = [
  { path: "/profile", heading: "Profile", ready: "+44 •••• 0123" },
  { path: "/profile/limits", heading: "Limits and verification", ready: "Per transfer" },
  { path: "/profile/payment-methods", heading: "Payment methods", ready: "Visa ending 4242" },
  { path: "/profile/security", heading: "Security", ready: "Transaction PIN" },
  { path: "/profile/preferences", heading: "Preferences", ready: "Email me a receipt for each transfer" },
] as const;

const TABS = ["Remi", "Activity", "Recipients", "Profile"];
const TAB_HREFS = ["/remi", "/transactions", "/recipients", "/profile"];

type StoreUser = { kyc: Record<string, unknown>; pin: string | null; pinLockedUntil: number | null; mfa: Record<string, unknown> };
type Store = { users: StoreUser[]; notifications: { userId: string; createdAt: string; read: boolean }[] };

/**
 * Changes the mock backend's stored state (one JSON blob in sessionStorage, decision 20) and
 * reloads, so a screen can be shown in a state the demo user is not in. `script` is the body of a
 * function of `state` and `now`, run in the page.
 */
async function patchStore(page: Page, script: string) {
  await page.evaluate(({ key, script }) => {
    const state = JSON.parse(window.sessionStorage.getItem(key) ?? "null") as Store | null;
    if (!state) throw new Error("The mock store has not loaded yet.");
    new Function("state", "now", script)(state, Date.now());
    window.sessionStorage.setItem(key, JSON.stringify(state));
  }, { key: MOCK_STORE_KEY, script });
  await page.reload();
}

/** The KYC answer the mock backend gives for a store seeded at `time`, worked out in Node. */
async function kycSeededAt(time: number): Promise<Kyc> {
  const realNow = Date.now;
  Date.now = () => time;
  try {
    resetMockStore();
    return await mockApi.getKyc();
  } finally {
    Date.now = realNow;
  }
}

/**
 * Routes the shell and Profile link to that other areas build (Remi, notifications, onboarding).
 * Next prefetches links in view, so while one of them is not in this build yet its 404 shows in
 * the console. Only those 404s are let through, and only for a route this server really does not
 * have; once every area is merged nothing is let through.
 */
const LINKED_ROUTES = ["/remi", "/notifications", "/onboarding/kyc", "/onboarding/pin", "/onboarding/mfa"];
let notBuilt: Promise<Set<string>> | null = null;
function routesNotBuilt(request: APIRequestContext): Promise<Set<string>> {
  notBuilt ??= Promise.all(LINKED_ROUTES.map(async (path) => ((await request.get(path, { maxRedirects: 0 })).status() === 404 ? path : null)))
    .then((paths) => new Set(paths.filter((path): path is string => path !== null)));
  return notBuilt;
}

/** Console errors and uncaught exceptions for the life of the page, as helpers.ts trackErrors. */
async function trackErrors(page: Page): Promise<string[]> {
  const missing = await routesNotBuilt(page.request);
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const source = message.location().url;
    if (/^Failed to load resource: .*404/.test(message.text()) && source && missing.has(new URL(source).pathname)) return;
    errors.push(`${message.text()} ${source}`);
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}

const row = (page: Page, label: string) => page.locator(".row").filter({ has: page.locator("dt", { hasText: label }) }).locator("dd");

test.describe("shell", () => {
  test("phones get the tab bar with Remi first, and a quiet top bar with only the bell and the account", async ({ page }) => {
    const errors = await trackErrors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile");
    await expect(page.getByRole("main").getByText("Tola Sample")).toBeVisible();
    const tabs = page.locator(".bottom-nav");
    await expect(tabs).toBeVisible();
    await expect(page.locator(".sidebar")).toBeHidden();
    await expect(tabs.getByRole("link")).toHaveText(TABS);
    for (const [index, href] of TAB_HREFS.entries()) await expect(tabs.getByRole("link").nth(index)).toHaveAttribute("href", href);
    await expect(tabs.getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    // Every tab is a full touch target.
    for (const box of await tabs.getByRole("link").evaluateAll((links) => links.map((link) => link.getBoundingClientRect().toJSON() as DOMRect))) {
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    // The screen's own header leads; the bar above it keeps the bell and the account and nothing else.
    // Send money lives on Remi, Activity and Recipients; "Simulated" where simulated money is involved.
    const bar = page.locator(".topbar");
    await expect(bar.getByRole("link", { name: /^Notifications/ })).toHaveAttribute("href", "/notifications");
    await expect(bar.getByRole("button", { name: "Account" })).toBeVisible();
    await expect(bar.getByText("Simulated", { exact: true })).toBeHidden();
    await expect(bar.getByRole("link", { name: "Send money" })).toBeHidden();
    await expect(bar.locator(".topbar__brand")).toBeHidden();
    // Calm type on a phone: 16 px body, 24 px screen title.
    await expect(page.locator("body")).toHaveCSS("font-size", "16px");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-size", "24px");
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    // The tab goes where it says.
    await tabs.getByRole("link", { name: "Activity" }).click();
    await expect(page).toHaveURL(/\/transactions$/);
    await expect(tabs.getByRole("link", { name: "Activity" })).toHaveAttribute("aria-current", "page");
    expect(errors).toEqual([]);
  });

  test("desktop has the same links in the sidebar with Send money, the bell and the account", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile/security");
    await expect(page.getByText("Transaction PIN")).toBeVisible();
    const sidebar = page.locator(".sidebar");
    await expect(sidebar).toBeVisible();
    await expect(page.locator(".bottom-nav")).toBeHidden();
    await expect(page.locator(".topbar")).toBeHidden();
    const nav = sidebar.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link")).toHaveText(TABS);
    await expect(nav.getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    await expect(sidebar.getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/send");
    await expect(sidebar.getByRole("link", { name: /^Notifications/ })).toBeVisible();
    await expect(sidebar.getByText("Simulated", { exact: true })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Remi" }).first()).toHaveAttribute("href", "/remi");
    await expectNoA11yViolations(page);
  });

  test("the account menu offers Profile, Security and Log out", async ({ page }) => {
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Account" }).click();
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitem")).toHaveText(["Profile", "Security", "Log out"]);
    await expectNoA11yViolations(page);
    await menu.getByRole("menuitem", { name: "Security" }).click();
    await expect(page).toHaveURL(/\/profile\/security$/);
    await expect(page.getByRole("heading", { level: 1, name: "Security" })).toBeVisible();
    await page.getByRole("button", { name: "Account" }).click();
    await page.getByRole("menuitem", { name: "Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);
  });

  test("the bell names the unread count, shows it as a badge and opens notifications", async ({ page }) => {
    await page.goto("/profile");
    await expect(page.getByRole("main").getByText("Tola Sample")).toBeVisible();
    // Two unread, whatever the seeded history has left unread.
    await patchStore(page, `
      const mine = state.notifications.filter((item) => item.userId === "usr_1" && Date.parse(item.createdAt) <= now);
      mine.forEach((item) => { item.read = true; });
      mine.slice(0, 2).forEach((item) => { item.read = false; });`);
    const bell = page.locator(".sidebar").getByRole("link", { name: "Notifications, 2 unread" });
    await expect(bell).toBeVisible();
    await expect(bell.locator(".bell__badge")).toHaveText("2");
    await expect(bell).toHaveAttribute("href", "/notifications");
    await expectNoA11yViolations(page);

    await patchStore(page, `state.notifications.forEach((item) => { item.read = true; });`);
    const quiet = page.locator(".sidebar").getByRole("link", { name: "Notifications", exact: true });
    await expect(quiet).toBeVisible();
    await expect(quiet.locator(".bell__badge")).toHaveCount(0);

    // On a phone the bell is in the top bar.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator(".topbar").getByRole("link", { name: "Notifications", exact: true }).click();
    await expect(page).toHaveURL(/\/notifications$/);
  });

  test("/home redirects to /remi on the server, so old links still work", async ({ page }) => {
    const response = await page.request.get("/home", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe("/remi");
    await page.goto("/home");
    await expect(page).toHaveURL(/\/remi$/);
  });
});

test.describe("profile", () => {
  test("shows the name, email, masked phone and country, and every entry", async ({ page }) => {
    const errors = await trackErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Profile");
    const details = page.getByRole("region", { name: "Your details" });
    await expect(details.getByText("Tola Sample")).toBeVisible();
    await expect(details.getByText("sample.user@example.com")).toBeVisible();
    await expect(row(page, "Phone number")).toHaveText("+44 •••• 0123");
    await expect(row(page, "Country")).toHaveText("United Kingdom");
    const entries = [
      ["Limits and verification", "/profile/limits"], ["Payment methods", "/profile/payment-methods"],
      ["Security", "/profile/security"], ["Preferences", "/profile/preferences"],
      ["Notifications", "/notifications"], ["Help", "/help"], ["Contact us", "/help#contact-title"],
    ] as const;
    for (const [name, href] of entries) await expect(page.getByRole("main").getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute("href", href);
    await expectNoA11yViolations(page);
    await page.getByRole("main").getByRole("link", { name: /^Payment methods/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Payment methods");
    await page.getByRole("link", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    expect(errors).toEqual([]);
  });

  test("log out from Profile returns to log in", async ({ page }) => {
    await page.goto("/profile");
    await page.getByRole("main").getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("limits and verification", () => {
  test("shows the tier, status, limits and this month's use exactly as the backend sends them", async ({ page }) => {
    const errors = await trackErrors(page);
    const time = Date.parse("2026-11-20T12:00:00Z");
    const kyc = await kycSeededAt(time);
    await page.clock.setFixedTime(new Date(time));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile/limits");
    const tier = page.getByRole("region", { name: "Standard tier" });
    await expect(tier.locator(".status")).toHaveText("Identity verified");
    await expect(tier.locator(".status")).toHaveAttribute("data-tone", "done");
    await expect(row(page, "Per transfer")).toHaveText(formatMoney(kyc.limits.perTransfer));
    await expect(row(page, "Each month")).toHaveText(formatMoney(kyc.limits.monthly));
    await expect(row(page, "Sent this month")).toHaveText(formatMoney(kyc.usage.thisMonth));
    await expect(row(page, "Left to send this month")).toHaveText(formatMoney(kyc.usage.remainingThisMonth));
    // The seeded history has sent something this month, so the figures are not just the limits.
    expect(kyc.usage.thisMonth.amount).toBeGreaterThan(0);
    // The highest tier has nothing to upgrade to.
    await expect(page.getByText("You are on the highest tier.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Verify your identity" })).toHaveCount(0);
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("a basic tier offers the upgrade with the next tier's limits", async ({ page }) => {
    await page.goto("/profile/limits");
    await expect(row(page, "Per transfer")).toBeVisible();
    await patchStore(page, `Object.assign(state.users[0].kyc, { tier: "BASIC", status: "NOT_STARTED", rejectionReason: null, submittedAt: null, decidesAt: null, outcome: null });`);
    await expect(page.getByRole("region", { name: "Basic tier" }).locator(".status")).toHaveText("Identity check not started");
    await expect(row(page, "Per transfer")).toHaveText("200.00 USD");
    await expect(row(page, "Each month")).toHaveText("1,000.00 USD");
    const next = page.getByRole("region", { name: "Send more with the Standard tier" });
    await expect(next).toContainText("Up to 5,000.00 USD in one transfer and 20,000.00 USD each month.");
    await expect(next.getByRole("link", { name: "Verify your identity" })).toHaveAttribute("href", "/onboarding/kyc?return=/profile/limits");
    await expectNoA11yViolations(page);
  });

  test("a rejected check shows the reason and offers to try again; one in review offers nothing", async ({ page }) => {
    await page.goto("/profile/limits");
    await expect(row(page, "Per transfer")).toBeVisible();
    await patchStore(page, `Object.assign(state.users[0].kyc, { tier: "BASIC", status: "IN_REVIEW", rejectionReason: null, submittedAt: now - 60000, decidesAt: now - 1000, outcome: "REJECT" });`);
    const tier = page.getByRole("region", { name: "Basic tier" });
    await expect(tier.locator(".status")).toHaveText("Identity check not passed");
    await expect(tier.locator(".status")).toHaveAttribute("data-tone", "failed");
    await expect(tier.getByRole("heading", { name: "We could not verify your identity" })).toBeVisible();
    await expect(tier).toContainText("We could not match the photo to your document. Try again with a clear photo of the whole document.");
    await expect(page.getByRole("link", { name: "Try the identity check again" })).toHaveAttribute("href", "/onboarding/kyc?return=/profile/limits");
    await expectNoA11yViolations(page);

    await patchStore(page, `Object.assign(state.users[0].kyc, { tier: "BASIC", status: "IN_REVIEW", rejectionReason: null, submittedAt: now, decidesAt: now + 3600000, outcome: "APPROVE" });`);
    await expect(page.getByRole("heading", { name: "We are checking your documents" })).toBeVisible();
    await expect(page.getByRole("link", { name: /identity/ })).toHaveCount(0);
  });
});

test.describe("payment methods", () => {
  test("adds a demo card through the simulated provider and makes it the default", async ({ page }) => {
    const errors = await trackErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile/payment-methods");
    const list = page.locator(".profile-methods");
    await expect(list.locator(".profile-method")).toHaveCount(2);
    await expect(list.locator(".profile-method").first()).toContainText("Visa ending 4242");
    await expect(list.locator(".profile-method").first()).toContainText("Default");
    await expectNoA11yViolations(page);

    await page.getByRole("button", { name: "Add a card" }).click();
    const dialog = page.getByRole("dialog", { name: "Add a card" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Simulated", { exact: true })).toBeVisible();
    await expect(dialog).toHaveAccessibleDescription("A live card provider's own form takes the place of this one, so card details are never typed into Remi.");
    // No card number field: card details are never typed into the app.
    await expect(dialog.getByRole("textbox")).toHaveCount(0);
    const cards = dialog.getByRole("group", { name: "Demo cards" }).getByRole("radio");
    await expect(cards).toHaveCount(4);
    for (const outcome of ["Payments go through", "Payments are declined", "Payments time out", "Payments are delayed"]) await expect(dialog.getByText(outcome)).toBeVisible();
    // Adding with nothing chosen asks for a choice.
    await dialog.getByRole("button", { name: "Add card" }).click();
    await expect(dialog.getByRole("alert")).toHaveText("Choose a demo card");
    await expectNoA11yViolations(page);
    await dialog.getByRole("radio", { name: /Mastercard ending 0119/ }).check();
    await dialog.getByRole("button", { name: "Add card" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: "Mastercard ending 0119 added" })).toHaveText(/Mastercard ending 0119 added/);
    const added = list.locator(".profile-method").filter({ hasText: "Mastercard ending 0119" });
    await expect(added).toContainText("Expires 12/29");
    await expect(added.getByText("Mastercard ending 0119", { exact: true })).toBeFocused();

    await added.getByRole("button", { name: "Make default: Mastercard ending 0119" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Mastercard ending 0119 is now your default" })).toHaveText(/Mastercard ending 0119 is now your default/);
    await expect(added).toContainText("Default");
    await expect(added.getByRole("button", { name: /^Make default/ })).toHaveCount(0);
    await expect(list.locator(".profile-method").filter({ hasText: "Visa ending 4242" }).getByRole("button", { name: "Make default: Visa ending 4242" })).toBeVisible();
    // The send flow and Remi pick the default first: the backend now says so.
    await page.reload();
    await expect(list.locator(".profile-method").filter({ hasText: "Mastercard ending 0119" })).toContainText("Default");
    expect(errors).toEqual([]);
  });

  test("removes a method after a confirmation, and bank transfer can be added back", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile/payment-methods");
    const list = page.locator(".profile-methods");
    await expect(list.locator(".profile-method")).toHaveCount(2);
    await page.getByRole("button", { name: "Remove Bank transfer" }).click();
    const confirm = page.getByRole("dialog", { name: "Remove Bank transfer?" });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole("button", { name: "Keep it" })).toBeFocused();
    await expectNoA11yViolations(page);
    // Keep it changes nothing.
    await confirm.getByRole("button", { name: "Keep it" }).click();
    await expect(confirm).toBeHidden();
    await expect(list.locator(".profile-method")).toHaveCount(2);

    await page.getByRole("button", { name: "Remove Bank transfer" }).click();
    await confirm.getByRole("button", { name: "Remove", exact: true }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole("status").filter({ hasText: "Bank transfer removed" })).toHaveText(/Bank transfer removed/);
    await expect(list.locator(".profile-method")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Saved methods" })).toBeFocused();

    await page.getByRole("button", { name: "Add bank transfer" }).click();
    await expect(list.locator(".profile-method")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Add bank transfer" })).toHaveCount(0);
  });

  test("on a phone the card provider opens as a bottom sheet", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile/payment-methods");
    await expect(page.locator(".profile-method")).toHaveCount(2);
    await page.getByRole("button", { name: "Add a card" }).click();
    const sheet = page.getByRole("dialog", { name: "Add a card" });
    await expect(sheet).toHaveAttribute("data-side", "bottom");
    await expect(sheet.getByRole("radio")).toHaveCount(4);
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
  });

  test("with no methods saved the list says so", async ({ page }) => {
    await page.goto("/profile/payment-methods");
    await expect(page.locator(".profile-method")).toHaveCount(2);
    await patchStore(page, `state.paymentMethods = state.paymentMethods.filter((method) => method.userId !== "usr_1");`);
    await expect(page.getByText("No payment methods yet")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add bank transfer" })).toBeVisible();
    await expectNoA11yViolations(page);
  });
});

test.describe("security", () => {
  test("shows the PIN, the authenticator with its recovery codes and the step-up threshold", async ({ page }) => {
    const errors = await trackErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/profile/security");
    const pin = page.getByRole("region", { name: "Transaction PIN" });
    await expect(pin.locator(".status")).toHaveText("Set");
    await expect(pin.getByRole("link", { name: "Change PIN" })).toHaveAttribute("href", "/onboarding/pin?return=/profile/security");
    const mfa = page.getByRole("region", { name: "Authenticator app" });
    await expect(mfa.locator(".status")).toHaveText("On");
    await expect(row(page, "Recovery codes left")).toHaveText("8");
    await expect(row(page, "Code needed above")).toHaveText("100.00 USD");
    await expect(mfa.getByRole("link", { name: /Set up/ })).toHaveCount(0);
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("offers to set a PIN and the authenticator when they are not set, and shows a locked PIN", async ({ page }) => {
    await page.goto("/profile/security");
    await expect(row(page, "Code needed above")).toBeVisible();
    await patchStore(page, `Object.assign(state.users[0], { pin: null, mfa: { enabled: false, pendingSecret: null, recoveryCodesRemaining: 0 } });`);
    const pin = page.getByRole("region", { name: "Transaction PIN" });
    await expect(pin.locator(".status")).toHaveText("Not set");
    await expect(pin.getByRole("link", { name: "Set a PIN" })).toHaveAttribute("href", "/onboarding/pin?return=/profile/security");
    const mfa = page.getByRole("region", { name: "Authenticator app" });
    await expect(mfa.locator(".status")).toHaveText("Off");
    await expect(mfa.getByRole("link", { name: "Set up an authenticator app" })).toHaveAttribute("href", "/onboarding/mfa?return=/profile/security");
    await expect(row(page, "Recovery codes left")).toHaveCount(0);
    await expectNoA11yViolations(page);

    await patchStore(page, `Object.assign(state.users[0], { pin: "1234", pinLockedUntil: now + 600000 });`);
    await expect(pin.locator(".status")).toHaveText("Locked");
    await expect(pin).toContainText("Your PIN is locked after too many wrong tries.");
    await expect(pin.getByRole("link")).toHaveCount(0);
  });
});

test("preferences are saved and kept", async ({ page }) => {
  const errors = await trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/profile/preferences");
  const receipts = page.getByLabel("Email me a receipt for each transfer");
  const news = page.getByLabel("Email me news about Remi");
  const notice = page.getByRole("group", { name: "How we tell your recipient about a transfer" });
  await expect(receipts).toBeChecked();
  await expect(news).not.toBeChecked();
  await expect(notice.getByRole("radio", { name: "Text message", exact: true })).toBeChecked();
  await expectNoA11yViolations(page);

  await receipts.uncheck();
  await news.check();
  await notice.getByRole("radio", { name: "Text message and email" }).check();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Preferences saved" })).toHaveText(/Preferences saved/);
  await expect(page.locator(".profile-prefs__saved")).toHaveText("Preferences saved");

  await page.reload();
  await expect(receipts).not.toBeChecked();
  await expect(news).toBeChecked();
  await expect(notice.getByRole("radio", { name: "Text message and email" })).toBeChecked();
  expect(errors).toEqual([]);
});

test.describe("installable app", () => {
  test("the manifest is served and linked, with its icons", async ({ page }) => {
    const response = await page.request.get("/manifest.webmanifest");
    expect(response.ok()).toBe(true);
    const manifest = await response.json() as { name: string; short_name: string; start_url: string; display: string; theme_color: string; background_color: string; icons: { src: string; sizes: string; type: string; purpose: string }[] };
    expect(manifest).toMatchObject({ name: "Remi", short_name: "Remi", start_url: "/remi", display: "standalone" });
    expect(manifest.theme_color).toBe(COLOURS.violet.hex);
    expect(manifest.background_color).toBe(COLOURS.softLilac.hex);
    expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual(["192x192 any", "512x512 any", "192x192 maskable", "512x512 maskable"]);
    for (const icon of manifest.icons) {
      const file = await page.request.get(icon.src);
      expect(file.ok(), icon.src).toBe(true);
      expect(file.headers()["content-type"]).toBe("image/png");
      // A PNG keeps its width and height at bytes 16 to 23.
      const body = await file.body();
      const size = Number(icon.sizes.split("x")[0]);
      expect([body.readUInt32BE(16), body.readUInt32BE(20)], icon.src).toEqual([size, size]);
    }
    await page.goto("/profile");
    await expect(page.locator("link[rel=manifest]")).toHaveAttribute("href", "/manifest.webmanifest");
  });

  test("the service worker registers in the production build and shows the offline page when the network is down", async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/transactions");
    await expect(page.locator("main ul a.list-item")).toHaveCount(5);
    const script = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL ?? "");
    expect(new URL(script).pathname).toBe("/sw.js");
    // The offline page and the assets it needs are cached while the worker installs.
    expect(await page.evaluate(async () => Boolean(await caches.match("/offline")))).toBe(true);

    await context.setOffline(true);
    await page.goto("/recipients");
    await expect(page.getByRole("heading", { level: 1, name: "You are offline" })).toBeVisible();
    await expect(page.getByText("Remi needs an internet connection to show your account and to send money. Check your connection, then try again.")).toBeVisible();
    await expect(page.getByRole("img", { name: "Remi" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);

    await context.setOffline(false);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page).toHaveURL(/\/recipients$/);
    await expect(page.locator("main a.list-item")).toHaveCount(6);
  });

  test("the offline page fits a phone and passes an accessibility scan", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/offline");
    await expect(page.getByRole("heading", { level: 1, name: "You are offline" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
  });
});

for (const width of [320, 390]) {
  test(`profile pages fit at ${width} px with reduced motion`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const { path, heading, ready } of PROFILE_PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByText(ready, { exact: true }).first()).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectNoA11yViolations(page);
    }
  });
}
