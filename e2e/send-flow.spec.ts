import type { Page } from "@playwright/test";
import { MOCK_INTENT_TTL_KEY } from "../src/lib/api/mock";
import { confirmWithPin, expect, test } from "./fixtures";
import { expectNoA11yViolations, trackErrors } from "./helpers";

/** One label and value line on a step, found by its exact label. */
const row = (page: Page, label: string) => page.locator(".row").filter({ has: page.getByText(label, { exact: true }) });
const slip = (page: Page) => page.getByRole("article", { name: "Payment slip" });

test.describe("with quick simulated steps", () => {
  test.use({ controls: { stepSeconds: 0.5 } });

  test("send flow: recipient, amount, pay with, the slip, PIN and code, then complete", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/send");

    await expect(page.getByRole("heading", { name: "Who are you sending to?" })).toBeFocused();
    await expect(page.locator(".stepper li")).toHaveText(["Recipient", "Amount", "Pay with", "Review", "Status"]);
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
    await expect(row(page, "Estimated arrival")).toContainText("Within 5 minutes");
    await expectNoA11yViolations(page);

    // Editing the target side recalculates the source side.
    await page.getByLabel("Ada Example gets", { exact: true }).fill("200000");
    await expect(page.getByLabel("You send", { exact: true })).toHaveValue("100.75");
    await page.getByLabel("You send", { exact: true }).fill("100");
    await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
    await page.getByLabel("Reference (optional)").fill("Test ref");
    await next.click();

    await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
    const methods = page.getByRole("group", { name: "Pay with" });
    await expect(methods.getByRole("radio", { name: /Visa ending 4242/ })).toBeChecked();
    await expect(methods.getByRole("radio")).toHaveCount(2);
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
    await expect(slip(page)).toContainText("Ada gets");
    await expect(slip(page)).toContainText("198,500.00 NGN");
    await expect(slip(page)).toContainText("To Ada ExampleBank account · Sample Bank ending 4821");
    await expect(row(page, "You send")).toContainText("100.00 GBP");
    await expect(row(page, "Total fees")).toContainText("0.75 GBP");
    await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");
    await expect(row(page, "Estimated arrival")).toContainText("Within 5 minutes");
    await expect(row(page, "Reference")).toContainText("Test ref");
    await expect(row(page, "Pay with")).toContainText("Visa ending 4242");
    await expect(row(page, "You pay")).toContainText("100.00 GBP");
    await expect(slip(page).getByText(/^Locked for \d+:\d\d$/)).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Confirm and pay" }).click();

    // 100 GBP is above the 100 USD equivalent, so the authenticator code is asked for too.
    const sheet = page.getByRole("dialog", { name: "Confirm payment" });
    await expect(sheet).toHaveAccessibleDescription("100.00 GBP to Ada Example. Ada gets 198,500.00 NGN. Charged to Visa ending 4242 when you confirm.");
    await expect(sheet.getByRole("group", { name: "PIN pad" })).toBeFocused();
    await expectNoA11yViolations(page);
    await confirmWithPin(page, { mfa: true });

    await expect(page.getByRole("heading", { name: "Transfer complete" })).toBeFocused({ timeout: 15_000 });
    await expect(page.getByText("Ada Example has been paid 198,500.00 NGN.")).toBeVisible();
    await expect(row(page, "Pay with")).toContainText("Visa ending 4242");
    await expect(row(page, "Reference")).toContainText("Test ref");
    await expect(page.getByRole("link", { name: "View receipt" })).toHaveAttribute("href", /^\/transactions\/trf_\d+\/receipt$/);
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: "View in Activity" }).click();
    await expect(page.getByRole("heading", { name: "Transaction details" })).toBeVisible();
    await expect(page.locator(".figure-head .status")).toHaveText("Completed");
    expect(errors).toEqual([]);
  });

  test("steps travel along the brand angle, and nothing moves with reduced motion", async ({ page }) => {
    await page.goto("/send?recipient=rcp_1&amount=50");
    await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
    await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("98,960.00");
    await recordStepMoves(page);

    // Forward: the next step comes in from down-left, up and to the right, at 50 degrees.
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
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
    await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
    await page.getByRole("button", { name: "Confirm and pay" }).click();
    await confirmWithPin(page);
    await expect(page.getByRole("heading", { name: "Transfer complete" })).toBeFocused({ timeout: 15_000 });
    expect(await stepMoves(page)).toEqual([]);
    await expect(page.locator(".step")).toHaveCount(1);
    await expect(page.locator(".success-mark")).toHaveCSS("animation-name", "none");
    await expect(page.locator(".success-mark__check")).toHaveCSS("stroke-dashoffset", "0px");
    await expectNoA11yViolations(page);
  });
});

test.describe("while the simulated steps run", () => {
  test.use({ controls: { stepSeconds: 1.5 } });

  test("the status step follows the transfer live and announces each change", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/send?recipient=rcp_5&amount=40");
    await expect(page.getByLabel("Kofi Demo gets", { exact: true })).toHaveValue("766.69");
    // GBP is the only currency that can be sent to GHS, so it is not a choice.
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("article", { name: "Payment slip" })).toContainText("To Kofi DemoMobile money · MTN Mobile Money ending 5521");
    await page.getByRole("button", { name: "Confirm and pay" }).click();
    await confirmWithPin(page);

    await expect(page.getByRole("heading", { name: "Sending to Kofi Demo" })).toBeFocused();
    const timeline = page.getByRole("region", { name: "Transfer status" });
    const steps = timeline.getByRole("listitem");
    await expect(steps).toHaveText([/^Paid in/, /^Converting/, /^Settling/, /^Paying out/, /^Completed/]);
    await expect(timeline.locator("[aria-current=step]")).toHaveText(/Converting, in progress/, { timeout: 8000 });
    await expect(timeline.locator("[aria-live=polite]")).toHaveText("Transfer status: Converting");
    await expect(steps.first()).toHaveText(/Paid in, done\d\d:\d\d/);
    await expectNoA11yViolations(page);
    await expect(page.getByRole("heading", { name: "Transfer complete" })).toBeFocused({ timeout: 15_000 });
    expect(errors).toEqual([]);
  });
});

test.describe("paying by bank transfer", () => {
  test.use({ controls: { bankTransfer: "NEVER" } });

  test("shows the details to pay to, then the transfer can be cancelled until the money arrives", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/send?recipient=rcp_1&amount=25");
    await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("49,180.00");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("radio", { name: /Bank transfer/ }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(row(page, "Pay with")).toContainText("Bank transfer");
    await page.getByRole("button", { name: "Confirm and pay" }).click();
    await confirmWithPin(page);

    const timeline = page.getByRole("region", { name: "Transfer status" });
    await expect(timeline.locator(".status")).toHaveText("Waiting for your payment");
    await expect(timeline).toContainText("Pay by bank transfer");
    await expect(row(page, "Payee")).toContainText("Remi Boost (Simulated)");
    await expect(row(page, "Reference").last()).toContainText(/^ReferenceRB-[0-9A-Z]{5}$/);
    await expect(row(page, "Amount")).toContainText("25.00 GBP");
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: "View in Activity" }).click();

    await expect(page.getByRole("heading", { name: "Not paid yet" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel transfer" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Cancel this transfer?" })).toBeVisible();
    await expectNoA11yViolations(page);
    await dialog.getByRole("button", { name: "Cancel transfer" }).click();
    await expect(page.locator(".figure-head .status")).toHaveText("Cancelled");
    await expect(page.getByRole("heading", { name: "Not paid yet" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Transfer status" }).locator(".status")).toHaveText("Cancelled");
    expect(errors).toEqual([]);
  });
});

test.describe("a declined card", () => {
  test.use({ controls: { cardCharge: "DECLINE", stepSeconds: 0.5 } });

  test("says nothing was charged and offers to send again", async ({ page }) => {
    await page.goto("/send?recipient=rcp_2&amount=30");
    await expect(page.getByLabel("Chidi Sample gets", { exact: true })).toHaveValue("59,140.00");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Confirm and pay" }).click();
    await confirmWithPin(page);
    const timeline = page.getByRole("region", { name: "Transfer status" });
    await expect(timeline.locator(".status")).toHaveText("Failed");
    await expect(timeline.getByRole("heading", { name: "Your transfer did not go through" })).toBeVisible();
    await expect(timeline).toContainText("Your card was declined, so nothing was charged.");
    await expect(timeline.getByRole("listitem").first()).toHaveText(/Paid in, did not happen/);
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Send money again" }).click();
    await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
    await expect(page.getByLabel("You send", { exact: true })).toHaveValue("30");
  });
});

test("back button returns to the previous step and keeps the amount", async ({ page }) => {
  await page.goto("/send?recipient=rcp_1");
  await page.getByLabel("You send", { exact: true }).fill("40");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
  // Edit on the slip goes back to the amount.
  await page.getByRole("button", { name: "Edit this payment" }).click();
  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  await expect(page.getByLabel("You send", { exact: true })).toHaveValue("40");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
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
  await expect(send).toHaveAccessibleDescription("GBP Error: That amount is too small to send.");
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await expectNoA11yViolations(page);
  await send.fill("20");
  await expect(send).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
});

test("a payment over the limit shows the backend's message instead of Confirm", async ({ page }) => {
  await page.goto("/send?recipient=rcp_1&amount=4000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(slip(page).getByRole("heading", { name: "This payment is over your limit" })).toBeVisible();
  await expect(slip(page)).toContainText("You can send up to 5,000.00 USD in one transfer at your verification level.");
  await expect(page.getByRole("button", { name: "Confirm and pay" })).toHaveCount(0);
  await expectNoA11yViolations(page);
});

test("an expired quote: the rate has changed, a new quote is shown and must be confirmed again", async ({ page }) => {
  const errors = trackErrors(page);
  // Slips made while this flag is set hold their quote for one second (see README, mock quotes).
  await page.addInitScript((key) => {
    if (window.sessionStorage.getItem("remi.e2e.ttlSeeded")) return;
    window.sessionStorage.setItem("remi.e2e.ttlSeeded", "1");
    window.sessionStorage.setItem(key, "1000");
  }, MOCK_INTENT_TTL_KEY);
  await page.goto("/send?recipient=rcp_1&amount=100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
  await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");

  // The quote runs out on the slip: the figures are struck through and only a new quote is offered.
  await expect(slip(page).getByRole("heading", { name: "This quote has expired" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirm and pay" })).toHaveCount(0);
  await expectNoA11yViolations(page);
  // New slips hold their quote for the normal time again.
  await page.evaluate((key) => window.sessionStorage.setItem(key, String(10 * 60_000)), MOCK_INTENT_TTL_KEY);
  await page.getByRole("button", { name: "Get a new quote" }).click();

  const changed = page.getByTestId("rate-changed");
  await expect(changed).toBeFocused();
  await expect(changed.getByRole("heading", { name: "The rate has changed" })).toBeVisible();
  await expect(changed).toContainText("Your quote expired before you confirmed, so we got a new one.");
  await expect(changed).toContainText("It was 1 GBP = 2,000 NGN. It is now 1 GBP = 1,998 NGN.");
  // Still on Review with the new figures: nothing was paid. The figures that moved are marked.
  await expect(row(page, "Rate")).toContainText("1 GBP = 1,998 NGN");
  await expect(row(page, "Rate").locator(".changing-value[data-changed]")).toHaveCount(1);
  await expect(row(page, "You send").locator(".changing-value[data-changed]")).toHaveCount(0);
  await expect(row(page, "You send")).toContainText("100.00 GBP");
  await expect(slip(page)).toContainText("198,301.50 NGN");
  await expectNoA11yViolations(page);

  await page.getByRole("button", { name: "Confirm and pay" }).click();
  await confirmWithPin(page, { mfa: true });
  await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
  await page.getByRole("link", { name: "View in Activity" }).click();
  await expect(page.getByText("198,301.50 NGN")).toBeVisible();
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
