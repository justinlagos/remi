import type { Page } from "@playwright/test";
import { MOCK_INTENT_TTL_KEY } from "../src/lib/api/mock";
import { demo, expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// The confirm sheet: the PIN pad by keyboard and by its keys, each refusal the backend can send,
// the authenticator step, the bottom sheet on a phone, and a quote that runs out while it is open.

const sheet = (page: Page) => page.getByRole("dialog", { name: "Confirm payment" });
const pad = (page: Page) => sheet(page).getByRole("group", { name: "PIN pad" });
const filledDots = (page: Page) => sheet(page).locator(".pin-pad__dot[data-filled]");

/** Opens the confirm sheet for a slip paying Ada `amount` GBP by card. */
async function openSheet(page: Page, amount = 50) {
  await page.goto(`/send?recipient=rcp_1&amount=${amount}`);
  await expect(page.getByLabel("Ada Example gets", { exact: true })).not.toHaveValue("");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
  await page.getByRole("button", { name: "Confirm and pay" }).click();
  await expect(pad(page)).toBeFocused();
}

test("the PIN pad takes the keyboard and its own keys, shows dots and announces the count", async ({ page }) => {
  const errors = trackErrors(page);
  await openSheet(page);
  const live = sheet(page).locator("[aria-live=polite]");
  await page.keyboard.type("12");
  await expect(filledDots(page)).toHaveCount(2);
  await expect(live).toHaveText("2 digits entered");
  await page.keyboard.press("Backspace");
  await expect(live).toHaveText("1 digit entered");
  await sheet(page).getByRole("button", { name: "2", exact: true }).click();
  await sheet(page).getByRole("button", { name: "4", exact: true }).click();
  await sheet(page).getByRole("button", { name: "Delete last digit" }).click();
  await page.keyboard.type("34");
  await expect(filledDots(page)).toHaveCount(4);
  // The digits are never shown, only dots.
  await expect(sheet(page).locator(".pin-pad__dots")).toHaveText("");
  await expect(sheet(page).locator("input")).toHaveCount(0);
  await expectNoA11yViolations(page);
  await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
  expect(errors).toEqual([]);
});

test("too few digits, then a wrong PIN with the tries left, and the fifth wrong PIN locks it", async ({ page }) => {
  await openSheet(page);
  await page.keyboard.type("12");
  await page.keyboard.press("Enter");
  await expect(sheet(page).getByRole("alert")).toHaveText("Error: Enter all the digits of your PIN.");
  await expect(pad(page)).toBeFocused();
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await expect(filledDots(page)).toHaveCount(0);
  for (const left of [4, 3, 2, 1]) {
    await page.keyboard.type("9999");
    await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
    await expect(sheet(page).getByRole("alert")).toHaveText(left === 1
      ? "Error: That PIN is not right. You have 1 attempt left."
      : `Error: That PIN is not right. You have ${left} attempts left.`);
    await expect(filledDots(page)).toHaveCount(0);
    await expect(pad(page)).toBeFocused();
  }
  await expectNoA11yViolations(page);
  await page.keyboard.type("9999");
  await page.keyboard.press("Enter");
  const locked = sheet(page).getByRole("alert");
  await expect(locked.getByRole("heading", { name: "Your PIN is locked" })).toBeVisible();
  await expect(locked).toContainText(/There were too many wrong PINs\. You can try again after \d\d:\d\d\./);
  await expect(locked).toBeFocused();
  await expect(pad(page)).toHaveCount(0);
  await expectNoA11yViolations(page);
  await sheet(page).getByRole("button", { name: "Close" }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Confirm and pay" })).toBeFocused();
});

test("above the 100 USD equivalent the authenticator code is asked for, and a wrong code is refused", async ({ page }) => {
  await openSheet(page, 100);
  await page.keyboard.type(demo.pin);
  await sheet(page).getByRole("button", { name: "Continue" }).click();
  await expect(sheet(page).getByRole("heading", { name: "Enter your authenticator code" })).toBeVisible();
  const code = sheet(page).getByLabel("Authenticator code");
  await expect(code).toBeFocused();
  await expect(code).toHaveAttribute("autocomplete", "one-time-code");
  await code.fill("000000");
  await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
  await expect(code).toHaveAccessibleDescription("Error: That code is not right. Check your authenticator app and try again.");
  await expectNoA11yViolations(page);
  await code.fill(demo.code);
  await code.press("Enter");
  await expect(sheet(page)).toBeHidden();
  await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
});

test("on a phone the confirm sheet is a bottom sheet with keys of at least 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSheet(page);
  await expect(sheet(page)).toHaveAttribute("data-side", "bottom");
  for (const key of await sheet(page).locator(".pin-pad__key").all()) {
    const box = (await key.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  for (const digit of demo.pin) await sheet(page).getByRole("button", { name: digit, exact: true }).click();
  await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
  await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
});

test("a quote that runs out while the sheet is open is replaced in the sheet before confirming", async ({ page }) => {
  await page.addInitScript((key) => {
    if (window.sessionStorage.getItem("remi.e2e.ttlSeeded")) return;
    window.sessionStorage.setItem("remi.e2e.ttlSeeded", "1");
    window.sessionStorage.setItem(key, "4000");
  }, MOCK_INTENT_TTL_KEY);
  await openSheet(page);
  await page.evaluate((key) => window.sessionStorage.setItem(key, String(10 * 60_000)), MOCK_INTENT_TTL_KEY);
  await expect(sheet(page).getByText(/^Locked for \d+:\d\d$/)).toBeHidden({ timeout: 8000 });
  await page.keyboard.type(demo.pin);
  await page.keyboard.press("Enter");
  const expired = sheet(page).getByRole("alert");
  await expect(expired.getByRole("heading", { name: "This quote has expired" })).toBeVisible();
  await expectNoA11yViolations(page);
  await sheet(page).getByRole("button", { name: "Get a new quote" }).click();
  const changed = sheet(page).getByTestId("confirm-rate-changed");
  await expect(changed).toBeFocused();
  await expect(changed).toContainText("It was 1 GBP = 2,000 NGN. It is now 1 GBP = 1,998 NGN.");
  await expect(sheet(page)).toHaveAccessibleDescription("50.00 GBP to Ada Example. Ada gets 98,861.04 NGN. Charged to Visa ending 4242 when you confirm.");
  // The slip behind the sheet (hidden from assistive technology while the sheet is open) shows the same new figures.
  await expect(page.locator(".pay-slip")).toContainText("98,861.04 NGN");
  await page.keyboard.type(demo.pin);
  await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
  await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
});

test.describe("reactions", () => {
  test("a wrong PIN shakes the dots once; a confirmed payment says so for a moment, then the screen moves on", async ({ page }) => {
    await openSheet(page);
    const dots = sheet(page).locator(".pin-pad__dots");
    await expect(dots).not.toHaveAttribute("data-shake");
    await page.keyboard.type("9999");
    await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
    await expect(dots).toHaveAttribute("data-shake", "true");
    expect(await dots.evaluate((element) => getComputedStyle(element).animationName)).toBe("pin-shake");
    await page.keyboard.type("1234");
    await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
    const done = sheet(page).getByRole("status").filter({ hasText: "Payment confirmed" });
    await expect(done).toBeVisible();
    await expect(done).toContainText("50.00 GBP to Ada Example.");
    await expect(sheet(page)).toBeHidden();
    await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
  });

  test("with reduced motion nothing moves: the dots do not shake and the sheet closes at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openSheet(page);
    await page.keyboard.type("9999");
    await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
    const dots = sheet(page).locator(".pin-pad__dots");
    await expect(dots).toHaveAttribute("data-shake", "true");
    expect(await dots.evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
    await page.keyboard.type("1234");
    await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
    await expect(sheet(page)).toBeHidden();
    await expect(page.getByText("Payment confirmed")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
  });

  test.describe("live progress", () => {
    test.use({ controls: { stepSeconds: 2 } });
    test("a step reached while you watch settles in and its tick draws; the first load is drawn still", async ({ page }) => {
      await openSheet(page);
      await page.keyboard.type("1234");
      await sheet(page).getByRole("button", { name: "Confirm payment" }).click();
      await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
      const timeline = page.getByRole("region", { name: "Transfer status" });
      await expect(timeline).toBeVisible();
      await expect(timeline.locator(".pay-step[data-just]")).toHaveCount(0);
      const reached = timeline.locator('.pay-step[data-just="DONE"]').first();
      await expect(reached).toBeAttached({ timeout: 10_000 });
      expect(await reached.locator(".pay-step__mark svg").evaluate((element) => getComputedStyle(element).animationName)).toBe("mark-in");
      await expect(timeline).toHaveAttribute("data-just-status", "true");
    });
  });
});
