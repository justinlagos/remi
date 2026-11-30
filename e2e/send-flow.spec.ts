import type { Page } from "@playwright/test";
import { MOCK_QUOTE_TTL_KEY } from "../src/lib/api/mock";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, trackErrors } from "./helpers";

/** One label and value line on the Amount, Review or Done step, found by its exact label. */
const row = (page: Page, label: string) => page.locator(".row").filter({ has: page.getByText(label, { exact: true }) });

test("send flow: recipient, amount, review, submitted, then cancel", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/send");

  await expect(page.getByRole("heading", { name: "Who are you sending to?" })).toBeFocused();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: /Ada Example/ }).click();

  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  const next = page.getByRole("button", { name: "Continue" });
  await expect(next).toBeDisabled();
  await page.getByLabel("You send", { exact: true }).fill("100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
  // Every charge, the rate and the arrival estimate are on screen before continuing.
  await expect(row(page, "Variable fee")).toContainText("0.45 GBP");
  await expect(row(page, "Fixed fee")).toContainText("0.30 GBP");
  await expect(row(page, "Total fees")).toContainText("0.75 GBP");
  await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");
  await expect(row(page, "Estimated arrival")).toContainText("Within 1 working day");
  await expectNoA11yViolations(page);

  // Editing the target side recalculates the source side.
  await page.getByLabel("Ada Example gets", { exact: true }).fill("200000");
  await expect(page.getByLabel("You send", { exact: true })).toHaveValue("100.75");
  await page.getByLabel("You send", { exact: true }).fill("100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");

  await page.getByLabel("Reference (optional)").fill("Test ref");
  await next.click();

  await expect(page.getByRole("heading", { name: "Review transfer" })).toBeFocused();
  await expect(page.getByText("Ada Example gets")).toBeVisible();
  await expect(page.getByText("198,500.00 NGN")).toBeVisible();
  await expect(row(page, "Recipient")).toContainText("Ada Example");
  await expect(row(page, "Recipient")).toContainText("Sample Bank ending 4821");
  await expect(row(page, "You send")).toContainText("100.00 GBP");
  await expect(row(page, "Variable fee")).toContainText("0.45 GBP");
  await expect(row(page, "Fixed fee")).toContainText("0.30 GBP");
  await expect(row(page, "Total fees")).toContainText("0.75 GBP");
  await expect(row(page, "Total to pay")).toContainText("100.00 GBP");
  await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");
  await expect(row(page, "Rate")).toContainText(/Quote held until \d\d:\d\d/);
  await expect(row(page, "Estimated delivery")).toContainText("Within 1 working day");
  await expect(row(page, "Reference")).toContainText("Test ref");
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Confirm transfer" }).click();

  await expect(page.getByRole("heading", { name: "Transfer submitted" })).toBeFocused();
  await expect(page.getByText("We will update you when your transfer is complete.")).toBeVisible();
  await expect(row(page, "Status")).toContainText("Waiting for you to pay");
  await expect(row(page, "You send")).toContainText("100.00 GBP");
  await expect(row(page, "Ada Example gets")).toContainText("198,500.00 NGN");
  await expect(row(page, "Reference")).toContainText("Test ref");
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "View activity" }).click();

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
  await page.getByRole("button", { name: "Confirm transfer" }).click();
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
  await expect(page.locator("section", { hasText: "Tasks" }).getByRole("link", { name: "Review" })).toBeVisible();
});

test("back button returns to the previous step and keeps the amount", async ({ page }) => {
  await page.goto("/send?recipient=rcp_1");
  await page.getByLabel("You send", { exact: true }).fill("40");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Review transfer" })).toBeFocused();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  await expect(page.getByLabel("You send", { exact: true })).toHaveValue("40");
});

test("an amount the backend refuses is shown on the amount field", async ({ page }) => {
  await page.goto("/send?recipient=rcp_4");
  const send = page.getByLabel("You send", { exact: true });
  await send.fill("20");
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
  // A refused amount must not leave the previous quote usable.
  await send.fill("0.2");
  await expect(send).toHaveAttribute("aria-invalid", "true");
  await expect(send).toHaveAccessibleDescription("Error: That amount is too small to send.");
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await expectNoA11yViolations(page);
  await send.fill("20");
  await expect(send).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
});

test("an expired quote: the rate has changed, a new quote is shown and must be reviewed again", async ({ page }) => {
  const errors = trackErrors(page);
  // Quotes made while this flag is set expire after one second (see README, mock quotes).
  await page.addInitScript((key) => {
    if (window.sessionStorage.getItem("remi.e2e.ttlSeeded")) return;
    window.sessionStorage.setItem("remi.e2e.ttlSeeded", "1");
    window.sessionStorage.setItem(key, "1000");
  }, MOCK_QUOTE_TTL_KEY);
  await page.goto("/send?recipient=rcp_1&amount=100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Review transfer" })).toBeFocused();
  await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");

  // Let the quote expire, then let new quotes last the normal 30 minutes.
  await page.waitForTimeout(1200);
  await page.evaluate((key) => window.sessionStorage.removeItem(key), MOCK_QUOTE_TTL_KEY);
  await page.getByRole("button", { name: "Confirm transfer" }).click();

  const changed = page.getByTestId("rate-changed");
  await expect(changed).toBeFocused();
  await expect(changed.getByRole("heading", { name: "The rate has changed" })).toBeVisible();
  await expect(changed).toContainText("Your quote expired before you confirmed, so we got a new one.");
  await expect(changed).toContainText("It was 1 GBP = 2,000 NGN. It is now 1 GBP = 1,998 NGN.");
  // Still on Review with the new figures: nothing was submitted.
  await expect(page.getByRole("heading", { name: "Transfer submitted" })).toHaveCount(0);
  await expect(row(page, "Rate")).toContainText("1 GBP = 1,998 NGN");
  await expect(row(page, "You send")).toContainText("100.00 GBP");
  await expect(page.getByText("198,301.50 NGN")).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole("button", { name: "Confirm transfer" }).click();
  await expect(page.getByRole("heading", { name: "Transfer submitted" })).toBeFocused();
  await expect(row(page, "Rate")).toContainText("1 GBP = 1,998 NGN");
  await expect(row(page, "Ada Example gets")).toContainText("198,301.50 NGN");
  expect(errors).toEqual([]);
});

/**
 * Records the transforms Motion writes on each step while it moves, so the direction can be read:
 * a translate with x < 0 and y > 0 starts down and to the left of where the step settles.
 */
async function recordStepMoves(page: Page) {
  await page.evaluate(() => {
    const moves: Array<{ direction: string | null; x: number; y: number }> = [];
    (window as unknown as { stepMoves: typeof moves }).stepMoves = moves;
    new MutationObserver((records) => {
      for (const record of records) {
        const element = record.target as HTMLElement;
        if (!element.classList?.contains("step")) continue;
        const match = /translateX\((-?[\d.]+)px\) translateY\((-?[\d.]+)px\)/.exec(element.style.transform);
        if (match) moves.push({ direction: element.dataset.direction ?? null, x: Number(match[1]), y: Number(match[2]) });
      }
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["style"] });
  });
}
const stepMoves = (page: Page) => page.evaluate(() => (window as unknown as { stepMoves: Array<{ direction: string | null; x: number; y: number }> }).stepMoves);
const clearMoves = (page: Page) => page.evaluate(() => { (window as unknown as { stepMoves: unknown[] }).stepMoves.length = 0; });

test("steps travel along the brand angle, and nothing moves with reduced motion", async ({ page }) => {
  await page.goto("/send?recipient=rcp_1&amount=100");
  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
  await recordStepMoves(page);

  // Forward: the Review step comes in from down-left, up and to the right, at 50 degrees.
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Review transfer" })).toBeFocused();
  await expect.poll(async () => (await stepMoves(page)).some((move) => move.direction === "forward" && move.x < 0 && move.y > 0)).toBe(true);
  const forward = (await stepMoves(page)).find((move) => move.direction === "forward" && move.x < -4 && move.y > 4)!;
  expect((Math.atan2(forward.y, -forward.x) * 180) / Math.PI).toBeCloseTo(50, 0);

  // Back: the Amount step comes in from up-right, the other way along the same line.
  await clearMoves(page);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  await expect.poll(async () => (await stepMoves(page)).some((move) => move.direction === "back" && move.x > 0 && move.y < 0)).toBe(true);
  await expect(page.locator(".step")).toHaveCount(1);
  await expect(page.locator(".step")).toHaveCSS("transform", "none");

  // Reduced motion: no step moves at all, and the success mark is drawn already.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await clearMoves(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Review transfer" })).toBeFocused();
  await page.getByRole("button", { name: "Confirm transfer" }).click();
  await expect(page.getByRole("heading", { name: "Transfer submitted" })).toBeFocused();
  expect(await stepMoves(page)).toEqual([]);
  await expect(page.locator(".step")).toHaveCount(1);
  await expect(page.locator(".success-mark")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".success-mark__check")).toHaveCSS("stroke-dashoffset", "0px");
  await expectNoA11yViolations(page);
});
