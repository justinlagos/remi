import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

const recent = (page: Page) => page.getByRole("region", { name: "Recent activity" }).locator("a.list-item");

test("home greets, offers Send money and shows recent activity, with no balances", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/home$/);
  await expect(recent(page)).toHaveCount(4);
  await expect(page.getByRole("main").getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/send");
  await expect(page.getByText(/balance/i)).toHaveCount(0);
  await expect(page.getByText("Add money")).toHaveCount(0);
  // The badge says the money rails are simulated, as GET /environment does.
  await expect(page.locator(".sidebar").getByText("Simulated", { exact: true })).toBeVisible();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test("transactions: paging, search, empty state, status filter", async ({ page }) => {
  await page.goto("/transactions");
  const rows = page.locator("main ul a.list-item");
  await expect(rows).toHaveCount(5);
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(rows).toHaveCount(10);
  await page.getByLabel("Search").fill("ada");
  await expect(rows).toHaveCount(3);
  await page.getByLabel("Search").fill("zzzz");
  await expect(page.getByText("Nothing matches that search.")).toBeVisible();
  await page.getByLabel("Search").fill("");
  // The status filter is a radio group: one choice, arrow keys between them.
  const filter = page.getByRole("radiogroup", { name: "Status" });
  await expect(filter.getByRole("radio")).toHaveText(["All", "In progress", "Completed", "Refunded", "Needs attention"]);
  await expect(filter.getByRole("radio", { name: "All" })).toHaveAttribute("aria-checked", "true");
  await filter.getByRole("radio", { name: "Refunded" }).click();
  await expect(filter.getByRole("radio", { name: "Refunded" })).toHaveAttribute("aria-checked", "true");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Chidi Sample");
  await page.keyboard.press("ArrowLeft");
  await expect(filter.getByRole("radio", { name: "Completed" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(filter.getByRole("radio", { name: "Completed" })).toHaveAttribute("aria-checked", "true");
  await expect(rows.first()).toContainText("Completed");
  await expectNoA11yViolations(page);
});

test("recipients screen", async ({ page }) => {
  await page.goto("/recipients");
  await expect(page.locator("main a.list-item")).toHaveCount(6);
  await expect(page.locator("main a.list-item").filter({ hasText: "Kofi Demo" })).toContainText("MTN Mobile Money ending 5521 · GHS");
  await expectNoA11yViolations(page);
  // The row opens the recipient; its Send link starts a transfer to them.
  await expect(page.getByRole("link", { name: /^Michael Example/ })).toHaveAttribute("href", "/recipients/rcp_4");
  await page.getByRole("link", { name: "Send money to Michael Example" }).click();
  await expect(page.getByLabel("Michael Example gets", { exact: true })).toBeVisible();
});

test("a missing transaction shows an error with retry", async ({ page }) => {
  await page.goto("/transactions/does-not-exist");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Transfer was not found.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("a transaction shows its status timeline; a refunded one says why and where the money went", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/transactions/trf_1");
  await expect(page.locator(".figure-head .status")).toHaveText("Completed");
  await expect(page.locator(".figure-head .status")).toHaveAttribute("data-tone", "done");
  const timeline = page.getByRole("region", { name: "Transfer status" });
  await expect(timeline.getByRole("listitem")).toHaveText([/^Paid in, done/, /^Converting, done/, /^Settling, done/, /^Paying out, done/, /^Completed, done/]);
  await expect(page.locator(".row").filter({ hasText: "Reference" })).toContainText("School fees");
  await expectNoA11yViolations(page);

  await page.goto("/transactions/trf_3");
  await expect(page.locator(".figure-head .status")).toHaveText("Refunded");
  await expect(timeline.getByRole("heading", { name: "Your transfer was stopped" })).toBeVisible();
  await expect(timeline).toContainText("The recipient's bank could not accept this payment, so we are refunding your payment.");
  await expect(timeline.getByRole("listitem").nth(3)).toHaveText(/^Paying out, did not happen/);
  await expect(timeline).toContainText("80.00 GBP has been refunded to Visa ending 4242.");
  await expectNoA11yViolations(page);
  // The way back has a tooltip, as every icon button does.
  await page.getByRole("link", { name: "Back" }).focus();
  await expect(page.getByRole("tooltip")).toHaveText("Back");
  expect(errors).toEqual([]);
});

for (const size of [{ width: 1440, height: 900, nav: "sidebar" }, { width: 1024, height: 800, nav: "overlay" }, { width: 768, height: 900, nav: "bottom" }, { width: 390, height: 844, nav: "bottom" }] as const) {
  test(`layout at ${size.width}px uses ${size.nav} navigation`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/home");
    await expect(recent(page)).toHaveCount(4);
    await expectNoHorizontalScroll(page);
    const sidebar = page.locator(".sidebar");
    const bottom = page.locator(".bottom-nav");
    if (size.nav === "sidebar") { await expect(sidebar).toBeVisible(); await expect(bottom).toBeHidden(); }
    if (size.nav === "bottom") { await expect(sidebar).toBeHidden(); await expect(bottom).toBeVisible(); }
    if (size.nav === "overlay") {
      // The sidebar gives way to a menu button that opens the navigation as a sheet.
      await expect(sidebar).toBeHidden();
      await expect(bottom).toBeHidden();
      const menu = page.getByRole("button", { name: "Open menu" });
      await menu.click();
      const sheet = page.getByRole("dialog", { name: "Menu" });
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole("link", { name: "Activity" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(menu).toBeFocused();
    }
    await expectNoA11yViolations(page);
    await page.goto("/send?recipient=rcp_1&amount=50");
    await expect(page.getByText("Total fees")).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
}

test("home greets by the first name and the time of day", async ({ page }) => {
  const errors = trackErrors(page);
  // Fixed clock for the greeting; timers keep running so the mock still answers.
  await page.clock.setFixedTime(new Date("2026-11-30T09:15:00"));
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning, Tola");
  await expect(page.getByText("Pay for each transfer as you send it, by card or bank transfer.")).toBeVisible();
  await expect(recent(page)).toHaveCount(4);
  await expect(recent(page).first()).toContainText("Ada Example");
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test("the greeting follows the hour", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-30T19:30:00"));
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good evening, Tola");
  await page.clock.setFixedTime(new Date("2026-11-30T13:00:00"));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good afternoon, Tola");
});

test("empty and error states say what happened and offer the next step", async ({ page }) => {
  await page.goto("/recipients");
  await page.getByLabel("Search").fill("zzzz");
  await expect(page.getByText("No recipients match that search.")).toBeVisible();
  await expect(page.getByText("Check the spelling, or search by first or last name.")).toBeVisible();
  await expectNoA11yViolations(page);
  // Clearing the search brings the list back and leaves focus in the field.
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByLabel("Search")).toHaveValue("");
  await expect(page.getByLabel("Search")).toBeFocused();
  await expect(page.locator("main a.list-item")).toHaveCount(6);

  await page.goto("/transactions");
  await page.getByRole("radio", { name: "In progress" }).click();
  await expect(page.getByText("Nothing matches that search.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filter" }).click();
  await expect(page.getByRole("radio", { name: "All" })).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("main ul a.list-item")).toHaveCount(5);
  await expectNoA11yViolations(page);
});

/** Counts the transforms Motion writes on the activity filter's marker as it slides. */
async function watchMarker(page: Page) {
  await page.evaluate(() => {
    const seen = { moves: 0 };
    (window as unknown as { marker: typeof seen }).marker = seen;
    new MutationObserver((records) => {
      for (const record of records) {
        const element = record.target as HTMLElement;
        if (element.classList?.contains("segmented__indicator") && /translate/.test(element.style.transform)) seen.moves += 1;
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["style"] });
  });
}
const markerMoves = (page: Page) => page.evaluate(() => (window as unknown as { marker: { moves: number } }).marker.moves);

for (const reduced of [false, true]) {
  test(`activity filter marker ${reduced ? "jumps with reduced motion" : "slides to the new choice"}; the list enters once`, async ({ page }) => {
    if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/transactions");
    const rows = page.locator("main ul a.list-item");
    await expect(rows).toHaveCount(5);
    // The first list rises in; a list after a filter change is swapped in without moving.
    await expect(page.locator("main ul.enter")).toHaveCount(1);
    await watchMarker(page);
    await page.getByRole("radio", { name: "Completed" }).click();
    await expect(rows.first()).toContainText("Completed");
    await expect(page.locator("main ul.enter")).toHaveCount(0);
    const marker = page.locator(".segmented__indicator");
    await expect(marker).toHaveCount(1);
    if (reduced) {
      expect(await markerMoves(page)).toBe(0);
      expect(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === "running" && animation.effect?.getComputedTiming().iterations !== Infinity).length)).toBe(0);
    } else {
      await expect.poll(() => markerMoves(page)).toBeGreaterThan(0);
    }
    await expect(marker).toHaveCSS("transform", "none");
    await expectNoA11yViolations(page);
  });
}
