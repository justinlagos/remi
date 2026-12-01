import { test as base, expect, type Page } from "@playwright/test";
import type { ProviderControls } from "../src/lib/api/admin";
import { MOCK_CONTROLS_KEY, MOCK_INTENT_TTL_KEY, MOCK_SESSION_KEY, mockDemo } from "../src/lib/api/mock";

export { expect };
export const demo = mockDemo;

type Options = {
  /**
   * Start each test already signed in to the mock backend (the default), the way a saved
   * session would. Set to false with `test.use({ signedIn: false })` to start signed out.
   */
  signedIn: boolean;
  /**
   * Provider controls for the mock's simulated rails, applied once when the tab's store first
   * loads, for example `test.use({ controls: { bankTransfer: "NEVER" } })`.
   */
  controls: Partial<ProviderControls> | null;
};

/** How long a payment slip holds its quote in e2e tests, unless a test sets its own. */
const SLIP_HOLD_MS = 10 * 60_000;

/**
 * Use this `test` instead of the one from @playwright/test. Every screen outside (auth)
 * needs a session, and the mock keeps its signed-in flag in sessionStorage, which
 * Playwright's storageState does not cover. Payment slips hold their quote for 10 minutes
 * here (30 seconds in the demo), so a slow run never meets an expired slip by accident.
 */
export const test = base.extend<Options>({
  signedIn: [true, { option: true }],
  controls: [null, { option: true }],
  page: async ({ page, signedIn, controls }, run) => {
    // Seeds once per tab, so a later log out in the same test is not undone.
    await page.addInitScript(({ sessionKey, ttlKey, controlsKey, signedIn, controls, hold }) => {
      if (window.sessionStorage.getItem("remi.e2e.seeded")) return;
      window.sessionStorage.setItem("remi.e2e.seeded", "1");
      if (signedIn) window.sessionStorage.setItem(sessionKey, "1");
      window.sessionStorage.setItem(ttlKey, String(hold));
      if (controls) window.sessionStorage.setItem(controlsKey, JSON.stringify(controls));
    }, { sessionKey: MOCK_SESSION_KEY, ttlKey: MOCK_INTENT_TTL_KEY, controlsKey: MOCK_CONTROLS_KEY, signedIn, controls, hold: SLIP_HOLD_MS });
    await run(page);
  },
});

/** Signs in through the screens: email and demo password, then the demo code. */
export async function signIn(page: Page, email = "tester@example.com") {
  // Wait for the login form itself: the register screen has fields with the same labels,
  // so typing during a navigation from there could fill the page that is going away.
  await expect(page.getByRole("heading", { name: "Log in", exact: true })).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(demo.password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
  await page.getByLabel("Code").fill(demo.code);
  await page.getByRole("button", { name: "Verify and log in" }).click();
}

/**
 * Confirms the open payment slip in the confirm sheet: the PIN typed on the keyboard, then the
 * authenticator code when the sheet asks for one.
 */
export async function confirmWithPin(page: Page, options: { mfa?: boolean } = {}) {
  const sheet = page.getByRole("dialog", { name: "Confirm payment" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("group", { name: "PIN pad" })).toBeFocused();
  await page.keyboard.type(demo.pin);
  if (options.mfa) {
    await sheet.getByRole("button", { name: "Continue" }).click();
    await sheet.getByLabel("Authenticator code").fill(demo.code);
  }
  await sheet.getByRole("button", { name: "Confirm payment" }).click();
  await expect(sheet).toBeHidden();
}
