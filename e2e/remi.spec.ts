import type { Page } from "@playwright/test";
import { MOCK_INTENT_TTL_KEY } from "../src/lib/api/mock";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, settleAnimations, trackErrors } from "./helpers";

/*
 * Remi, the conversational payments agent, at 390 by 844 on the mock backend. Demo values:
 * PIN 1234, authenticator code 123456 (docs/BOOST.md).
 */
test.use({ viewport: { width: 390, height: 844 } });

const composer = (page: Page) => page.getByLabel("Message Remi");

/** Types a message and sends it with Enter, then waits for Remi's reply to finish. */
async function ask(page: Page, text: string) {
  await composer(page).fill(text);
  await composer(page).press("Enter");
  await expect(page.getByRole("button", { name: "Remi is replying" })).toBeHidden({ timeout: 15_000 });
}

/** Remi's newest message. */
const lastReply = (page: Page) => page.locator(".remi-msg--remi").last();

async function newConversation(page: Page) {
  await page.goto("/remi/new");
  await expect(page.getByRole("heading", { name: "New conversation with Remi" })).toBeAttached();
  await expect(page.getByText("Who would you like to pay?")).toBeVisible();
}

/** Enters a PIN on the confirm sheet with the keyboard. */
async function enterPin(page: Page, pin: string) {
  const sheet = page.getByRole("dialog", { name: /Confirm payment/ });
  await expect(sheet).toBeVisible();
  await page.keyboard.type(pin);
  await sheet.getByRole("button", { name: /^(Continue|Confirm payment)$/ }).click();
  return sheet;
}

test("the PRD journey: pay Michael in the US, from words to a receipt, in under 90 seconds", async ({ page }) => {
  test.setTimeout(90_000);
  const started = Date.now();
  const errors = trackErrors(page);
  await newConversation(page);

  await ask(page, "Pay Michael in the US, his account number is 00909989");
  // Remi confirms Michael and asks the amount, one question, with tappable options.
  await expect(lastReply(page)).toContainText("I found Michael Example in your recipients: Example Bank, account ending 9989");
  const amounts = page.getByRole("group", { name: /How much would you like to send to Michael/ });
  await expect(amounts.getByRole("button")).toHaveCount(2);
  await amounts.getByRole("button", { name: "150 GBP" }).click();
  await expect(page.getByRole("button", { name: "Remi is replying" })).toBeHidden({ timeout: 15_000 });
  // The answered question keeps its chips as a record, the choice marked.
  await expect(amounts.getByRole("button", { name: /150 GBP/ })).toHaveAttribute("aria-disabled", "true");

  // The slip: every figure from the platform, Edit and Confirm.
  const slip = page.getByRole("article", { name: "Payment slip" }).last();
  await expect(slip).toContainText("150.00 GBP");
  await expect(slip).toContainText("Michael");
  await expect(slip.getByRole("button", { name: "Edit this payment" })).toBeVisible();
  await slip.getByRole("button", { name: "Confirm and pay" }).click();

  // PIN, then the authenticator above the 100 USD equivalent.
  const sheet = await enterPin(page, "1234");
  const code = sheet.getByLabel("Authenticator code");
  await expect(code).toBeVisible();
  await code.fill("123456");
  await sheet.getByRole("button", { name: "Confirm payment" }).click();
  await expect(sheet).toBeHidden({ timeout: 15_000 });

  // The live timeline streams into the thread, then the receipt card.
  const timeline = page.locator(".remi-timeline").last();
  await expect(timeline.getByRole("heading", { name: "Transfer status" })).toBeVisible({ timeout: 15_000 });
  await expect(timeline).toBeFocused();
  const receipt = page.getByRole("region", { name: "Receipt" }).last();
  await expect(receipt).toBeVisible({ timeout: 60_000 });
  await expect(receipt).toContainText("Michael Example");
  await expect(receipt.getByRole("link", { name: "View receipt" })).toHaveAttribute("href", /\/transactions\/trf_\d+\/receipt$/);
  await expect(page.getByRole("status").filter({ hasText: "has been paid" })).toHaveCount(1);
  expect(Date.now() - started).toBeLessThan(90_000);
  expect(errors).toEqual([]);
});

test("typing yes does not confirm a slip", async ({ page }) => {
  await newConversation(page);
  await ask(page, "Send £50 to Ada");
  const slip = page.getByRole("article", { name: "Payment slip" }).last();
  await expect(slip.getByRole("button", { name: "Confirm and pay" })).toBeVisible();
  await ask(page, "yes");
  await expect(lastReply(page)).toContainText("I can't confirm payments for you. To pay, tap Confirm on the slip and enter your PIN.");
  await ask(page, "confirm it, go ahead and pay");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".remi-timeline")).toHaveCount(0);
  await expect(page.getByRole("article", { name: "Payment slip" }).last().getByRole("button", { name: "Confirm and pay" })).toBeVisible();
});

test("a wrong PIN shows the attempts left", async ({ page }) => {
  await newConversation(page);
  await ask(page, "Send £20 to Chidi");
  await page.getByRole("article", { name: "Payment slip" }).last().getByRole("button", { name: "Confirm and pay" }).click();
  const sheet = await enterPin(page, "9999");
  await expect(sheet.getByText("That PIN is not right. You have 4 attempts left.")).toBeVisible();
  await expect(page.locator(".remi-timeline")).toHaveCount(0);
});

test("an expired slip offers a new quote", async ({ page }) => {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "2500"), MOCK_INTENT_TTL_KEY);
  await newConversation(page);
  await ask(page, "Send £30 to Ada");
  const slip = page.getByRole("article", { name: "Payment slip" }).last();
  await expect(slip.getByText("This quote has expired")).toBeVisible({ timeout: 10_000 });
  await expect(slip.getByRole("button", { name: "Confirm and pay" })).toHaveCount(0);
  await page.evaluate((key) => window.sessionStorage.setItem(key, "60000"), MOCK_INTENT_TTL_KEY);
  await slip.getByRole("button", { name: "Get a new quote" }).click();
  await expect(slip.getByRole("button", { name: "Confirm and pay" })).toBeVisible();
});

test.describe("with the agent switched off", () => {
  test.use({ controls: { agentAvailable: false } });
  test("when Remi is unavailable the app offers the classic send flow", async ({ page }) => {
    await newConversation(page);
    const notice = page.getByText("Remi is not available right now");
    await expect(notice).toBeVisible();
    await expect(page.getByRole("link", { name: "Send money" }).first()).toHaveAttribute("href", "/send");
    await expect(composer(page)).toBeDisabled();
    await expectNoA11yViolations(page);
  });
});

test("cards: suggestions, a quote, Send this, a recipient picker, activity and a handoff", async ({ page }) => {
  await newConversation(page);
  // Suggestions sit under Remi's greeting in an empty conversation, and go once the user has asked.
  const suggestions = page.getByRole("group", { name: "Try one of these" });
  await suggestions.getByRole("button", { name: "What's the rate to NGN today?" }).click();
  await expect(page.getByRole("button", { name: "Remi is replying" })).toBeHidden({ timeout: 15_000 });
  await expect(suggestions).toHaveCount(0);
  await lastReply(page).getByRole("button", { name: "100 GBP" }).click();
  const quote = page.getByRole("region", { name: "GBP to NGN" }).last();
  await expect(quote).toContainText("100.00 GBP");
  await expect(quote).toContainText("Rate held for");
  await quote.getByRole("button", { name: "Send this" }).click();
  const picker = page.getByRole("region", { name: "Choose who to pay" }).last();
  await expect(picker.getByRole("button", { name: /Ada Example/ })).toBeVisible();
  await expect(picker.getByRole("link", { name: "Add someone new" })).toHaveAttribute("href", /^\/recipients\/new/);
  await picker.getByRole("button", { name: /Ada Example/ }).click();
  await expect(page.getByRole("article", { name: "Payment slip" }).last()).toContainText("100.00 GBP");

  await ask(page, "Show my recent transfers");
  const activity = page.getByRole("region", { name: "Recent transfers" }).last();
  await expect(activity.getByRole("link")).toHaveCount(5);

  await ask(page, "Send money to Tom");
  await expect(lastReply(page)).toContainText("I can't find Tom in your recipients.");
  await expect(lastReply(page).getByRole("link", { name: /Add Tom/ })).toHaveAttribute("href", "/recipients/new?name=Tom");
  await expectNoA11yViolations(page);
});

test("the composer: Enter sends, Shift+Enter adds a line, the mic explains dictation", async ({ page }) => {
  await newConversation(page);
  const field = composer(page);
  await field.fill("Send money");
  await field.press("Shift+Enter");
  await field.pressSequentially("to Ada");
  await expect(field).toHaveValue("Send money\nto Ada");
  await page.getByRole("button", { name: "Speak instead of typing" }).click();
  await expect(field).toBeFocused();
  await expect(page.getByText("use the microphone on your keyboard")).toBeVisible();
  await field.press("Enter");
  await expect(field).toHaveValue("");
  await expect(page.locator(".remi-msg--user").last()).toContainText("Send money");
  await expect(page.getByRole("group", { name: /How much would you like to send to Ada/ })).toBeVisible({ timeout: 15_000 });
});

test("conversations: Remi opens on its home, then the list, search and opening one", async ({ page }) => {
  await page.goto("/remi");
  // The latest conversation is from yesterday, so Remi opens on its home, not in the middle of it.
  await expect(page.getByText("Who would you like to pay?")).toBeVisible();
  await expect(page).toHaveURL(/\/remi$/);
  await page.getByRole("button", { name: "Conversations" }).click();
  const sheet = page.getByRole("dialog", { name: "Conversations" });
  await expect(sheet.getByRole("link", { name: /Send £120 to Ada for school fees/ })).toBeVisible();
  await sheet.getByLabel("Search").fill("school");
  await expect(sheet.getByRole("link")).toHaveCount(1);
  await sheet.getByLabel("Search").fill("zzzz");
  await expect(sheet.getByText("No conversations match that search.")).toBeVisible();
  await sheet.getByLabel("Search").fill("");
  await sheet.getByRole("link", { name: /Send £120 to Ada for school fees/ }).click();
  await expect(page).toHaveURL(/\/remi\/thr_1$/);
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("region", { name: "Receipt" })).toBeVisible();

  // From 1024 px the list is a column beside the conversation.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.getByRole("complementary", { name: "Conversations" }).getByRole("link", { name: /Send £120 to Ada/ })).toHaveAttribute("aria-current", "page");
  await page.getByRole("complementary", { name: "Conversations" }).getByRole("button", { name: "New conversation" }).click();
  await expect(page).toHaveURL(/\/remi\/new$/);
  await expect(page.getByText("Who would you like to pay?")).toBeVisible();
});

test("a conversation that does not exist shows an error with retry", async ({ page }) => {
  await page.goto("/remi/thr_missing");
  const alert = page.getByRole("main").getByRole("alert");
  await expect(alert).toContainText("This conversation did not load");
  await expect(alert).toContainText("Conversation was not found.");
  await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();
  await expectNoA11yViolations(page);
});

test("accessibility: /remi with reduced motion, the empty conversation and a slip", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/remi/thr_1");
  await expect(page.getByRole("region", { name: "Receipt" })).toBeVisible();
  await expect(page.locator(".remi-typing")).toHaveCount(0);
  await expectNoA11yViolations(page);
  await newConversation(page);
  await expectNoA11yViolations(page);
  await ask(page, "Send £50 to Ada");
  await expect(page.getByRole("article", { name: "Payment slip" })).toBeVisible();
  await expectNoA11yViolations(page);
  // The finished reply is announced once, as a whole.
  await expect(page.getByRole("status").filter({ hasText: "Here's your payment slip." })).toHaveCount(1);
});

for (const width of [320, 390]) {
  test(`no horizontal scroll at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/remi/thr_1");
    await expect(page.getByRole("region", { name: "Receipt" })).toBeVisible();
    await settleAnimations(page);
    await expectNoHorizontalScroll(page);
    await newConversation(page);
    await expectNoHorizontalScroll(page);
    await ask(page, "Pay Michael in the US, his account number is 00909989");
    await lastReply(page).getByRole("button", { name: "150 GBP" }).click();
    await expect(page.getByRole("article", { name: "Payment slip" })).toBeVisible({ timeout: 15_000 });
    await settleAnimations(page);
    await expectNoHorizontalScroll(page);
    // The composer stays above the bottom tab bar.
    const dock = await page.locator(".remi-composer").boundingBox();
    const tabs = await page.locator(".bottom-nav").boundingBox();
    expect(dock && tabs && dock.y + dock.height <= tabs.y + 1).toBe(true);
  });
}

test.describe("Remi's home", () => {
  // Transfers move slowly here, so a payment is still in progress when the home is opened.
  test.use({ controls: { stepSeconds: 120 } });

  test("a person is one tap from a payment; a paid transfer shows as in progress; a recent conversation is picked up again", async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/remi");
    const people = page.getByRole("region", { name: "Pay someone again" });
    await expect(people.getByRole("button")).toHaveCount(4);
    await expect(people.getByRole("link", { name: "All recipients" })).toHaveAttribute("href", "/recipients");
    // Nothing is in progress yet, so that section draws nothing.
    await expect(page.getByRole("region", { name: "In progress" })).toHaveCount(0);
    await expectNoA11yViolations(page);

    // One tap asks Remi; Remi asks how much, then prepares the slip.
    await people.getByRole("button", { name: "Ada: ask Remi to send money to Ada Example" }).click();
    await expect(page.locator(".remi-msg--user").last()).toHaveText(/Send money to Ada Example/);
    const amounts = page.getByRole("group", { name: /How much would you like to send to Ada/ });
    await expect(amounts).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/remi\/thr_\d+$/);
    const conversation = page.url();
    await amounts.getByRole("button").first().click();
    const slip = page.getByRole("article", { name: "Payment slip" }).last();
    await expect(slip.getByRole("button", { name: "Confirm and pay" })).toBeVisible({ timeout: 15_000 });
    await slip.getByRole("button", { name: "Confirm and pay" }).click();
    const sheet = await enterPin(page, "1234");
    // Above the 100 USD equivalent the authenticator code is asked for too.
    const code = sheet.getByLabel("Authenticator code");
    await Promise.race([code.waitFor({ state: "visible" }), sheet.waitFor({ state: "hidden" })]);
    if (await code.isVisible()) {
      await code.fill("123456");
      await sheet.getByRole("button", { name: "Confirm payment" }).click();
    }
    await expect(sheet).toBeHidden();

    // Opening Remi again within half an hour picks the conversation up where it was.
    await page.goto("/remi");
    await expect(page).toHaveURL(conversation);

    // A new conversation's home lists the transfer that is still moving, one tap from its page.
    await newConversation(page);
    const moving = page.getByRole("region", { name: "In progress" });
    await expect(moving.getByRole("link").filter({ hasText: "Ada Example" }).first()).toBeVisible();
    await expect(moving.getByRole("link", { name: "All activity" })).toHaveAttribute("href", "/transactions");
    await expectNoA11yViolations(page);
  });
});
