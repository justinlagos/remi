import { test as base, expect, type Page } from "@playwright/test";
import { MOCK_SESSION_KEY, mockDemo } from "../src/lib/api/mock";

export { expect };
export const demo = mockDemo;

type Options = {
  /**
   * Start each test already signed in to the mock backend (the default), the way a saved
   * session would. Set to false with `test.use({ signedIn: false })` to start signed out.
   */
  signedIn: boolean;
};

/**
 * Use this `test` instead of the one from @playwright/test. Every screen outside (auth)
 * needs a session, and the mock keeps its signed-in flag in sessionStorage, which
 * Playwright's storageState does not cover.
 */
export const test = base.extend<Options>({
  signedIn: [true, { option: true }],
  page: async ({ page, signedIn }, run) => {
    if (signedIn) {
      // Seeds the flag once per tab, so a later log out in the same test is not undone.
      await page.addInitScript((key) => {
        if (window.sessionStorage.getItem("remi.e2e.seeded")) return;
        window.sessionStorage.setItem("remi.e2e.seeded", "1");
        window.sessionStorage.setItem(key, "1");
      }, MOCK_SESSION_KEY);
    }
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
