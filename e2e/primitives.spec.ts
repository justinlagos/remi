import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

/**
 * The Radix primitives where real screens use them: the currency Select in the amount field,
 * the navigation Sheet at tablet width, the cancel confirmation (a dialog, or a bottom sheet on
 * a phone) and the toast that confirms it.
 */

const row = (page: Page, label: string) => page.locator(".row").filter({ has: page.getByText(label, { exact: true }) });

/** Elements inside `selector` with a running CSS or Motion (WAAPI) animation. */
function runningIn(page: Page, selector: string) {
  return page.evaluate((within) => document.getAnimations().filter((animation) => {
    const target = (animation.effect as KeyframeEffect | null)?.target;
    return target instanceof Element && target.closest(within) !== null && animation.playState === "running";
  }).length, selector);
}

/** Makes an unpaid transfer to Ben Placeholder and opens it. */
async function openUnpaidTransfer(page: Page) {
  await page.goto("/send?recipient=rcp_2&amount=25");
  await expect(page.getByLabel("Ben Placeholder gets", { exact: true })).toHaveValue("24.59");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm transfer" }).click();
  await page.getByRole("link", { name: "View activity" }).click();
  await expect(page.getByRole("heading", { name: "Ready to pay?" })).toBeVisible();
}

test.describe("currency select", () => {
  test("keyboard: open, move, typeahead, choose, Escape, and focus comes back", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/send?recipient=rcp_1&amount=100");
    await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");

    const trigger = page.getByRole("combobox", { name: "You send currency" });
    await expect(trigger).toHaveText("GBP");
    await expect(trigger).toHaveCSS("min-height", "44px");
    // The recipient's currency is fixed: the same pill, not a control, and part of the field's description.
    await expect(page.getByRole("combobox")).toHaveCount(1);
    await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveAccessibleDescription("NGN");

    await trigger.focus();
    await page.keyboard.press("Enter");
    const list = page.getByRole("listbox");
    await expect(list).toBeVisible();
    // While the list is open the rest of the page, trigger included, is hidden from assistive technology.
    await expect(page.locator("#send-from-currency")).toHaveAttribute("aria-expanded", "true");
    // Each option is its code and its name, in sentence case.
    await expect(list.getByRole("option")).toHaveText(["GBP British pound", "EUR Euro", "USD US dollar", "NGN Nigerian naira"]);
    await expect(list.getByRole("option", { name: "GBP British pound" })).toHaveAttribute("aria-selected", "true");
    await expect(list.getByRole("option", { name: "GBP British pound" })).toBeFocused();
    await expectNoA11yViolations(page);

    await page.keyboard.press("ArrowDown");
    await expect(list.getByRole("option", { name: "EUR Euro" })).toBeFocused();
    // Typeahead jumps to the code that starts with the letter typed.
    await page.keyboard.type("n");
    await expect(list.getByRole("option", { name: "NGN Nigerian naira" })).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Enter");
    await expect(list).toBeHidden();
    await expect(trigger).toHaveText("USD");
    await expect(trigger).toBeFocused();
    // The quote follows the new currency.
    await expect(row(page, "Rate")).toContainText("1 USD =");

    // Escape closes without changing the choice.
    await page.keyboard.press("ArrowDown");
    await expect(list).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(trigger).toHaveText("USD");
    await expect(trigger).toBeFocused();

    // Typing a letter on the closed picker chooses the matching currency without opening it.
    await page.keyboard.type("g");
    await expect(trigger).toHaveText("GBP");
    await expect(list).toBeHidden();
    await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");
    expect(errors).toEqual([]);
  });

  test("pointer: choose from the list on the home rate check", async ({ page }) => {
    await page.goto("/home");
    const rates = page.getByRole("region", { name: "Check a rate" });
    await rates.getByRole("combobox", { name: "Recipient gets currency" }).click();
    await page.getByRole("option", { name: "EUR Euro" }).click();
    await expect(rates.getByRole("combobox", { name: "Recipient gets currency" })).toHaveText("EUR");
    await expect(rates.getByText("1 GBP = 1.18 EUR")).toBeVisible();
  });

  test("amounts are grouped when not being typed, and grouping typed in is read back", async ({ page }) => {
    await page.goto("/send?recipient=rcp_1");
    const send = page.getByLabel("You send", { exact: true });
    const gets = page.getByLabel("Ada Example gets", { exact: true });
    const grouped = /^\d{1,3}(,\d{3})+\.\d{2}$/;
    await send.fill("1,250.50");
    // While typing, the text stays as typed; the quote reads it as 1250.50.
    await expect(send).toHaveValue("1,250.50");
    await expect(gets).toHaveValue(grouped);
    await send.fill("1500");
    await expect(send).toHaveValue("1500");
    await page.getByLabel("Reference (optional)").focus();
    await expect(send).toHaveValue("1,500");
    await expect(gets).toHaveValue(grouped);
    // Back in the field, it can be edited as it reads.
    await send.focus();
    await page.keyboard.press("End");
    await page.keyboard.type("0");
    await expect(send).toHaveValue("1,5000");
    await page.getByLabel("Reference (optional)").focus();
    await expect(send).toHaveValue("15,000");
    // Letters and a third decimal are refused.
    await send.fill("abc");
    await expect(send).toHaveValue("15,000");
  });

  test("the figure waiting on a quote shows a placeholder, still under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/send?recipient=rcp_1");
    await page.getByLabel("You send", { exact: true }).fill("100");
    const busy = page.locator(".money[data-busy=true]");
    await expect(busy).toBeVisible();
    await expect(busy.getByRole("textbox")).toHaveAttribute("aria-busy", "true");
    expect(await busy.locator(".money__figure").evaluate((figure) => getComputedStyle(figure, "::before").animationName)).toBe("none");
    await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
  });
});

test.describe("sheet", () => {
  test("navigation sheet at tablet width: focus moves in and is trapped, Escape closes it and returns focus", async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/transactions");
    const menu = page.getByRole("button", { name: "Open menu" });
    await expect(menu).toHaveAttribute("aria-expanded", "false");
    await menu.click();

    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet).toBeVisible();
    // The button is hidden from assistive technology with the rest of the page, so find it by class here.
    await expect(page.locator(".topbar__menu")).toHaveAttribute("aria-expanded", "true");
    await expect(sheet.getByRole("link", { name: "Activity" })).toHaveAttribute("aria-current", "page");
    // The page behind is hidden from assistive technology while the sheet is open.
    await expect(page.locator(".shell")).toHaveAttribute("aria-hidden", "true");
    await expectNoA11yViolations(page);

    // Tab and Shift+Tab never leave the sheet.
    for (let index = 0; index < 8; index++) {
      await page.keyboard.press(index % 3 === 2 ? "Shift+Tab" : "Tab");
      expect(await page.evaluate(() => document.activeElement?.closest("[role=dialog]") !== null)).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(menu).toBeFocused();
    await expect(page.locator(".shell")).not.toHaveAttribute("aria-hidden", "true");

    // Following a link closes it.
    await menu.click();
    await sheet.getByRole("link", { name: "Recipients" }).click();
    await expect(page).toHaveURL(/\/recipients$/);
    await expect(sheet).toBeHidden();
    expect(errors).toEqual([]);
  });

  test("with reduced motion the sheet appears and goes without moving", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto("/home");
    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    await expect(sheet).toBeVisible();
    expect(await runningIn(page, ".sheet")).toBe(0);
    await expect(sheet).toHaveCSS("transform", "none");
    await page.getByRole("button", { name: "Close menu" }).click();
    await expect(sheet).toBeHidden();
  });

  test("cancel confirmation is a bottom sheet on a phone, and Escape keeps the transfer", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openUnpaidTransfer(page);
    const open = page.getByRole("button", { name: "Cancel transfer" });
    await open.click();
    const sheet = page.getByRole("dialog", { name: "Cancel this transfer?" });
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute("data-side", "bottom");
    await expect(sheet).toHaveAccessibleDescription("No money has left your account, so there is nothing to refund.");
    // Focus starts on the choice that changes nothing.
    await expect(sheet.getByRole("button", { name: "Do not cancel" })).toBeFocused();
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(open).toBeFocused();
    await expect(page.getByRole("heading", { name: "Ready to pay?" })).toBeVisible();
  });
});

test("the bottom sheet closes when swiped down by its handle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openUnpaidTransfer(page);
  await page.getByRole("button", { name: "Cancel transfer" }).click();
  const sheet = page.getByRole("dialog", { name: "Cancel this transfer?" });
  await expect(sheet).toBeVisible();
  // Motion slides the sheet up with JS, so wait for it to arrive before taking hold of the handle.
  await expect(sheet).toHaveCSS("transform", "none");
  const handle = await page.locator(".sheet__handle").boundingBox();
  const x = handle!.x + handle!.width / 2;
  const y = handle!.y + handle!.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 60, { steps: 6 });
  await page.mouse.move(x, y + 220, { steps: 10 });
  await page.mouse.up();
  await expect(sheet).toBeHidden();
  // Swiping away is the same as "Do not cancel".
  await expect(page.getByRole("heading", { name: "Ready to pay?" })).toBeVisible();
});

test.describe("dialog and toast", () => {
  test("cancelling from the dialog is confirmed in a toast that is announced", async ({ page }) => {
    const errors = trackErrors(page);
    await openUnpaidTransfer(page);
    await page.getByRole("button", { name: "Cancel transfer" }).click();
    const dialog = page.getByRole("dialog", { name: "Cancel this transfer?" });
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toHaveAttribute("data-side", "bottom");
    await dialog.getByRole("button", { name: "Cancel transfer" }).click();

    await expect(dialog).toBeHidden();
    // Screen readers hear it from a polite live region; everyone sees it in the notifications region.
    await expect(page.getByRole("status").filter({ hasText: "Transfer cancelled" })).toHaveText(/Notification\s+Transfer cancelled/);
    const region = page.getByRole("region", { name: /Notifications/ });
    const toast = region.getByRole("listitem").filter({ hasText: "Transfer cancelled" });
    await expect(toast).toBeVisible();
    await expect(page.locator("main .status")).toHaveText("Cancelled");
    await expectNoA11yViolations(page);
    await toast.getByRole("button", { name: "Dismiss" }).click();
    await expect(toast).toBeHidden();
    expect(errors).toEqual([]);
  });
});
