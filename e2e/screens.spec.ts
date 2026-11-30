import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

test("home shows balances, transactions and a working calculator", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".balance-card")).toHaveCount(4);
  await expect(page.getByText("1 GBP = 2,000 NGN")).toBeVisible();
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test("transactions: paging, search, empty state, status filter", async ({ page }) => {
  await page.goto("/transactions");
  const rows = page.locator("main ul a.list-item");
  await expect(rows).toHaveCount(5);
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(rows).toHaveCount(8);
  await page.getByLabel("Search").fill("ada");
  await expect(rows).toHaveCount(1);
  await page.getByLabel("Search").fill("zzzz");
  await expect(page.getByText("Nothing matches that search.")).toBeVisible();
  await page.getByLabel("Search").fill("");
  await page.getByRole("button", { name: "Cancelled" }).click();
  await expect(rows).toHaveCount(1);
  await expectNoA11yViolations(page);
});

test("balance and recipients screens", async ({ page }) => {
  await page.goto("/balances/bal_gbp");
  await expect(page.getByRole("heading", { name: "1,840.55 GBP" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.goto("/recipients");
  await expect(page.locator("main a.list-item")).toHaveCount(5);
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: /Dana Mock/ }).click();
  await expect(page.getByLabel("Dana Mock gets", { exact: true })).toBeVisible();
});

test("a missing transaction shows an error with retry", async ({ page }) => {
  await page.goto("/transactions/does-not-exist");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Transaction was not found.");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
});

for (const size of [{ width: 1440, height: 900, nav: "sidebar" }, { width: 1024, height: 800, nav: "overlay" }, { width: 768, height: 900, nav: "bottom" }, { width: 390, height: 844, nav: "bottom" }] as const) {
  test(`layout at ${size.width}px uses ${size.nav} navigation`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/home");
    await expect(page.locator(".balance-card")).toHaveCount(4);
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

test("home greets by time of day and shows the total balance with Send money and Add money", async ({ page }) => {
  const errors = trackErrors(page);
  // Fixed clock for the greeting; timers keep running so the mock still answers.
  await page.clock.setFixedTime(new Date("2026-11-30T09:15:00"));
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good morning, Tola");
  const summary = page.getByRole("region", { name: "Total balance" });
  // Added up by the backend (here the mock), not by the frontend.
  await expect(summary.getByText("2,164.35 GBP")).toBeVisible();
  await expect(summary).toContainText("All your balances, shown in GBP. Updated 09:15.");
  await expect(summary.getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/send");
  await expect(page.getByRole("region", { name: "Recent activity" }).locator("a.list-item")).toHaveCount(4);
  await expectNoA11yViolations(page);

  await summary.getByRole("link", { name: "Add money" }).click();
  await expect(page).toHaveURL(/\/balances\/bal_gbp#account-details$/);
  await expect(page.getByRole("heading", { name: "Account details" })).toBeFocused();
  await expect(page.getByText("To add money to your GBP balance, make a bank transfer to these details.")).toBeVisible();
  await expect(page.getByText("Tola Sample")).toBeVisible();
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

test("a processing transfer says it is being processed, with its status as a dot and a label", async ({ page }) => {
  await page.goto("/transactions/act_3");
  await expect(page.getByRole("heading", { name: "Your transfer is being processed." })).toBeVisible();
  const status = page.locator("main .status");
  await expect(status).toHaveText("Processing");
  await expect(status).toHaveAttribute("data-status", "IN_PROGRESS");
  await expectNoA11yViolations(page);
});
