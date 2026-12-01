import type { Page } from "@playwright/test";
import { confirmWithPin, demo, expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, settleAnimations, trackErrors } from "./helpers";

// The account area: Activity with this month's total and today's rates, the transfer detail with
// its fees, refund, bank details to copy, Cancel and Send again, the printable receipt and Share,
// recipients (list, view, edit, delete, add GHS mobile money) and the notification centre.

/** One label and value line, found by its exact label. */
const row = (page: Page, label: string) => page.locator(".row").filter({ has: page.getByText(label, { exact: true }) });
const recipientRows = (page: Page) => page.locator("main a.list-item");
const toast = (page: Page, text: string) => page.getByRole("region", { name: /Notifications/ }).getByRole("listitem").filter({ hasText: text });

/** Pays Ada by bank transfer through the send flow and opens the transfer in Activity. */
async function openUnpaidTransfer(page: Page) {
  await page.goto("/send?recipient=rcp_1&amount=25");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("49,180.00");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /Bank transfer/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Confirm and pay" }).click();
  await confirmWithPin(page);
  await page.getByRole("link", { name: "View in Activity" }).click();
  await expect(page.getByRole("heading", { name: "Not paid yet" })).toBeVisible();
}

/** Creates a new account through the screens: no transfers, recipients or notifications yet. */
async function registerNewAccount(page: Page) {
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Nia Tester");
  await page.getByLabel("Email address").fill("nia.tester@example.com");
  await page.getByLabel("Mobile number").fill("+44 7700 900789");
  await page.getByLabel("Country you live in").click();
  await page.getByRole("option", { name: "United Kingdom" }).click();
  await page.getByLabel("Password", { exact: true }).fill("long-enough-1");
  await page.getByRole("checkbox", { name: /I agree to the Terms of use/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  for (let step = 0; step < 2; step++) {
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
    await expect(page.getByLabel("Code")).toHaveValue("");
    await page.getByLabel("Code").fill(demo.code);
    await page.getByRole("button", { name: "Verify", exact: true }).click();
  }
  await expect(page).not.toHaveURL(/\/(register|login)/);
}

test.describe("activity", () => {
  test("this month's total and what is left come from the backend, with today's rates", async ({ page }) => {
    const errors = trackErrors(page);
    // A fixed date, so the month holds a known set of seeded transfers: 120, 300 and 150 GBP in
    // November (the refunded one does not count) at 1.27 USD each, from GET /kyc.
    await page.clock.setFixedTime(new Date("2026-11-20T12:00:00Z"));
    await page.goto("/transactions");
    const month = page.getByRole("region", { name: "This month" });
    await expect(month.getByRole("definition")).toHaveText(["723.90 USD", "19,276.10 USD"]);
    await expect(month.getByRole("term")).toHaveText(["Sent this month", "Left to send this month"]);
    await expect(month).toContainText("Your monthly limit is 20,000.00 USD.");
    await expect(month.getByRole("link", { name: "See your limits" })).toHaveAttribute("href", "/profile/limits");

    const rates = page.getByRole("region", { name: "Today's rates" });
    await expect(rates.getByRole("term")).toHaveText(["GBP to NGN", "USD to NGN", "GBP to GHS", "GBP to USD"]);
    await expect(rates.getByRole("definition")).toHaveText(["1 GBP = 2,000 NGN", "1 USD = 1,575 NGN", "1 GBP = 19.4 GHS", "1 GBP = 1.27 USD"]);
    await expect(rates).toContainText(/Indicative, at \d\d:\d\d\. The rate you pay is the one on your payment slip\./);

    // The history keeps its search, filter and paging, under its own heading.
    await expect(page.getByRole("heading", { name: "Transfers", level: 2 })).toBeVisible();
    await expect(page.locator("main ul a.list-item")).toHaveCount(5);
    // A transfer made in a conversation with Remi says so.
    await expect(page.locator("main ul a.list-item").first()).toContainText("With Remi");
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("the Refunded filter shows each refund: how much and where it went", async ({ page }) => {
    await page.goto("/transactions");
    await expect(page.locator("main ul a.list-item")).toHaveCount(5);
    await page.getByRole("radiogroup", { name: "Status" }).getByRole("radio", { name: "Refunded" }).click();
    const rows = page.locator("main ul a.list-item");
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText("Chidi Sample");
    await expect(rows.first().locator(".status")).toHaveText("Refunded");
    await expect(rows.first().locator(".acct-row__refund")).toHaveText("Refunded 80.00 GBP to Visa ending 4242");
    await expect(rows.first().locator(".acct-row__refund")).toHaveAttribute("data-refund", "COMPLETED");
    await expectNoA11yViolations(page);

    await page.getByRole("radio", { name: "Needs attention" }).click();
    await expect(page.getByText("Nothing matches that search.")).toBeVisible();
    await page.getByRole("radio", { name: "Completed" }).click();
    await expect(rows).toHaveCount(5);
    await expect(rows.locator(".acct-row__refund")).toHaveCount(0);
  });
});

test.describe("a new account", () => {
  test.use({ signedIn: false });

  test("Activity, Recipients and Notifications show their empty states with the next step", async ({ page }) => {
    await registerNewAccount(page);
    await page.goto("/transactions");
    await expect(page.getByText("No transactions yet.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Send money" }).last()).toHaveAttribute("href", "/send");
    const month = page.getByRole("region", { name: "This month" });
    await expect(month.getByRole("definition")).toHaveText(["0.00 USD", "1,000.00 USD"]);
    await expect(month).toContainText("Your monthly limit is 1,000.00 USD.");
    await expectNoA11yViolations(page);

    await page.goto("/recipients");
    await expect(page.getByText("You have no recipients yet.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Add recipient" }).last()).toHaveAttribute("href", "/recipients/new");

    await page.goto("/notifications");
    await expect(page.getByText("No notifications yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
    await expectNoA11yViolations(page);
  });
});

test.describe("transfer detail", () => {
  test("a refunded transfer shows every fee, the charge, the refund and what to do next", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/transactions/trf_3");
    await expect(page.locator(".figure-head .status")).toHaveText("Refunded");
    await expect(row(page, "You sent")).toContainText("80.00 GBP");
    await expect(row(page, "Variable fee")).toContainText("0.36 GBP");
    await expect(row(page, "Fixed fee")).toContainText("0.30 GBP");
    await expect(row(page, "Total fees")).toContainText("0.66 GBP");
    await expect(row(page, "Rate")).toContainText("1 GBP = 2,000 NGN");
    await expect(row(page, "Chidi Sample gets")).toContainText("158,680.00 NGN");
    await expect(row(page, "To")).toContainText("Test Bank ending 7730 · NGN");
    await expect(row(page, "Received by")).toContainText("Bank account");
    await expect(row(page, "Charged to Visa ending 4242")).toContainText("80.00 GBP");
    await expect(row(page, "Refund")).toContainText("80.00 GBP to Visa ending 4242");
    await expect(row(page, "Refund")).toContainText("Complete");
    await expect(row(page, "Sent through")).toContainText("The Send money screens");
    await expect(row(page, "Transfer ID")).toContainText("trf_3");

    // The issue in plain words, with the next step, and the refund, on the live timeline.
    const timeline = page.getByRole("region", { name: "Transfer status" });
    await expect(timeline.getByRole("heading", { name: "Your transfer was stopped" })).toBeVisible();
    await expect(timeline).toContainText("The recipient's bank could not accept this payment, so we are refunding your payment.");
    await expect(timeline).toContainText("Check the recipient's details, then send again.");
    await expect(timeline).toContainText("80.00 GBP has been refunded to Visa ending 4242.");
    // Bank details are only shown while a bank transfer is awaited.
    await expect(page.getByText("Pay by bank transfer")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Cancel transfer" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Send again" })).toBeVisible();
    await expect(page.getByRole("link", { name: "View receipt" })).toHaveAttribute("href", "/transactions/trf_3/receipt");
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("a transfer made with Remi says so", async ({ page }) => {
    await page.goto("/transactions/trf_1");
    await expect(row(page, "Sent through")).toContainText("A conversation with Remi");
    await expect(page.locator(".detail-hero__meta")).toContainText("With Remi");
    await expect(row(page, "Reference")).toContainText("School fees");
  });

  test.describe("waiting for a bank transfer", () => {
    test.use({ controls: { bankTransfer: "NEVER" } });

    test("shows the details to pay to with copy buttons, and can be cancelled", async ({ page, context }) => {
      const errors = trackErrors(page);
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await openUnpaidTransfer(page);
      await expect(page.locator(".figure-head .status")).toHaveText("Waiting for your payment");
      const pay = page.getByRole("region", { name: "Not paid yet" });
      await expect(pay).toContainText("Use the reference exactly as shown");
      await expect(row(page, "Payee")).toContainText("Remi Boost (Simulated)");
      await expect(row(page, "Sort code")).toContainText("00-99-42");
      await expect(row(page, "Account number")).toContainText("40418822");
      await expect(row(page, "Amount")).toContainText("25.00 GBP");
      const reference = (await row(page, "Reference").locator(".row__value").textContent())!;
      expect(reference).toMatch(/^RB-[0-9A-Z]{5}$/);
      // The timeline does not repeat them.
      await expect(page.getByRole("region", { name: "Transfer status" }).getByText("Sort code")).toHaveCount(0);

      for (const [label, name, copied] of [
        ["Sort code", "Copy sort code", "00-99-42"], ["Reference", "Copy reference", reference], ["Amount", "Copy amount", "25.00"],
      ] as const) {
        const button = row(page, label).getByRole("button", { name });
        const box = (await button.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        await button.click();
        await expect(toast(page, `${label} copied`)).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(copied);
      }
      await expectNoA11yViolations(page);

      await page.getByRole("button", { name: "Cancel transfer" }).click();
      const dialog = page.getByRole("dialog", { name: "Cancel this transfer?" });
      await expect(dialog.getByRole("button", { name: "Do not cancel" })).toBeFocused();
      await expectNoA11yViolations(page);
      await dialog.getByRole("button", { name: "Cancel transfer" }).click();
      await expect(dialog).toBeHidden();
      await expect(toast(page, "Transfer cancelled")).toBeVisible();
      await expect(page.locator(".figure-head .status")).toHaveText("Cancelled");
      await expect(page.getByRole("heading", { name: "Not paid yet" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Copy sort code" })).toHaveCount(0);
      // Once it has ended it can be sent again.
      await expect(page.getByRole("button", { name: "Send again" })).toBeVisible();
      expect(errors).toEqual([]);
    });
  });

  test("Send again makes a new payment slip and opens it on Review in the send flow", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/transactions/trf_1");
    await page.getByRole("button", { name: "Send again" }).click();
    await expect(page).toHaveURL(/\/send\?intent=int_\d+$/);
    await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
    const slip = page.getByRole("article", { name: "Payment slip" });
    await expect(slip).toContainText("Ada Example gets");
    await expect(slip).toContainText("238,320.00 NGN");
    await expect(row(page, "Pay with")).toContainText("Visa ending 4242");
    await expect(row(page, "Reference")).toContainText("School fees");
    await expect(page.locator(".stepper li[aria-current=step]")).toHaveText("Review");
    await expectNoA11yViolations(page);
    // 120 GBP is above the 100 USD equivalent, so the authenticator code is asked for too.
    await page.getByRole("button", { name: "Confirm and pay" }).click();
    await confirmWithPin(page, { mfa: true });
    await expect(page.getByRole("heading", { name: "Sending to Ada Example" })).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("a missing transfer and a missing receipt say so and offer a retry", async ({ page }) => {
    await page.goto("/transactions/nope/receipt");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Transfer was not found.");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await page.goto("/recipients/nope");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Recipient was not found.");
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("receipt", () => {
  test("prints the receipt alone: no shell, no header, no buttons", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/transactions/trf_1/receipt");
    const receipt = page.getByRole("article", { name: /^Receipt RB-\d{4}-\d{6}$/ });
    await expect(receipt).toBeVisible();
    await expect(receipt.getByText("Simulated", { exact: true })).toBeVisible();
    await expect(receipt).toContainText("Simulated payment: this receipt is from a demo, and no real money moved.");
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    // The mock has no PDF, so there is no download.
    await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
    await expectNoA11yViolations(page);

    await page.emulateMedia({ media: "print" });
    await settleAnimations(page);
    for (const hidden of [".sidebar", ".topbar", ".bottom-nav", ".page-header", ".acct-receipt-actions"]) {
      await expect(page.locator(hidden)).toBeHidden();
    }
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(receipt).toMatchAriaSnapshot(`
      - article:
        - img "Remi"
        - text: Simulated
        - heading /Receipt RB-\\d{4}-\\d{6}/ [level=2]
        - paragraph: Ada Example gets
        - paragraph: 238,320.00 NGN
        - text: Completed
        - term: Receipt number
        - definition: /RB-\\d{4}-\\d{6}/
        - term: Issued
        - definition
        - term: From
        - definition: Tola Sample
        - term: To
        - definition: Ada Example
        - term: Account
        - definition: Sample Bank ending 4821 · NGN
        - term: Received by
        - definition: Bank account
        - term: You sent
        - definition: 120.00 GBP
        - term: Fees
        - definition: 0.84 GBP
        - term: Rate
        - definition: 1 GBP = 2,000 NGN
        - term: Ada Example gets
        - definition: 238,320.00 NGN
        - term: Charged to Visa ending 4242
        - definition: 120.00 GBP
        - paragraph: "Simulated payment: this receipt is from a demo, and no real money moved."
    `);
    await page.emulateMedia({ media: "screen" });
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Share copies the link where the Web Share API is missing", async ({ page, context, baseURL }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "share", { value: undefined, configurable: true });
      Object.defineProperty(Navigator.prototype, "canShare", { value: undefined, configurable: true });
    });
    await page.goto("/transactions/trf_1/receipt");
    await page.getByRole("button", { name: "Share" }).click();
    await expect(toast(page, "Link to this receipt copied")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${baseURL}/transactions/trf_1/receipt`);
  });

  test("Share hands the link to the Web Share API where there is one", async ({ page, baseURL }) => {
    await page.addInitScript(() => {
      const shared: ShareData[] = [];
      (window as unknown as { shared: ShareData[] }).shared = shared;
      Object.defineProperty(Navigator.prototype, "share", { value: (data: ShareData) => { shared.push(data); return Promise.resolve(); }, configurable: true });
      Object.defineProperty(Navigator.prototype, "canShare", { value: () => true, configurable: true });
    });
    await page.goto("/transactions/trf_1/receipt");
    await page.getByRole("button", { name: "Share" }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared.length)).toBe(1);
    const [data] = await page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
    expect(data!.url).toBe(`${baseURL}/transactions/trf_1/receipt`);
    expect(data!.title).toMatch(/^Remi receipt RB-\d{4}-\d{6}$/);
    expect(data!.text).toMatch(/for a transfer to Ada Example\.$/);
    await expect(toast(page, "Link to this receipt copied")).toHaveCount(0);
  });
});

test.describe("recipients", () => {
  test("the list shows the account, how they receive money, the nickname and the name check", async ({ page }) => {
    await page.goto("/recipients");
    await expect(recipientRows(page)).toHaveCount(6);
    const kofi = recipientRows(page).filter({ hasText: "Kofi Demo" });
    await expect(kofi).toContainText("MTN Mobile Money ending 5521 · GHS");
    await expect(kofi.locator(".acct-tag")).toHaveText(["Mobile money"]);
    await expect(kofi).toContainText("Name checked");
    const bisi = recipientRows(page).filter({ hasText: "Bisi Example" });
    await expect(bisi.locator(".acct-tag")).toHaveText(["Bank account", "Mum"]);
    // Esi's account name was never checked: no mark.
    const esi = recipientRows(page).filter({ hasText: "Esi Placeholder" });
    await expect(esi).not.toContainText("Name checked");
    await expect(recipientRows(page).filter({ hasText: "Michael Example" })).toContainText("Example Bank ending 9989 · USD");
    await expectNoA11yViolations(page);

    // Each row has its own Send.
    await page.getByRole("link", { name: "Send money to Michael Example" }).click();
    await expect(page.getByLabel("Michael Example gets", { exact: true })).toBeVisible();
  });

  test("a recipient is viewed and edited, with the account name checked before saving", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/recipients");
    await page.getByRole("link", { name: /^Ada Example/ }).click();
    await expect(page).toHaveURL(/\/recipients\/rcp_1$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ada Example");
    await expect(row(page, "Currency")).toContainText("Nigerian naira (NGN)");
    await expect(row(page, "Receives money by")).toContainText("Bank account");
    await expect(row(page, "Bank")).toContainText("Sample Bank");
    await expect(row(page, "Account number")).toContainText("Ending 4821");
    await expect(row(page, "Account name")).toContainText("Name checked");
    await expect(page.getByRole("main").getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/send?recipient=rcp_1");
    await expectNoA11yViolations(page);

    await page.getByRole("button", { name: "Edit details" }).click();
    await expect(page.getByRole("heading", { name: "Edit details" })).toBeFocused();
    await expect(page.getByLabel("Account holder's full name")).toHaveValue("Ada Example");
    // The saved bank is chosen; the account number, shown only in part, is asked for again.
    await expect(page.getByLabel("Bank", { exact: true })).toHaveText("Sample Bank");
    await expect(page.getByText("The saved account ends in 4821.")).toBeVisible();
    await page.getByLabel("Nickname").fill("Sis");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("form [role=alert]")).toHaveText(["Error: Account number is required"]);
    await expect(page.getByLabel("Account number")).toBeFocused();
    await expectNoA11yViolations(page);
    await page.getByLabel("Account number").fill("0000004821");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Check the account name" })).toBeFocused();
    await expect(row(page, "Nickname")).toContainText("Sis");
    await expect(page.getByTestId("name-check").getByRole("heading", { name: "The name matches" })).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Save changes" }).click();

    await expect(toast(page, "Changes saved")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(row(page, "Nickname")).toContainText("Sis");
    await page.getByRole("link", { name: "Back" }).click();
    await expect(recipientRows(page).filter({ hasText: "Ada Example" }).locator(".acct-tag")).toHaveText(["Bank account", "Sis"]);
    expect(errors).toEqual([]);
  });

  test("a USD recipient is saved straight away, with no name check", async ({ page }) => {
    await page.goto("/recipients/rcp_4");
    await page.getByRole("button", { name: "Edit details" }).click();
    await page.getByLabel("Routing number").fill("000000000");
    await page.getByLabel("Account number").fill("00909989");
    await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);
    await page.getByLabel("Account holder's full name").fill("Michael Q Example");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(toast(page, "Changes saved")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Michael Q Example");
    // Without a check the name is no longer marked as checked.
    await expect(row(page, "Account name")).toContainText("Not checked");
    // Cancel leaves the saved details as they are.
    await page.getByRole("button", { name: "Edit details" }).click();
    await page.getByLabel("Account holder's full name").fill("Someone Else");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Michael Q Example");
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  });

  test("a recipient is deleted after a confirmation", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/recipients/rcp_2");
    const open = page.getByRole("button", { name: "Delete recipient" });
    await open.click();
    const dialog = page.getByRole("dialog", { name: "Delete Chidi Sample?" });
    await expect(dialog).toHaveAccessibleDescription(/Transfers you have already sent to them stay in your Activity\./);
    await expect(dialog.getByRole("button", { name: "Keep recipient" })).toBeFocused();
    await expectNoA11yViolations(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();

    await open.click();
    await dialog.getByRole("button", { name: "Delete recipient" }).click();
    await expect(page).toHaveURL(/\/recipients$/);
    await expect(toast(page, "Chidi Sample was deleted")).toBeVisible();
    await expect(recipientRows(page)).toHaveCount(5);
    await expect(recipientRows(page).filter({ hasText: "Chidi Sample" })).toHaveCount(0);
    // Their transfers stay in Activity.
    await page.goto("/transactions/trf_3");
    await expect(page.getByRole("heading", { name: "Chidi Sample" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("on a phone the delete confirmation is a bottom sheet", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/recipients/rcp_2");
    await page.getByRole("button", { name: "Delete recipient" }).click();
    const sheet = page.getByRole("dialog", { name: "Delete Chidi Sample?" });
    await expect(sheet).toHaveAttribute("data-side", "bottom");
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
  });

  test("add a GHS recipient who receives by mobile money, with a nickname", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/recipients");
    await page.getByRole("link", { name: "Add recipient" }).click();
    await page.getByRole("button", { name: /Ghanaian cedi/ }).click();
    await expect(page.getByRole("heading", { name: "Recipient details" })).toBeFocused();
    await page.getByRole("radiogroup", { name: "How they receive money" }).getByRole("radio", { name: "Mobile money" }).click();
    await expect(page.getByText("Their GHS mobile money account, as their network has it.")).toBeVisible();
    await page.getByLabel("Account holder's full name").fill("Ama Tester");
    await page.getByLabel("Nickname").fill("Aunty");
    await page.getByLabel("Mobile money network").click();
    await page.getByRole("option", { name: "MTN Mobile Money" }).click();
    // The backend's rule for the number: 10 digits, starting with 0.
    await page.getByLabel("Mobile money number").fill("2412345678");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator("form [role=alert]")).toHaveText(["Error: Mobile money number is not in the right format. Example: 0240000000"]);
    await page.getByLabel("Mobile money number").fill("0241234567");
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { name: "Check the account name" })).toBeFocused();
    await expect(row(page, "Receives money by")).toContainText("Mobile money");
    await expect(row(page, "Nickname")).toContainText("Aunty");
    await expect(row(page, "Mobile money network")).toContainText("MTN Mobile Money");
    await page.getByRole("button", { name: "Save recipient" }).click();

    await expect(page.getByRole("heading", { name: "Recipient added" })).toBeFocused();
    await expect(page.getByText("MTN Mobile Money ending 4567 · GHS")).toBeVisible();
    await expect(page.locator(".acct-tags").first()).toContainText("Mobile money");
    await expect(page.locator(".acct-tags").first()).toContainText("Aunty");
    await expect(page.locator(".acct-tags").first()).toContainText("Name checked");
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: "Back to recipients" }).click();
    const first = recipientRows(page).first();
    await expect(first).toContainText("Ama Tester");
    await expect(first.locator(".acct-tag")).toHaveText(["Mobile money", "Aunty"]);
    expect(errors).toEqual([]);
  });
});

test.describe("notifications", () => {
  test("kinds have their own icons, links open, and a new one is marked read once seen", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/notifications");
    const items = page.locator("main li.acct-notice");
    await expect(items.first()).toContainText("Transfer complete");
    await expect(items.first()).toContainText("New");
    await expect(items.filter({ hasText: "New" })).toHaveCount(1);
    // Each kind is named for screen readers and drawn in its own shape.
    await expect(items.filter({ hasText: "Your identity is verified" }).locator(".acct-kind")).toHaveText("Identity");
    await expect(items.filter({ hasText: "Authenticator app turned on" }).locator(".acct-kind")).toHaveText("Security");
    await expect(items.first().locator(".acct-kind")).toHaveText("Transfer");
    await expect(items.first().getByRole("link")).toHaveAttribute("href", "/transactions/trf_1");
    await expectNoA11yViolations(page);

    // It was on screen, so it is read now: the next visit shows nothing new.
    await expect(async () => {
      await page.reload();
      await expect(items.first()).toContainText("Transfer complete");
      await expect(items.filter({ hasText: "New" })).toHaveCount(0, { timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);

    await items.first().getByRole("link").click();
    await expect(page).toHaveURL(/\/transactions\/trf_1$/);
    expect(errors).toEqual([]);
  });

  test("Mark all as read clears the marks and says so, and keeps focus", async ({ page }) => {
    await page.goto("/notifications");
    const items = page.locator("main li.acct-notice");
    await expect(items.filter({ hasText: "New" })).toHaveCount(1);
    const button = page.getByRole("button", { name: "Mark all as read" });
    await button.click();
    await expect(items.filter({ hasText: "New" })).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "All notifications are marked as read." })).toHaveCount(1);
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expectNoA11yViolations(page);
    await page.reload();
    await expect(items.first()).toContainText("Transfer complete");
    await expect(items.filter({ hasText: "New" })).toHaveCount(0);
  });

  test.describe("after a transfer is refunded", () => {
    test.use({ controls: { payout: "FAIL", stepSeconds: 0.25 } });

    test("its notices arrive as new and link to the transfer", async ({ page }) => {
      await page.goto("/send?recipient=rcp_1&amount=50");
      await expect(page.getByLabel("Ada Example gets", { exact: true })).not.toHaveValue("");
      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByRole("button", { name: "Confirm and pay" }).click();
      await confirmWithPin(page);
      await expect(page.getByRole("region", { name: "Transfer status" }).locator(".pay-timeline__refund")).toHaveAttribute("data-refund", "COMPLETED", { timeout: 10_000 });
      await page.goto("/notifications");
      const items = page.locator("main li.acct-notice");
      await expect(items.filter({ hasText: "New" })).toHaveCount(3);
      await expect(items.nth(0)).toContainText("Refund complete");
      await expect(items.nth(0)).toContainText("50.00 GBP has been refunded to Visa ending 4242.");
      await expect(items.nth(1)).toContainText("Your payment is being refunded");
      await expect(items.nth(0).getByRole("link")).toHaveAttribute("href", /^\/transactions\/trf_\d+$/);
    });
  });
});

// Every screen, scanned with reduced motion: nothing moves and axe finds nothing.
test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  const SCREENS: Array<{ path: string; ready: string; then?: (page: Page) => Promise<void> }> = [
    { path: "/transactions", ready: "Today's rates" },
    { path: "/transactions/trf_1", ready: "Transfer status" },
    { path: "/transactions/trf_3", ready: "Your transfer was stopped" },
    { path: "/transactions/trf_1/receipt", ready: "Receipt number" },
    { path: "/recipients", ready: "Kofi Demo" },
    { path: "/recipients/rcp_5", ready: "Receives money by" },
    { path: "/recipients/rcp_5", ready: "Receives money by", then: async (page) => {
      await page.getByRole("button", { name: "Edit details" }).click();
      await expect(page.getByLabel("Mobile money number")).toBeVisible();
    } },
    { path: "/recipients/new", ready: "Which currency will they receive?" },
    { path: "/notifications", ready: "Transfer complete" },
  ];
  for (const { path, ready, then } of SCREENS) {
    test(`${path}${then ? " (editing)" : ""} passes an accessibility scan`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByText(ready, { exact: true }).first()).toBeVisible();
      await then?.(page);
      await settleAnimations(page);
      const running = await page.evaluate(() => document.getAnimations().filter((animation) =>
        animation.playState === "running" && animation.effect?.getComputedTiming().iterations !== Infinity).length);
      expect(running).toBe(0);
      await expectNoA11yViolations(page);
    });
  }
});

for (const width of [320, 390]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: true, isMobile: true });

    for (const { path, ready } of [
      { path: "/transactions", ready: "Today's rates" },
      { path: "/transactions/trf_1", ready: "Transfer status" },
      { path: "/transactions/trf_3", ready: "Your transfer was stopped" },
      { path: "/transactions/trf_1/receipt", ready: "Receipt number" },
      { path: "/recipients", ready: "Kofi Demo" },
      { path: "/recipients/rcp_5", ready: "Receives money by" },
      { path: "/notifications", ready: "Transfer complete" },
    ]) {
      test(`${path} does not scroll sideways`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByText(ready, { exact: true }).first()).toBeVisible();
        await settleAnimations(page);
        await expectNoHorizontalScroll(page);
        // Calm type on phones: screen titles 24 px, figures no larger than 32 px.
        expect(await page.locator("h1").evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBe(24);
        for (const figure of await page.locator(".acct-figure").all()) {
          expect(await figure.evaluate((element) => parseFloat(getComputedStyle(element).fontSize))).toBeLessThanOrEqual(32);
        }
      });
    }

    test("editing a recipient does not scroll sideways", async ({ page }) => {
      await page.goto("/recipients/rcp_5");
      await page.getByRole("button", { name: "Edit details" }).click();
      await expect(page.getByLabel("Mobile money number")).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  });
}
