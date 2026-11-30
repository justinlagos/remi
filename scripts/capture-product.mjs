import { chromium, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const stage = process.argv[2];
if (!["before", "after"].includes(stage)) throw new Error("Pass before or after");
const baseURL = process.env.CAPTURE_URL ?? "http://127.0.0.1:3311";
const browser = await chromium.launch({ executablePath: process.env.PW_EXECUTABLE_PATH || undefined });
const routes = {
  landing: "/", pricing: "/pricing", "send-money": "/send-money", security: "/security", help: "/help", about: "/about",
  terms: "/legal/terms", privacy: "/legal/privacy", cookies: "/legal/cookies", complaints: "/legal/complaints",
  brand: "/brand", "brand-print": "/brand/print", home: "/home", transactions: "/transactions",
  recipients: "/recipients", pounds: "/balances/bal_gbp", naira: "/balances/bal_ngn", "transaction-details": "/transactions/act_1",
  "transfer-in-progress": "/transactions/act_3", "transfer-cancelled": "/transactions/act_5",
  "choose-recipient": "/send", "recipient-currency": "/recipients/new", "transaction-missing": "/transactions/missing",
  ...(stage === "after" ? { balances: "/balances" } : {}),
};
async function capture(width, height) {
  const dir = join("docs", "review", stage, String(width));
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width, height }, baseURL, reducedMotion: "reduce" });
  await page.addInitScript(() => sessionStorage.setItem("remi.mock.signedIn", "1"));
  async function photo(name, target = page) {
    await target.evaluate(() => document.fonts.ready);
    await target.screenshot({ path: join(dir, name + ".jpg"), type: "jpeg", quality: 70, animations: "disabled" });
  }
  for (const [name, path] of Object.entries(routes)) {
    await page.goto(path);
    await page.locator("h1").first().waitFor();
    if (!name.startsWith("brand")) await expect(page.locator("main .skeleton").first()).toBeHidden();
    if (name === "landing" || name === "pricing") await expect(page.locator("#quote-get")).toHaveValue("198,500.00");
    await photo(name);
  }
  await page.goto("/send?recipient=rcp_1&amount=100");
  await expect(page.getByLabel("Ada Example gets", { exact: true })).toHaveValue("198,500.00");
  await photo("amount");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Review transfer" }).waitFor();
  await photo("review");
  await page.getByRole("button", { name: "Confirm transfer" }).click();
  await page.getByRole("heading", { name: "Transfer submitted" }).waitFor();
  await photo("submitted");
  await page.getByRole("link", { name: "View activity" }).click();
  await page.getByRole("button", { name: "Cancel transfer" }).waitFor();
  await photo("awaiting-payment");
  await page.getByRole("button", { name: "Cancel transfer" }).click();
  await page.getByRole("dialog").waitFor();
  await photo("cancel-dialog");
  await page.goto("/recipients/new");
  await page.getByRole("button", { name: /British pound/ }).click();
  await page.getByLabel("Sort code").waitFor();
  await photo("recipient-details");
  await page.getByLabel(/Account holder|Full name|Their name|Name on/i).first().fill("Fay Tester");
  await page.getByLabel("Sort code").fill("000000");
  await page.getByLabel("Account number").fill("00001234");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Save recipient" }).waitFor();
  await photo("name-check");
  await page.getByRole("button", { name: "Save recipient" }).click();
  await page.getByRole("heading", { name: "Recipient added" }).waitFor();
  await photo("recipient-added");
  await page.close();
  const visitor = await browser.newPage({ baseURL, viewport: { width, height }, reducedMotion: "reduce" });
  await visitor.goto("/register");
  await photo("register", visitor);
  await visitor.goto("/login");
  await visitor.getByLabel("Email address").fill("visitor@example.test");
  await visitor.getByLabel("Password", { exact: true }).fill("demo-password");
  await photo("login", visitor);
  await visitor.getByRole("button", { name: "Log in", exact: true }).click();
  await visitor.getByLabel("Code", { exact: true }).waitFor();
  await photo("code", visitor);
  await visitor.close();
}
try {
  await Promise.all([[390, 844], [840, 900], [1440, 900]].map(([width, height]) => capture(width, height)));
} finally {
  await browser.close();
}
