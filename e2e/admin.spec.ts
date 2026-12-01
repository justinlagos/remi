import type { Page } from "@playwright/test";
import { adminMockDemo } from "../src/lib/api/admin-mock";
import { confirmWithPin, expect, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// The admin desktop view on the mock: sign-in with the authenticator code, an AML review watched
// from the customer's payment to Completed, a conversation's trace, and every screen scanned.

const main = (page: Page) => page.getByRole("main");
const h1 = (page: Page, name: string | RegExp) => main(page).getByRole("heading", { level: 1, name });
const rows = (page: Page) => main(page).locator("table tbody tr");

/** Opens `path`, which sends a signed-out admin to the sign-in, and signs in through the screens. */
async function signInAdmin(page: Page, path = "/admin") {
  await page.goto(path);
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByRole("heading", { name: "Sign in to admin" })).toBeVisible();
  await page.getByLabel("Email address").fill(adminMockDemo.email);
  await page.getByLabel("Password", { exact: true }).fill(adminMockDemo.password);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Enter your authenticator code" })).toBeFocused();
  await page.getByLabel("Authenticator code").fill(adminMockDemo.code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/admin\/login/);
}

test("admin sign-in asks for the authenticator code, refuses a wrong one, and keeps its own session", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/admin/outbox");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Foutbox$/);
  await expect(page.getByRole("heading", { name: "Sign in to admin" })).toBeVisible();
  await expect(page.getByText(`Demo: ${adminMockDemo.email}, password ${adminMockDemo.password}, then the code ${adminMockDemo.code}.`)).toBeVisible();
  await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Email address")).toBeFocused();
  await expect(page.getByText("Error: Enter your email address.")).toBeVisible();

  await page.getByLabel("Email address").fill(adminMockDemo.email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(main(page).getByRole("alert")).toContainText("That email or password is not right.");
  await page.getByLabel("Password", { exact: true }).fill(adminMockDemo.password);
  await page.getByRole("button", { name: "Continue" }).click();

  const code = page.getByRole("heading", { name: "Enter your authenticator code" });
  await expect(code).toBeFocused();
  await expect(page).toHaveURL(/\/admin\/login\?next=/);
  await page.getByLabel("Authenticator code").fill("000000");
  await page.getByRole("button", { name: "Sign in" }).click();
  const alert = main(page).getByRole("alert");
  await expect(alert).toContainText("That code is not right.");
  await expect(alert).toContainText("You have 4 attempts left.");
  await expect(alert).toBeFocused();
  await expect(page.getByLabel("Authenticator code")).toHaveValue("");
  await expectNoA11yViolations(page);

  await page.getByLabel("Authenticator code").fill(adminMockDemo.code);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/outbox$/);
  await expect(h1(page, "Outbox")).toBeVisible();
  const banner = page.getByRole("banner");
  await expect(banner.getByRole("navigation", { name: "Admin" }).getByRole("link")).toHaveText(["Overview", "Users", "Transactions", "Conversations", "Outbox", "Providers"]);
  await expect(banner.getByRole("link", { name: "Outbox" })).toHaveAttribute("aria-current", "page");
  await expect(banner).toContainText("Alex Operator");
  await expect(banner.getByText("Simulated", { exact: true })).toBeVisible();

  // Signing in again is not asked for after a reload: the session is kept for the tab.
  await page.reload();
  await expect(h1(page, "Outbox")).toBeVisible();

  await banner.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in to admin" })).toBeVisible();
  // The customer's session is a separate one, and is still there.
  await page.goto("/transactions");
  await expect(page.getByRole("heading", { name: "Activity", level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test("an AML review: held after the customer pays, approved in admin, completed, balanced and receipted", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await signInAdmin(page, "/admin/providers");
  await expect(h1(page, "Providers")).toBeVisible();
  const aml = page.getByRole("group", { name: "AML screening" });
  await expect(aml.getByRole("radio", { name: "Passes" })).toBeChecked();
  await aml.getByRole("radio", { name: "Held for review" }).check();
  await expect(page.getByText("You have changes that are not saved.")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(/^Saved at \d\d:\d\d:\d\d\. Changes apply to the next call\.$/)).toBeVisible();
  await expect(aml.getByRole("radio", { name: "Held for review" })).toBeChecked();

  // The customer, in the same tab, sends 100 GBP to Ada through the classic screens: above the
  // 100 USD equivalent, so the authenticator code is asked for as well as the PIN.
  await page.goto("/send?recipient=rcp_1&amount=100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).not.toHaveValue("");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How do you want to pay?" })).toBeFocused();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Check and confirm" })).toBeFocused();
  await page.getByRole("button", { name: "Confirm and pay" }).click();
  await confirmWithPin(page, { mfa: true });
  await expect(page.getByRole("region", { name: "Transfer status" })).toContainText("Under review", { timeout: 20_000 });
  const href = await page.locator("a[href^='/transactions/trf_']").first().getAttribute("href");
  const id = href!.split("/").pop()!;

  // Admin finds it under review.
  await page.goto("/admin");
  await expect(h1(page, "Overview")).toBeVisible();
  const review = page.getByRole("region", { name: "Needs review" });
  await expect(review.getByRole("link")).toHaveCount(1);
  await expect(review.getByRole("link")).toContainText(id);
  await page.getByRole("banner").getByRole("link", { name: "Transactions" }).click();
  await expect(h1(page, "Transactions")).toBeVisible();
  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Under review" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Ada Example");
  await expect(rows(page).first()).toContainText("In review");
  await rows(page).first().getByRole("link", { name: id }).click();

  await expect(h1(page, `Transfer ${id}`)).toBeVisible();
  const summary = page.getByRole("region", { name: "Summary" });
  await expect(summary).toContainText("Under review");
  const screening = page.getByRole("region", { name: "AML screening" });
  await expect(screening).toContainText("64 out of 100");
  await expect(screening).toContainText("Amount is higher than this sender usually sends (simulated).");
  await expect(screening.getByRole("heading", { name: "This transfer is waiting for a decision" })).toBeVisible();

  // Block first, then think better of it: Cancel changes nothing.
  await screening.getByRole("button", { name: "Block" }).click();
  const block = page.getByRole("dialog", { name: "Block this transfer?" });
  await expect(block).toContainText("will be refunded to Visa ending 4242");
  await expect(block.getByRole("button", { name: "Cancel" })).toBeFocused();
  await block.getByRole("button", { name: "Cancel" }).click();
  await expect(block).toBeHidden();
  await expect(screening.getByRole("button", { name: "Block" })).toBeFocused();

  await screening.getByRole("button", { name: "Approve" }).click();
  const approve = page.getByRole("dialog", { name: "Approve this transfer?" });
  await expect(approve.getByRole("button", { name: "Cancel" })).toBeFocused();
  await expectNoA11yViolations(page);
  await approve.getByRole("button", { name: "Approve transfer" }).click();
  await expect(approve).toBeHidden();
  await expect(page.getByRole("region", { name: /^Notifications/ }).getByRole("listitem").filter({ hasText: "Transfer approved" })).toBeVisible();
  await expect(screening).toContainText("Approved after a manual review.");
  await expect(screening.getByRole("button", { name: "Approve" })).toHaveCount(0);

  // The screen follows the transfer to Completed.
  await expect(summary.getByText("Completed", { exact: true })).toBeVisible({ timeout: 30_000 });
  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline.locator("tbody tr")).toHaveCount(5);
  await expect(timeline.locator("tbody tr").filter({ hasText: "Done" })).toHaveCount(5);
  const trace = page.getByRole("region", { name: "Provider calls" });
  await expect(trace.locator("tbody tr").filter({ hasText: "payout.webhook" })).toContainText("OK");

  // The journal balances in each currency.
  const journal = page.getByRole("region", { name: "Journal", exact: true });
  const totals = journal.locator("tfoot tr");
  await expect(totals).toHaveCount(2);
  await expect(totals.filter({ hasText: "Total GBP" })).toContainText("Balanced");
  await expect(totals.filter({ hasText: "Total NGN" })).toContainText("Balanced");
  await expect(journal.locator("tfoot tr[data-balanced='false']")).toHaveCount(0);
  await expect(journal.locator("tbody tr").filter({ hasText: "Payout to Ada Example" })).toHaveCount(2);

  // Replaying the payout webhook is recorded and changes nothing.
  const callsBefore = await trace.locator("tbody tr").count();
  await trace.getByRole("button", { name: "Replay webhook" }).click();
  await expect(trace.getByRole("status")).toContainText("It had already been processed, so nothing changed.");
  await expect(trace.locator("tbody tr")).toHaveCount(callsBefore + 1);
  await expect(trace.locator("tbody tr").last()).toContainText("webhook.replay");
  await expect(summary.getByText("Completed", { exact: true })).toBeVisible();
  await expect(totals.filter({ hasText: "Balanced" })).toHaveCount(2);
  await expectNoA11yViolations(page);

  // The sender's receipt is in the outbox, linked to the transfer.
  await page.getByRole("banner").getByRole("link", { name: "Outbox" }).click();
  await expect(h1(page, "Outbox")).toBeVisible();
  const sent = rows(page).filter({ has: page.getByRole("link", { name: id }) });
  await expect(sent).toHaveCount(2);
  const receipt = sent.filter({ hasText: /Your receipt RB-\d{4}-\d{6}/ });
  await expect(receipt).toContainText("sample.user@example.com");
  await expect(receipt).toContainText("You sent 100.00 GBP to Ada Example.");
  await expect(sent.filter({ hasText: "Text message" })).toContainText("Tola Sample sent you");
  expect(errors).toEqual([]);
});

test("a conversation shows the transcript, short card summaries and each Remi turn's trace", async ({ page }) => {
  const errors = trackErrors(page);
  await signInAdmin(page, "/admin/conversations");
  await expect(h1(page, "Conversations")).toBeVisible();
  await page.getByLabel("Search").fill("school");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Tola Sample");
  await page.getByLabel("Search").fill("nothing says this");
  await expect(main(page).getByText("Nothing matches")).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole("link", { name: "Send £120 to Ada for school fees" }).click();

  await expect(h1(page, "Send £120 to Ada for school fees")).toBeVisible();
  await expect(main(page)).toContainText("With Tola Sample. 3 messages.");
  const messages = main(page).getByRole("article");
  await expect(messages).toHaveCount(3);
  await expect(messages.nth(0)).toContainText("Send £120 to Ada for school fees");
  // Cards are summaries: their type and the ids they name, with the platform's own figures.
  await expect(messages.nth(1).getByRole("listitem")).toContainText("Payment slip");
  await expect(messages.nth(1).getByRole("listitem")).toContainText("int_1");
  await expect(messages.nth(1).getByRole("listitem")).toContainText("Confirmed with a matching hash.");
  const timelineCard = messages.nth(2).getByRole("listitem").filter({ hasText: "Status timeline" });
  await expect(timelineCard).toContainText(/Completed\. 120\.00 GBP sent, [\d,.]+ NGN to Ada Example\./);
  await expect(messages.nth(2).getByRole("listitem").filter({ hasText: "Receipt" }).getByRole("link", { name: "trf_1" })).toBeVisible();

  const traces = main(page).getByRole("region", { name: "Trace" });
  await expect(traces).toHaveCount(2);
  const first = traces.nth(0);
  await expect(first).toContainText("remi-demo-1");
  await expect(first).toContainText("420 ms");
  await expect(first).toContainText("1,840 ms");
  await expect(first).toContainText("1,260 in, 96 out");
  await expect(first).toContainText("0.0041 USD");
  await expect(first).toContainText("No payment was confirmed in this turn.");
  const tool = first.locator("details").filter({ hasText: "create_payment_intent" });
  await expect(tool.locator("pre").first()).toBeHidden();
  await tool.locator("summary").click();
  await expect(tool.locator("pre").first()).toContainText('"sourceAmount": 120');
  await expect(tool.locator("pre").last()).toContainText('"intentId": "int_1"');

  const second = traces.nth(1);
  await expect(second).toContainText("get_transfer");
  const check = second.locator(".admin-check");
  await expect(check).toHaveAttribute("data-match", "true");
  await expect(check).toContainText("Match");
  await expect(check).toContainText("The payment executed is the payment on the slip.");
  await expect(check).toContainText("Hash on the slip");
  await expect(check).toContainText("Hash executed");
  await expectNoA11yViolations(page);

  await timelineCard.getByRole("link", { name: "trf_1" }).click();
  await expect(h1(page, "Transfer trf_1")).toBeVisible();
  expect(errors).toEqual([]);
});

test("users, empty and error states: what is there, nothing that matches, and a transfer that is not found", async ({ page }) => {
  await signInAdmin(page, "/admin/users");
  await expect(h1(page, "Users")).toBeVisible();
  const tola = rows(page).filter({ hasText: "Tola Sample" });
  await expect(tola).toContainText("sample.user@example.com");
  await expect(tola).toContainText("United Kingdom");
  await expect(tola).toContainText("Standard");
  await expect(tola).toContainText("Approved");
  await expect(tola).toContainText(/[\d,.]+ USD/);
  await page.getByLabel("Search").fill("nobody here");
  await expect(main(page).getByText("Nothing matches")).toBeVisible();
  await expectNoA11yViolations(page);

  await page.goto("/admin/transactions?aml=BLOCKED");
  await expect(main(page).getByText("Nothing matches")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "AML" })).toHaveText("Blocked");
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(rows(page)).toHaveCount(10);
  await page.getByRole("combobox", { name: "Channel" }).click();
  await page.getByRole("option", { name: "Remi" }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("trf_1");

  await page.goto("/admin/transactions/trf_missing");
  await expect(main(page).getByRole("alert")).toContainText("Transfer was not found.");
  await expect(main(page).getByRole("button", { name: "Try again" })).toBeVisible();
  await expectNoA11yViolations(page);
});

const SCREENS: Array<[path: string, heading: string]> = [
  ["/admin", "Overview"],
  ["/admin/users", "Users"],
  ["/admin/transactions", "Transactions"],
  ["/admin/transactions/trf_3", "Transfer trf_3"],
  ["/admin/conversations", "Conversations"],
  ["/admin/conversations/thr_1", "Send £120 to Ada for school fees"],
  ["/admin/outbox", "Outbox"],
  ["/admin/providers", "Providers"],
];

test("every admin screen passes an accessibility scan with reduced motion, at 1440 and at 768", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signInAdmin(page);
  for (const width of [1440, 768]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [path, heading] of SCREENS) {
      await page.goto(path);
      await expect(h1(page, heading)).toBeVisible();
      await expect(main(page).locator(".skeleton")).toHaveCount(0);
      // Nothing moves: no transitions or animations are running once the screen is drawn.
      expect(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === "running").length), `${path} at ${width}`).toBe(0);
      await expectNoA11yViolations(page);
      await expectNoHorizontalScroll(page);
    }
  }
  // At 768 the sections are a row across the top, each still a 44 px target.
  const links = page.getByRole("banner").getByRole("navigation").getByRole("link");
  for (const box of await links.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});
