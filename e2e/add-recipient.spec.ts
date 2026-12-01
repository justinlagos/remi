import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

const NAME = "Account holder's full name";

/** Opens the flow, picks a currency and lands on the Details step. */
async function startDetails(page: Page, currencyName: RegExp, code: string, path = "/recipients/new") {
  await page.goto(path);
  await page.getByRole("button", { name: currencyName }).click();
  await expect(page.getByRole("heading", { name: "Recipient details" })).toBeFocused();
  await expect(page.getByText(`Their ${code} bank account, as their bank has it.`)).toBeVisible();
}

async function fillNgn(page: Page, name: string, accountNumber = "0000001234") {
  await page.getByLabel(NAME).fill(name);
  await page.getByLabel("Bank", { exact: true }).click();
  await page.getByRole("option", { name: "Test Bank" }).click();
  await page.getByLabel("Account number").fill(accountNumber);
}

async function checkNgn(page: Page, name: string) {
  await startDetails(page, /Nigerian naira/, "NGN");
  await fillNgn(page, name);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Check the account name" })).toBeFocused();
}

test("add an NGN recipient from the recipients screen, with the account name checked", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/recipients");
  await expect(page.locator("main a.list-item")).toHaveCount(6);
  await page.getByRole("link", { name: "Add recipient" }).click();

  await expect(page).toHaveURL(/\/recipients\/new$/);
  await expect(page.getByRole("heading", { name: "Which currency will they receive?" })).toBeFocused();
  // The currencies money can be sent to.
  await expect(page.locator("main button.list-item")).toHaveText([/Nigerian naira/, /Ghanaian cedi/, /US dollar/]);
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: /Nigerian naira/ }).click();

  await expect(page.getByRole("heading", { name: "Recipient details" })).toBeFocused();
  await expect(page.getByText("Their NGN bank account, as their bank has it.")).toBeVisible();
  // NGN requirements ask for a name check, so the flow has a Check step.
  await expect(page.locator(".stepper li")).toHaveText(["Currency", "Details", "Check", "Done"]);
  await expect(page.getByLabel("Account number")).toHaveAttribute("inputmode", "numeric");
  await expect(page.getByText("10 digits. Example: 0000000000")).toBeVisible();
  // The bank is chosen from the same list as the currency picker.
  const bank = page.getByLabel("Bank", { exact: true });
  await expect(bank).toHaveText("Choose an option");
  await bank.click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["Sample Bank", "Test Bank", "Demo Bank", "Demo Microfinance Bank", "Placeholder Trust Bank"]);
  await page.keyboard.press("Escape");
  await expect(bank).toBeFocused();
  await fillNgn(page, "Fay Tester");
  await expect(bank).toHaveText("Test Bank");
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Check the account name" })).toBeFocused();
  const outcome = page.getByTestId("name-check");
  await expect(outcome.getByRole("heading", { name: "The name matches" })).toBeVisible();
  await expect(outcome.locator(".notice")).toHaveAttribute("data-tone", "positive");
  await expect(page.getByText("0000001234")).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Save recipient" }).click();

  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
  await expect(page.getByText("Fay Tester is saved to your recipients.")).toBeVisible();
  // The saved recipient carries the bank's name, not its code.
  await expect(page.getByText("Test Bank ending 1234 · NGN")).toBeVisible();
  await expect(page.getByRole("link", { name: "Send money to Fay Tester" })).toHaveAttribute("href", /^\/send\?recipient=rcp_\d+$/);
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "Back to recipients" }).click();

  await expect(page).toHaveURL(/\/recipients$/);
  const rows = page.locator("main a.list-item");
  await expect(rows).toHaveCount(7);
  await expect(rows.first()).toContainText("Fay Tester");
  await expect(rows.first()).toContainText("ending 1234 · NGN");
  await expectNoA11yViolations(page);
  expect(errors).toEqual([]);
});

test("add a USD recipient, with no name check, then send to them", async ({ page }) => {
  const errors = trackErrors(page);
  await startDetails(page, /US dollar/, "USD");
  // USD requirements do not ask for a name check, so there is no Check step and Details saves.
  await expect(page.locator(".stepper li")).toHaveText(["Currency", "Details", "Done"]);
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);
  await page.getByLabel(NAME).fill("Ike Tester");
  await page.getByLabel("Routing number").fill("000000000");
  await page.getByLabel("Account number").fill("000000004321");
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Save recipient" }).click();

  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
  await expect(page.getByRole("heading", { name: "Check the account name" })).toHaveCount(0);
  await expect(page.locator(".stepper li[aria-current=step]")).toHaveText("Done");
  await expect(page.getByText("Example Bank ending 4321 · USD")).toBeVisible();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "Send money to Ike Tester" }).click();

  await expect(page).toHaveURL(/\/send\?recipient=rcp_\d+$/);
  await page.getByLabel("You send", { exact: true }).fill("100");
  await expect(page.getByLabel("Ike Tester gets", { exact: true })).toHaveValue("126.05");
  expect(errors).toEqual([]);
});

test("add a GHS recipient who receives by mobile money", async ({ page }) => {
  await startDetails(page, /Ghanaian cedi/, "GHS");
  const payout = page.getByRole("radiogroup", { name: "How they receive money" });
  await expect(payout.getByRole("radio")).toHaveText(["Bank account", "Mobile money"]);
  await expect(payout.getByRole("radio", { name: "Bank account" })).toHaveAttribute("aria-checked", "true");
  await page.getByLabel(NAME).fill("Yaw Tester");
  await payout.getByRole("radio", { name: "Mobile money" }).click();
  await expect(page.getByText("Their GHS mobile money account, as their network has it.")).toBeVisible();
  // The name is kept; the bank details give way to the network and number.
  await expect(page.getByLabel(NAME)).toHaveValue("Yaw Tester");
  await expect(page.getByLabel("Bank", { exact: true })).toHaveCount(0);
  await page.getByLabel("Mobile money network").click();
  await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["MTN Mobile Money", "Telecel Cash", "AirtelTigo Money"]);
  await page.getByRole("option", { name: "Telecel Cash" }).click();
  await page.getByLabel("Mobile money number").fill("201234567");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText(["Error: Mobile money number must be 10 digits long"]);
  await page.getByLabel("Mobile money number").fill("0201234567");
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByTestId("name-check").getByRole("heading", { name: "The name matches" })).toBeVisible();
  await page.getByRole("button", { name: "Save recipient" }).click();
  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
  await expect(page.getByText("Telecel Cash ending 4567 · GHS")).toBeVisible();
});

test("details are validated against the rules for the currency", async ({ page }) => {
  await startDetails(page, /Nigerian naira/, "NGN");
  const name = page.getByLabel(NAME);
  const account = page.getByLabel("Account number");
  const next = page.getByRole("button", { name: "Continue" });

  // Empty form: every required field reports, focus goes to the first one.
  await next.click();
  await expect(page.getByRole("heading", { name: "Recipient details" })).toBeVisible();
  await expect(page.locator("form [role=alert]")).toHaveText([
    "Error: Account holder's full name is required", "Error: Choose an option for Bank", "Error: Account number is required",
  ]);
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(name).toHaveAttribute("aria-describedby", "rcp-name-help rcp-name-error");
  await expect(page.locator("#rcp-name-error")).toHaveText("Error: Account holder's full name is required");
  await expectNoA11yViolations(page);

  // Editing a field clears its error; the others stay until the next submit.
  await name.fill("Fay Tester");
  await expect(page.locator("#rcp-name-error")).toHaveCount(0);
  await expect(name).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("form [role=alert]")).toHaveCount(2);

  // Too short, then the wrong characters: focus moves to the first field still invalid.
  await page.getByLabel("Bank", { exact: true }).click();
  await page.getByRole("option", { name: "Sample Bank", exact: true }).click();
  await account.fill("12");
  await next.click();
  await expect(page.locator("form [role=alert]")).toHaveText(["Error: Account number must be 10 digits long"]);
  await expect(account).toBeFocused();
  await expect(account).toHaveAttribute("aria-describedby", "rcp-field-accountNumber-help rcp-field-accountNumber-error");
  await account.fill("12345abcde");
  await account.press("Enter");
  await expect(page.locator("form [role=alert]")).toHaveText(["Error: Account number is not in the right format. Example: 0000000000"]);
  await expect(account).toBeFocused();

  await account.fill("0000001234");
  await next.click();
  await expect(page.getByRole("heading", { name: "Check the account name" })).toBeFocused();
});

test("a different currency's rules are validated too, and changing currency keeps the name", async ({ page }) => {
  await startDetails(page, /US dollar/, "USD");
  await page.getByLabel(NAME).fill("Hana Tester");
  await page.getByLabel("Routing number").fill("12345");
  await page.getByRole("button", { name: "Save recipient" }).click();
  await expect(page.locator("form [role=alert]")).toHaveText(["Error: Routing number must be 9 digits long", "Error: Account number is required"]);
  await expect(page.getByLabel("Routing number")).toBeFocused();
  await expectNoA11yViolations(page);

  // Going back to pick another currency keeps the name and drops the old currency's details.
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: /Nigerian naira/ }).click();
  await expect(page.getByLabel(NAME)).toHaveValue("Hana Tester");
  await expect(page.locator("form [role=alert]")).toHaveCount(0);
  await fillNgn(page, "Hana Tester", "0000005678");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Save recipient" }).click();
  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
  await expect(page.getByText("Hana Tester is saved to your recipients.")).toBeVisible();
});

test("name check: a close match offers the suggested name or going back", async ({ page }) => {
  await checkNgn(page, "Close Tester");
  const outcome = page.getByTestId("name-check");
  await expect(outcome.getByRole("heading", { name: "The name is a close match" })).toBeVisible();
  await expect(outcome.locator(".notice")).toHaveAttribute("data-tone", "caution");
  await expect(outcome).toContainText("You entered Close Tester. The name on the account is Clara Tester.");
  await expect(page.getByRole("button", { name: "Save recipient" })).toHaveCount(0);
  await expectNoA11yViolations(page);

  // Go back and edit keeps what was typed.
  await page.getByRole("button", { name: "Go back and edit" }).click();
  await expect(page.getByRole("heading", { name: "Recipient details" })).toBeFocused();
  await expect(page.getByLabel(NAME)).toHaveValue("Close Tester");
  await expect(page.getByLabel("Account number")).toHaveValue("0000001234");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByRole("button", { name: "Use the name Clara Tester" }).click();
  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
  await expect(page.getByText("Clara Tester is saved to your recipients.")).toBeVisible();
});

test("name check: no match needs an explicit choice before saving", async ({ page }) => {
  await checkNgn(page, "Wrong Tester");
  const outcome = page.getByTestId("name-check");
  await expect(outcome.getByRole("heading", { name: "The name does not match" })).toBeVisible();
  await expect(outcome.locator(".notice")).toHaveAttribute("data-tone", "negative");
  await expect(outcome).toContainText("Warning: if these details are wrong, money you send could go to someone else's account");
  const anyway = page.getByRole("button", { name: "Continue anyway" });
  await expect(anyway).toBeDisabled();
  await expect(page.getByRole("button", { name: "Save recipient" })).toHaveCount(0);
  await expectNoA11yViolations(page);

  // Going back resets the choice.
  await page.getByLabel("I understand the name does not match").check();
  await expect(anyway).toBeEnabled();
  await page.getByRole("button", { name: "Go back and edit" }).click();
  await expect(page.getByLabel(NAME)).toHaveValue("Wrong Tester");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(anyway).toBeDisabled();

  await page.getByLabel("I understand the name does not match").check();
  await expectNoA11yViolations(page);
  await anyway.click();
  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
  await expect(page.getByText("Wrong Tester is saved to your recipients.")).toBeVisible();
});

test("name check: unavailable explains, can be retried, and can be skipped", async ({ page }) => {
  await checkNgn(page, "Offline Tester");
  const outcome = page.getByTestId("name-check");
  await expect(outcome.getByRole("heading", { name: "The name could not be checked" })).toBeVisible();
  await expect(outcome.locator(".notice")).toHaveAttribute("data-tone", "neutral");
  await expect(outcome).toContainText("This does not mean the details are wrong.");
  await expectNoA11yViolations(page);

  await page.getByRole("button", { name: "Check again" }).click();
  await expect(outcome.getByText("Checking the name against the account.")).toBeVisible();
  await expect(outcome.getByRole("heading", { name: "The name could not be checked" })).toBeVisible();

  await page.getByRole("button", { name: "Save without checking" }).click();
  await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
});

test("from the send flow: add a recipient and return with them chosen", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/send?amount=50");
  await expect(page.getByRole("heading", { name: "Who are you sending to?" })).toBeFocused();
  await expectNoA11yViolations(page);
  await page.getByRole("link", { name: "Add recipient" }).click();

  await expect(page).toHaveURL(/\/recipients\/new\?return=send&amount=50&source=GBP$/);
  await page.getByRole("button", { name: /US dollar/ }).click();
  await page.getByLabel(NAME).fill("Ike Tester");
  await page.getByLabel("Routing number").fill("000000000");
  await page.getByLabel("Account number").fill("000000004321");
  // USD has no name check, so Details saves.
  await page.getByRole("button", { name: "Save recipient" }).click();

  // No Done step here: saving goes straight back to the send flow on the Amount step.
  await expect(page).toHaveURL(/\/send\?recipient=rcp_\d+&amount=50&source=GBP$/);
  await expect(page.getByRole("heading", { name: "How much are you sending?" })).toBeFocused();
  await expect(page.getByLabel("You send", { exact: true })).toHaveValue("50");
  await expect(page.getByLabel("Ike Tester gets", { exact: true })).toHaveValue("62.84");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
  expect(errors).toEqual([]);
});

test("from the send flow: closing the add recipient flow returns to send", async ({ page }) => {
  await page.goto("/send");
  await page.getByRole("link", { name: "Add recipient" }).click();
  await expect(page.getByRole("heading", { name: "Which currency will they receive?" })).toBeFocused();
  await page.getByRole("link", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/send\?source=GBP$/);
  await expect(page.getByRole("heading", { name: "Who are you sending to?" })).toBeVisible();
});

test("add recipient flow fits a 390px screen at every step", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/recipients");
  await expect(page.getByRole("link", { name: "Add recipient" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await checkNgn(page, "Wrong Tester With A Very Long Name To Wrap");
  await expect(page.getByRole("heading", { name: "The name does not match" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await expectNoA11yViolations(page);
  await page.getByRole("button", { name: "Go back and edit" }).click();
  await page.getByLabel("Account number").fill("");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("form [role=alert]")).toHaveCount(1);
  await expectNoHorizontalScroll(page);
});
