import { expect, test } from "@playwright/test";
import { expectNoA11yViolations, trackErrors } from "./helpers";

test("send flow: recipient, amount, review, pay, then cancel", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/send");

  await expect(page.getByRole("heading", { name: "Who are you sending to?" })).toBeFocused();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: /Ada Example/ }).click();

  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  const next = page.getByRole("button", { name: "Continue" });
  await expect(next).toBeDisabled();
  await page.getByLabel("You send", { exact: true }).fill("100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198500.00");
  await expect(page.getByText("0.75 GBP")).toBeVisible();
  await expectNoA11yViolations(page);

  // Editing the target side recalculates the source side.
  await page.getByLabel("Ada Example gets", { exact: true }).fill("200000");
  await expect(page.getByLabel("You send", { exact: true })).toHaveValue("100.75");
  await page.getByLabel("You send", { exact: true }).fill("100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198500.00");

  await page.getByLabel("Reference (optional)").fill("Test ref");
  await next.click();

  await expect(page.getByRole("heading", { name: "198,500.00 NGN" })).toBeFocused();
  await expect(page.getByText("100.00 GBP")).toBeVisible();
  await expect(page.getByText("Test ref")).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Confirm and continue to payment" }).click();

  await expect(page.getByRole("heading", { name: "Transfer created" })).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "View transfer" }).click();

  await expect(page.getByRole("heading", { name: "Ready to pay?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel transfer" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Cancel this transfer?" })).toBeVisible();
  await expectNoA11yViolations(page);
  await dialog.getByRole("button", { name: "Cancel transfer" }).click();

  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ready to pay?" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("an unpaid transfer shows as a task on home", async ({ page }) => {
  await page.goto("/send?recipient=rcp_2&amount=25");
  await expect(page.getByLabel("Ben Placeholder gets", { exact: true })).toHaveValue("24.59");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm and continue to payment" }).click();
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
  await expect(page.locator("section", { hasText: "Tasks" }).getByRole("link", { name: "Review" })).toBeVisible();
});

test("back button returns to the previous step and keeps the amount", async ({ page }) => {
  await page.goto("/send?recipient=rcp_1");
  await page.getByLabel("You send", { exact: true }).fill("40");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("You pay exactly")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("You send", { exact: true })).toHaveValue("40");
});
