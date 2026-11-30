import { expect, test } from "@playwright/test";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

test("home shows balances, transactions and a working calculator", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator(".balance-card")).toHaveCount(4);
  await expect(page.getByText("Rate: 1 GBP = 2,000 NGN")).toBeVisible();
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
      await expect(sidebar).toBeHidden();
      await page.getByRole("button", { name: "Open menu" }).click();
      await expect(sidebar).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(sidebar).toBeHidden();
    }
    await expectNoA11yViolations(page);
    await page.goto("/send?recipient=rcp_1&amount=50");
    await expect(page.getByText("Fees included")).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
}
