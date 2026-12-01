import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { MOCK_SESSION_KEY } from "../src/lib/api/mock";
import { demo, expect, signIn, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

// Onboarding after sign-up: the transaction PIN, the authenticator app with its recovery codes,
// the KYC tiers, the document and selfie (simulated), the result, and Meet Remi. Also the routing
// after sign-in, `?return=` from other screens, and the phone layout.

/** A 1 by 1 pixel PNG, standing in for a camera photo. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
const photo = (name: string) => ({ name, mimeType: "image/png", buffer: PNG });
const RECOVERY_CODES = ["RB4K-7Q2M", "RB9X-3W5T", "RB2P-8N6C", "RB7H-4J9D", "RB5V-2L3F", "RB8T-6R2G", "RB3M-9K7B", "RB6W-5Z4N"];
const EMAIL = "new.person@example.com";

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true, level: 1 });
const padDots = (page: Page) => page.locator(".pin-pad__dot[data-filled]");

/** Creates an account through the screens: details, the email code, then the phone code. Lands on the PIN step. */
async function signUp(page: Page) {
  await page.goto("/register");
  await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Email address").fill(EMAIL);
  await page.getByLabel("Mobile number").fill("+44 7700 900456");
  await page.getByLabel("Country you live in").click();
  await page.getByRole("option", { name: "United Kingdom" }).click();
  await page.getByLabel("Password", { exact: true }).fill("long-enough-1");
  await page.getByRole("checkbox", { name: /I agree to the Terms of use/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("We sent a code by email to n•••@example.com.")).toBeVisible();
  await page.getByLabel("Code").fill(demo.code);
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByText(/^We sent a code by text message to /)).toBeVisible();
  // The phone code has its own fresh form: wait for it before typing.
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
  await expect(page.getByLabel("Code")).toHaveValue("");
  await page.getByLabel("Code").fill(demo.code);
  await expect(page.getByLabel("Code")).toHaveValue(demo.code);
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page).toHaveURL(/\/onboarding\/pin$/);
  await expect(heading(page, "Choose a PIN")).toBeFocused();
}

/** Sets the PIN on the keyboard, twice, and lands on the authenticator step. */
async function setPin(page: Page, pin: string = demo.pin) {
  await expect(heading(page, "Choose a PIN")).toBeFocused();
  await page.keyboard.type(pin);
  await page.keyboard.press("Enter");
  await expect(heading(page, "Enter your PIN again")).toBeFocused();
  await page.keyboard.type(pin);
  await page.getByRole("button", { name: "Set PIN" }).click();
  await expect(page).toHaveURL(/\/onboarding\/mfa$/);
  await expect(heading(page, "Add an authenticator app")).toBeFocused();
}

/** From the KYC intro: the passport photo, then the selfie, then send. Lands on the result. */
async function sendPhotos(page: Page) {
  await page.getByRole("link", { name: "Verify my identity" }).click();
  await expect(heading(page, "Add a photo of your document")).toBeFocused();
  await page.getByRole("radio", { name: /Passport/ }).check();
  await page.getByLabel("Take or upload a photo").setInputFiles(photo("passport.png"));
  await expect(page.getByRole("img", { name: "The photo of your document" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(heading(page, "Take a selfie")).toBeFocused();
  await page.getByLabel("Take or upload a selfie").setInputFiles(photo("selfie.png"));
  await expect(page.getByRole("img", { name: "Your selfie" })).toBeVisible();
  await page.getByRole("button", { name: "Send for checking" }).click();
  await expect(page).toHaveURL(/\/onboarding\/kyc\/result$/);
}

test.describe("a new account", () => {
  // Every test here signs up through the screens first, then walks the flow: give it room on a busy machine.
  test.slow(true, "signs up through the screens first");
  // Long enough for the checking state to be seen before the check is decided.
  test.use({ signedIn: false, controls: { kyc: "APPROVE", kycDelaySeconds: 4 } });

  test("sign up, PIN, authenticator, recovery codes, identity check, Meet Remi, then Remi", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = trackErrors(page);
    await signUp(page);

    // PIN: four steps in the indicator, the first current.
    await expect(page.locator(".stepper li")).toHaveCount(4);
    await expect(page.locator(".stepper li[aria-current=step]")).toHaveText("PIN");
    await expect(page.getByRole("link", { name: "Back" })).toHaveCount(0);
    await setPin(page);

    // Authenticator app: the QR code, the key to type in, a wrong code, then the right one.
    await expect(page.locator(".stepper li[aria-current=step]")).toHaveText("Authenticator");
    await expect(page.getByText("Payments above 100.00 USD need a code from it as well as your PIN.", { exact: false })).toBeVisible();
    const qr = page.getByRole("img", { name: "QR code that adds Remi to your authenticator app" });
    await expect(qr).toBeVisible();
    expect((await qr.boundingBox())!.width).toBeGreaterThanOrEqual(180);
    await expect(page.locator(".onb-key")).toHaveText("Set-up key: REMI 4DEM O7KQ 2M5X B3WZ");
    await page.getByRole("button", { name: "Copy key" }).click();
    await expect(page.getByRole("main").getByRole("status").filter({ hasText: "Key copied." })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("REMI4DEMO7KQ2M5XB3WZ");
    const code = page.getByLabel("6-digit code");
    await expect(code).toHaveAttribute("autocomplete", "one-time-code");
    await code.fill("123");
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(code).toHaveAccessibleDescription("The app lists it under Remi. Error: The code has 6 digits.");
    await expect(code).toBeFocused();
    await code.fill("000000");
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(code).toHaveAccessibleDescription(/Error: That code is not right/);
    await code.fill(demo.code);
    await page.getByRole("button", { name: "Turn on" }).click();

    // Recovery codes, once: no way back while they are shown, copy, download, and a check.
    await expect(heading(page, "Save your recovery codes")).toBeFocused();
    const list = page.getByRole("list", { name: "Your 8 recovery codes" });
    await expect(list.getByRole("listitem")).toHaveText(RECOVERY_CODES);
    await expect(page.getByRole("link", { name: "Back" })).toHaveCount(0);
    await page.getByRole("button", { name: "Copy codes" }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(RECOVERY_CODES.join("\n"));
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download as a text file" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("remi-recovery-codes.txt");
    const text = readFileSync(await file.path(), "utf8");
    for (const value of RECOVERY_CODES) expect(text).toContain(value);
    await expect(page.getByRole("main").getByRole("status").filter({ hasText: "Codes downloaded." })).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    const saved = page.getByRole("checkbox", { name: "I have saved my recovery codes" });
    await expect(saved).toBeFocused();
    await expect(saved).toHaveAccessibleDescription("Error: Tick the box once your codes are saved.");
    await saved.check();
    await page.getByRole("button", { name: "Continue" }).click();

    // KYC intro: the tier now and the next one, from the backend.
    await expect(page).toHaveURL(/\/onboarding\/kyc$/);
    await expect(heading(page, "Verify your identity")).toBeFocused();
    await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
    const now = page.getByRole("region", { name: "Basic" });
    await expect(now).toContainText("Your level now");
    await expect(now).toContainText("200.00 USD");
    await expect(now).toContainText("1,000.00 USD");
    const next = page.getByRole("region", { name: "Standard" });
    await expect(next).toContainText("After you verify");
    await expect(next).toContainText("5,000.00 USD");
    await expect(next).toContainText("20,000.00 USD");
    await page.getByRole("link", { name: "Verify my identity" }).click();

    // Document: both problems at once, then the type, the photo, its preview and a retake.
    await expect(heading(page, "Add a photo of your document")).toBeFocused();
    await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
    const input = page.getByLabel("Take or upload a photo");
    await expect(input).toHaveAttribute("accept", "image/*");
    await expect(input).toHaveAttribute("capture", "environment");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("radio", { name: /Passport/ })).toBeFocused();
    await expect(page.getByText("Error: Choose the type of document.")).toBeVisible();
    await expect(page.getByText("Error: Add a photo of your document.")).toBeVisible();
    await page.getByRole("radio", { name: /Passport/ }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(input).toBeFocused();
    await input.setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await expect(page.getByText("Error: This file is not a photo.", { exact: false })).toBeVisible();
    await input.setInputFiles(photo("passport.png"));
    await expect(page.getByRole("img", { name: "The photo of your document" })).toBeVisible();
    await expect(page.getByText("Error:", { exact: false })).toHaveCount(0);
    const retake = page.getByLabel("Retake photo");
    await expect(retake).toHaveAttribute("type", "file");
    await retake.setInputFiles(photo("passport-2.png"));
    await expect(page.getByRole("img", { name: "The photo of your document" })).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();

    // Selfie: the front camera, then both photos are sent.
    await expect(page).toHaveURL(/\/onboarding\/kyc\/selfie$/);
    await expect(heading(page, "Take a selfie")).toBeFocused();
    await expect(page.getByText("Document: Passport")).toBeVisible();
    await expect(page.getByLabel("Take or upload a selfie")).toHaveAttribute("capture", "user");
    await page.getByRole("button", { name: "Send for checking" }).click();
    await expect(page.getByText("Error: Add a selfie.")).toBeVisible();
    await page.getByLabel("Take or upload a selfie").setInputFiles(photo("selfie.png"));
    await page.getByRole("button", { name: "Send for checking" }).click();

    // Result: a calm checking state, then approved with the new limits.
    await expect(page).toHaveURL(/\/onboarding\/kyc\/result$/);
    await expect(heading(page, "We are checking your photos")).toBeFocused();
    await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
    await expect(heading(page, "Your identity is verified")).toBeFocused({ timeout: 15_000 });
    await expect(page.getByText("5,000.00 USD")).toBeVisible();
    await expect(page.getByText("20,000.00 USD")).toBeVisible();
    // The photos were held in memory only: nothing about them reached storage.
    const stored = await page.evaluate(() => JSON.stringify({ ...window.sessionStorage }) + JSON.stringify({ ...window.localStorage }));
    expect(stored).not.toContain("passport");
    expect(stored).not.toContain("blob:");
    await page.getByRole("button", { name: "Continue" }).click();

    // Meet Remi, then Remi itself (its screen may not be merged yet: the URL is what counts here).
    await expect(page).toHaveURL(/\/onboarding\/meet-remi$/);
    await expect(heading(page, "Meet Remi")).toBeFocused();
    await expect(page.locator(".stepper li[aria-current=step]")).toHaveText("Meet Remi");
    await expect(page.getByText("Remi is an AI assistant for sending money.", { exact: false })).toBeVisible();
    await expect(page.getByText("Nothing is paid until you enter your PIN")).toBeVisible();
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page).toHaveURL(/\/remi$/);
    expect(errors.filter((error) => !/status of 404/.test(error))).toEqual([]);
  });

  test("a PIN that does not match is chosen again; too few digits are refused; only the count is announced", async ({ page }) => {
    await signUp(page);
    const live = page.locator(".pin-pad [aria-live=polite]");
    await page.keyboard.type("12");
    await expect(padDots(page)).toHaveCount(2);
    await expect(live).toHaveText("2 digits entered");
    await expect(page.locator(".pin-pad__dots")).toHaveText("");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Error: Your PIN must be 4 to 6 digits.");
    await expect(page.getByRole("group", { name: "PIN pad" })).toHaveAccessibleDescription(/Error: Your PIN must be 4 to 6 digits\./);

    // The pad's own keys work too, and a sixth digit is the last.
    await page.getByRole("button", { name: "Delete last digit" }).click();
    await expect(live).toHaveText("1 digit entered");
    for (const key of ["2", "3", "4", "5", "6", "7"]) await page.getByRole("button", { name: key, exact: true }).click();
    await expect(padDots(page)).toHaveCount(6);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(heading(page, "Enter your PIN again")).toBeFocused();
    await expect(padDots(page)).toHaveCount(0);
    await page.keyboard.type("999999");
    await page.getByRole("button", { name: "Set PIN" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Error: The two PINs did not match. Choose your PIN again.");
    await expect(heading(page, "Choose a PIN")).toBeFocused();
    await expect(padDots(page)).toHaveCount(0);
    await expectNoA11yViolations(page);

    // "Start again" from the second entry goes back to the first.
    await page.keyboard.type("4321");
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Start again" }).click();
    await expect(heading(page, "Choose a PIN")).toBeFocused();
    await setPin(page, "246810");
    // A PIN set shows as done when the step is opened again.
    await page.getByRole("link", { name: "Back" }).click();
    await expect(heading(page, "Your PIN is set")).toBeFocused();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/onboarding\/mfa$/);
  });

  test("the authenticator app can be set up later, and says which payments will need it", async ({ page }) => {
    await signUp(page);
    await setPin(page);
    const later = page.getByRole("button", { name: "Set up later" });
    await expect(later).toHaveAccessibleDescription("If you set it up later, payments above 100.00 USD will need it before you can confirm them. You can add it at any time from Profile, Security.");
    await later.click();
    await expect(page).toHaveURL(/\/onboarding\/kyc$/);
    await expect(heading(page, "Verify your identity")).toBeFocused();

    // "Not now" on the identity check moves on to Meet Remi.
    await page.getByRole("button", { name: "Not now" }).click();
    await expect(page).toHaveURL(/\/onboarding\/meet-remi$/);

    // Opened from the profile's security page with ?return=, it goes back there afterwards.
    await page.goto("/onboarding/mfa?return=%2Fprofile%2Fsecurity");
    await expect(heading(page, "Add an authenticator app")).toBeFocused();
    await expect(page.locator(".stepper")).toHaveCount(0);
    await expect(page.locator(".onb-header__title")).toHaveText("Authenticator app");
    await expect(page.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/profile/security");
    await expect(page.getByRole("link", { name: "Close" })).toHaveAttribute("href", "/profile/security");
    await page.getByLabel("6-digit code").fill(demo.code);
    await page.getByRole("button", { name: "Turn on" }).click();
    await page.getByRole("checkbox", { name: "I have saved my recovery codes" }).check();
    // While the codes are shown there is no way out from the header.
    await expect(page.getByRole("link", { name: "Close" })).toHaveCount(0);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/profile\/security$/);
  });

  test("signing in again with the PIN still unset goes back to onboarding", async ({ page }) => {
    await signUp(page);
    await page.evaluate((key) => window.sessionStorage.removeItem(key), MOCK_SESSION_KEY);
    await page.goto("/login?next=%2Frecipients");
    await signIn(page, EMAIL);
    await expect(page).toHaveURL(/\/onboarding\/pin$/);
    await expect(heading(page, "Choose a PIN")).toBeFocused();
  });
});

test.describe("a rejected identity check", () => {
  // Every test here signs up through the screens first, then walks the flow: give it room on a busy machine.
  test.slow(true, "signs up through the screens first");
  test.use({ signedIn: false, controls: { kyc: "REJECT", kycDelaySeconds: 1 } });

  test("says why and offers a new try", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signUp(page);
    await page.goto("/onboarding/kyc");
    await sendPhotos(page);
    await expect(heading(page, "We could not verify your identity")).toBeFocused({ timeout: 15_000 });
    const reason = page.locator(".notice--negative");
    await expect(reason.getByRole("heading", { name: "What went wrong" })).toBeVisible();
    await expect(reason).toContainText("We could not match the photo to your document.");
    await expect(page.getByText("Your limits have not changed.", { exact: false })).toBeVisible();
    await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
    await expectNoA11yViolations(page);

    // The intro shows the same, with "Try again".
    await page.goto("/onboarding/kyc");
    await expect(page.locator(".notice--negative")).toContainText("We could not match the photo to your document.");
    await page.goto("/onboarding/kyc/result");
    await page.getByRole("link", { name: "Try again" }).click();
    await expect(page).toHaveURL(/\/onboarding\/kyc\/document$/);
    await expect(heading(page, "Add a photo of your document")).toBeFocused();
    // The photos already sent are gone: nothing is chosen.
    await expect(page.getByRole("img", { name: "The photo of your document" })).toHaveCount(0);
  });
});

test.describe("an identity check that stays in review", () => {
  // Every test here signs up through the screens first, then walks the flow: give it room on a busy machine.
  test.slow(true, "signs up through the screens first");
  test.use({ signedIn: false, controls: { kyc: "REVIEW", kycDelaySeconds: 1 } });

  test("moves from the calm checking state to what happens next", async ({ page }) => {
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signUp(page);
    await page.goto("/onboarding/kyc");
    await sendPhotos(page);
    await expect(heading(page, "We are checking your photos")).toBeFocused();
    await expectNoA11yViolations(page);
    await page.clock.fastForward(21_000);
    await expect(heading(page, "Your check is still in review")).toBeFocused();
    const next = page.getByRole("region", { name: "What happens next" });
    await expect(next).toContainText("We will send you a notification when the check is done.");
    await expect(next).toContainText("Until then you can send up to 200.00 USD per transfer and 1,000.00 USD each month.");
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(heading(page, "We are checking your photos")).toBeFocused();
    // The intro now points at the check in progress instead of starting another.
    await page.goto("/onboarding/kyc");
    await expect(page.getByRole("heading", { name: "Your identity check is in review" })).toBeVisible();
    await page.getByRole("link", { name: "See your check" }).click();
    await expect(page).toHaveURL(/\/onboarding\/kyc\/result$/);
  });
});

test.describe("each step", () => {
  // Every test here signs up through the screens first, then walks the flow: give it room on a busy machine.
  test.slow(true, "signs up through the screens first");
  test.use({ signedIn: false, controls: { kyc: "APPROVE", kycDelaySeconds: 2 } });

  test("passes an axe scan with reduced motion, and nothing moves", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signUp(page);
    const still = async () => {
      expect(await page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === "running").length)).toBe(0);
      await expectNoA11yViolations(page);
    };
    await still();
    await page.keyboard.type(demo.pin);
    await page.keyboard.press("Enter");
    await expect(heading(page, "Enter your PIN again")).toBeFocused();
    await still();
    await page.keyboard.type(demo.pin);
    await page.getByRole("button", { name: "Set PIN" }).click();
    await expect(heading(page, "Add an authenticator app")).toBeFocused();
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByLabel("6-digit code")).toBeFocused();
    await still();
    await page.getByLabel("6-digit code").fill(demo.code);
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(heading(page, "Save your recovery codes")).toBeFocused();
    await page.getByRole("button", { name: "Continue" }).click();
    await still();
    await page.getByRole("checkbox", { name: "I have saved my recovery codes" }).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(heading(page, "Verify your identity")).toBeFocused();
    await still();
    await page.getByRole("link", { name: "Verify my identity" }).click();
    await expect(heading(page, "Add a photo of your document")).toBeFocused();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Error: Choose the type of document.")).toBeVisible();
    await still();
    await page.getByRole("radio", { name: /Driving licence/ }).check();
    await page.getByLabel("Take or upload a photo").setInputFiles(photo("licence.png"));
    await expect(page.getByRole("img", { name: "The photo of your document" })).toBeVisible();
    await still();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(heading(page, "Take a selfie")).toBeFocused();
    await page.getByLabel("Take or upload a selfie").setInputFiles(photo("selfie.png"));
    await expect(page.getByRole("img", { name: "Your selfie" })).toBeVisible();
    await still();
    await page.getByRole("button", { name: "Send for checking" }).click();
    await expect(heading(page, "Your identity is verified")).toBeFocused({ timeout: 15_000 });
    await still();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(heading(page, "Meet Remi")).toBeFocused();
    await still();
  });

  for (const width of [320, 390]) {
    test(`fits a ${width} px phone without scrolling sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await signUp(page);
      await expectNoHorizontalScroll(page);
      await setPin(page);
      await expectNoHorizontalScroll(page);
      await page.getByLabel("6-digit code").fill(demo.code);
      await page.getByRole("button", { name: "Turn on" }).click();
      await expect(heading(page, "Save your recovery codes")).toBeFocused();
      await expectNoHorizontalScroll(page);
      await page.getByRole("checkbox", { name: "I have saved my recovery codes" }).check();
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(heading(page, "Verify your identity")).toBeFocused();
      await expectNoHorizontalScroll(page);
      await page.getByRole("link", { name: "Verify my identity" }).click();
      await page.getByRole("radio", { name: /National ID card/ }).check();
      await page.getByLabel("Take or upload a photo").setInputFiles(photo("id.png"));
      await expect(page.getByRole("img", { name: "The photo of your document" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await page.getByRole("button", { name: "Continue" }).click();
      await page.getByLabel("Take or upload a selfie").setInputFiles(photo("selfie.png"));
      await expect(page.getByRole("img", { name: "Your selfie" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await page.getByRole("button", { name: "Send for checking" }).click();
      await expect(heading(page, "Your identity is verified")).toBeFocused({ timeout: 15_000 });
      await expectNoHorizontalScroll(page);
      await page.getByRole("button", { name: "Continue" }).click();
      await expect(heading(page, "Meet Remi")).toBeFocused();
      await expectNoHorizontalScroll(page);
      // Targets stay at least 44 px.
      for (const key of await page.getByRole("button").all()) expect((await key.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    });
  }
});

test.describe("a user who has finished onboarding", () => {
  test("is sent from /onboarding to Remi", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/remi$/);
  });

  test("sees the verified tier, and ?return= brings them back", async ({ page }) => {
    await page.goto("/onboarding/kyc?return=%2Ftransactions");
    await expect(heading(page, "Verify your identity")).toBeFocused();
    await expect(page.getByRole("heading", { name: "Your identity is verified" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Standard" })).toContainText("5,000.00 USD");
    await expect(page.locator(".onb-header__title")).toHaveText("Identity check");
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/transactions$/);
  });

  test("sees the authenticator app as on and the PIN as set", async ({ page }) => {
    await page.goto("/onboarding/mfa");
    await expect(heading(page, "Your authenticator app is on")).toBeFocused();
    await page.goto("/onboarding/pin");
    await expect(heading(page, "Your PIN is set")).toBeFocused();
    await page.getByRole("button", { name: "Change your PIN" }).click();
    await expect(heading(page, "Choose a new PIN")).toBeFocused();
  });

  test("an unsafe return path is ignored", async ({ page }) => {
    await page.goto("/onboarding/kyc?return=https%3A%2F%2Fevil.example");
    await expect(heading(page, "Verify your identity")).toBeFocused();
    await expect(page.locator(".stepper")).toBeVisible();
    await expect(page.getByRole("link", { name: "Close" })).toHaveCount(0);
  });

  test("the selfie step opened without a document photo starts with the document", async ({ page }) => {
    await page.goto("/onboarding/kyc/selfie");
    await expect(heading(page, "Start with your document")).toBeFocused();
    await expect(page.getByText("Simulated", { exact: true })).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: "Add your document" }).click();
    await expect(page).toHaveURL(/\/onboarding\/kyc\/document$/);
  });
});
