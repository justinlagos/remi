import { MOCK_INTENT_TTL_KEY, MOCK_SESSION_KEY, MOCK_STORE_KEY } from "../src/lib/api/mock";
import { demo, expect, signIn, test } from "./fixtures";
import { expectNoA11yViolations, expectNoHorizontalScroll, trackErrors } from "./helpers";

test.describe("signed out", () => {
  test.use({ signedIn: false });

  test("log in with email, password and a one-time code", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/login");
    await expect(page).toHaveTitle("Log in to Remi");
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    await expect(page.getByText(`use any email address with the password ${demo.password}`)).toBeVisible();
    await expectNoA11yViolations(page);

    const email = page.getByLabel("Email address");
    const password = page.getByLabel("Password", { exact: true });
    await expect(email).toHaveAttribute("autocomplete", "email");
    await expect(email).toHaveAttribute("type", "email");
    await expect(password).toHaveAttribute("autocomplete", "current-password");
    await expect(password).toHaveAttribute("type", "password");

    await email.fill("tester@example.com");
    await password.fill(demo.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();

    await expect(page).toHaveURL(/\/login\/verify$/);
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
    await expect(page.getByText("We sent a code by text message to")).toBeVisible();
    await expect(page.getByText(`the code is ${demo.code}`)).toBeVisible();
    const code = page.getByLabel("Code");
    await expect(code).toHaveAttribute("autocomplete", "one-time-code");
    await expect(code).toHaveAttribute("inputmode", "numeric");
    await expectNoA11yViolations(page);

    // Only digits are kept.
    await code.fill("12ab34 56");
    await expect(code).toHaveValue(demo.code);
    await page.getByRole("button", { name: "Verify and log in" }).click();

    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
    // The mock keeps its signed-in flag and its own demo data (the simulated backend), never what was typed to log in.
    const stored = await page.evaluate(() => ({ session: { ...window.sessionStorage }, local: { ...window.localStorage }, cookie: document.cookie }));
    expect(Object.keys(stored.session).filter((key) => !key.startsWith("remi.e2e.") && key !== MOCK_INTENT_TTL_KEY).sort()).toEqual([MOCK_SESSION_KEY, MOCK_STORE_KEY]);
    expect(stored.session[MOCK_SESSION_KEY]).toBe("1");
    expect(JSON.stringify(stored.session)).not.toContain(demo.password);
    expect(JSON.stringify(stored.session)).not.toContain("tester@example.com");
    expect({ local: stored.local, cookie: stored.cookie }).toEqual({ local: {}, cookie: "" });
    expect(errors).toEqual([]);
  });

  test("log in form: validation, focus and the password toggle", async ({ page }) => {
    await page.goto("/login");
    const email = page.getByLabel("Email address");
    const password = page.getByLabel("Password", { exact: true });
    const submit = page.getByRole("button", { name: "Log in", exact: true });
    await expect(submit).toBeEnabled();

    await submit.click();
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute("aria-invalid", "true");
    await expect(email).toHaveAccessibleDescription("Error: Enter your email address.");
    await expect(password).toHaveAccessibleDescription("Error: Enter your password.");
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(2);
    await expectNoA11yViolations(page);

    await email.fill("not-an-email");
    await submit.click();
    await expect(email).toBeFocused();
    await expect(email).toHaveAccessibleDescription("Error: Enter an email address in the format name@example.com.");

    await email.fill("tester@example.com");
    await submit.click();
    await expect(password).toBeFocused();
    await expect(email).not.toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/login$/);

    // Show and hide the password with the keyboard only.
    await password.fill("secret-value");
    await page.keyboard.press("Tab");
    const toggle = page.getByRole("button", { name: "Show password" });
    await expect(toggle).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveValue("secret-value");
    await expect(page.getByRole("button", { name: "Hide password" })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(password).toHaveAttribute("type", "password");
  });

  test("a wrong password shows an error and can be corrected", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("tester@example.com");
    await page.getByLabel("Password", { exact: true }).fill("wrong-password");
    const submit = page.getByRole("button", { name: "Log in", exact: true });
    await submit.click();

    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("That email or password is not right.");
    await expect(alert).toContainText("You have 4 attempts left before log in is locked.");
    await expect(alert).toBeFocused();
    await expect(page).toHaveURL(/\/login$/);
    await expect(submit).toBeEnabled();
    await expectNoA11yViolations(page);

    await page.getByLabel("Password", { exact: true }).fill(demo.password);
    await submit.click();
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("a wrong code shows an error and the right code still works", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("tester@example.com");
    await page.getByLabel("Password", { exact: true }).fill(demo.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    const code = page.getByLabel("Code");
    const submit = page.getByRole("button", { name: "Verify and log in" });

    await submit.click();
    await expect(code).toBeFocused();
    await expect(code).toHaveAccessibleDescription("Error: Enter the code we sent you.");

    await code.fill("000000");
    await submit.click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("That code is not right.");
    await expect(alert).toContainText("You have 4 attempts left before log in is locked.");
    await expect(alert).toBeFocused();
    await expect(page).toHaveURL(/\/login\/verify$/);
    await expect(submit).toBeEnabled();
    await expectNoA11yViolations(page);

    await code.fill(demo.code);
    await submit.click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
  });

  test("passwords and codes can be pasted (WCAG 2.2 SC 3.3.8)", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const paste = async (text: string) => {
      await page.evaluate((value) => navigator.clipboard.writeText(value), text);
      await page.keyboard.press("ControlOrMeta+V");
    };
    await page.goto("/login");
    await page.getByLabel("Email address").fill("tester@example.com");
    const password = page.getByLabel("Password", { exact: true });
    await password.focus();
    await paste(demo.password);
    await expect(password).toHaveValue(demo.password);
    await expect(password).toHaveAttribute("autocomplete", "current-password");
    await page.getByRole("button", { name: "Log in", exact: true }).click();

    const code = page.getByLabel("Code");
    await expect(code).not.toHaveAttribute("maxlength");
    await code.focus();
    // A whole message pasted from SMS or email is cut down to its digits.
    await paste("Your Remi code is 123 456. Do not share it.");
    await expect(code).toHaveValue(demo.code);
    await page.getByRole("button", { name: "Verify and log in" }).click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("five wrong passwords lock log in, with a warning before each", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("5 wrong passwords or codes in a row lock the account for 15 minutes.")).toBeVisible();
    const email = page.getByLabel("Email address");
    const password = page.getByLabel("Password", { exact: true });
    const submit = page.getByRole("button", { name: "Log in", exact: true });
    const alert = page.getByRole("main").getByRole("alert");
    await email.fill("locked@example.com");
    for (const warning of ["4 attempts left", "3 attempts left", "2 attempts left", "1 attempt left"]) {
      await password.fill("wrong-password");
      await submit.click();
      await expect(alert).toContainText(`You have ${warning} before log in is locked.`);
    }
    await password.fill("wrong-password");
    await submit.click();

    await expect(page.getByRole("heading", { name: "Log in is locked" })).toBeFocused();
    await expect(page.getByText(/^You can try again after \d\d:\d\d\.$/)).toBeVisible();
    await expect(page.getByText("If these attempts were not you, contact Remi support.")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
    await expectNoA11yViolations(page);

    // The right password does not get past the lock.
    await page.getByRole("button", { name: "Log in with a different account" }).click();
    await expect(email).toBeFocused();
    await expect(email).toHaveValue("");
    await email.fill("locked@example.com");
    await password.fill(demo.password);
    await submit.click();
    await expect(page.getByRole("heading", { name: "Log in is locked" })).toBeFocused();

    // Another account is not affected.
    await page.getByRole("button", { name: "Log in with a different account" }).click();
    await signIn(page, "someone.else@example.com");
    await expect(page).toHaveURL(/\/home$/);
  });

  test("five wrong codes lock log in", async ({ page }) => {
    await page.goto("/login?next=%2Frecipients");
    await page.getByLabel("Email address").fill("tester@example.com");
    await page.getByLabel("Password", { exact: true }).fill(demo.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    const code = page.getByLabel("Code");
    const alert = page.getByRole("main").getByRole("alert");
    for (const left of ["4 attempts", "3 attempts", "2 attempts", "1 attempt"]) {
      await code.fill("000000");
      await page.getByRole("button", { name: "Verify and log in" }).click();
      await expect(alert).toContainText(`You have ${left} left before log in is locked.`);
    }
    await code.fill("000000");
    await page.getByRole("button", { name: "Verify and log in" }).click();
    await expect(page.getByRole("heading", { name: "Log in is locked" })).toBeFocused();
    await expectNoA11yViolations(page);

    await page.getByRole("link", { name: "Back to log in" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Frecipients$/);
    await page.getByLabel("Email address").fill("tester@example.com");
    await page.getByLabel("Password", { exact: true }).fill(demo.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Log in is locked" })).toBeFocused();
  });

  test("the code can be sent again, or by email instead", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email address").fill("tester@example.com");
    await page.getByLabel("Password", { exact: true }).fill(demo.password);
    await page.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(page.getByText("We sent a code by text message to")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Did not get a code?" })).toBeVisible();
    const status = page.getByRole("main").getByRole("status");

    await page.getByRole("button", { name: "Send it by email instead" }).click();
    await expect(status).toHaveText("We sent a new code by email to t\u2022\u2022\u2022@example.com.");
    await expect(page.getByText("We sent a code by email to t\u2022\u2022\u2022@example.com.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send it by text message instead" })).toBeVisible();
    await expectNoA11yViolations(page);

    await page.getByRole("button", { name: "Send the code again" }).click();
    await expect(status).toHaveText("We sent a new code by email to t\u2022\u2022\u2022@example.com.");
    await page.getByRole("button", { name: "Send it by text message instead" }).click();
    await expect(status).toHaveText(/^We sent a new code by text message to /);

    // The mock allows three resends; the fourth is refused with a clear message.
    await page.getByRole("button", { name: "Send the code again" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("You have asked for too many codes.");
    await expect(status).toHaveText("");

    await page.getByLabel("Code").fill(demo.code);
    await page.getByRole("button", { name: "Verify and log in" }).click();
    await expect(page).toHaveURL(/\/home$/);
  });

  test("the code screen opened without a login attempt offers a way back", async ({ page }) => {
    await page.goto("/login/verify?next=%2Frecipients");
    await expect(page.getByRole("heading", { name: "Start again" })).toBeFocused();
    await expect(page.getByLabel("Code")).toHaveCount(0);
    await expectNoA11yViolations(page);
    await page.getByRole("link", { name: "Back to log in" }).click();
    await expect(page).toHaveURL(/\/login\?next=%2Frecipients$/);
  });

  test("create an account", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/login");
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page).toHaveTitle("Create a Remi account");
    await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
    await expectNoA11yViolations(page);

    const name = page.getByLabel("Full name");
    const email = page.getByLabel("Email address");
    const password = page.getByLabel("Password", { exact: true });
    const phone = page.getByLabel("Mobile number");
    const country = page.getByLabel("Country you live in");
    const terms = page.getByRole("checkbox", { name: /I agree to the Terms of use and Privacy policy/ });
    const submit = page.getByRole("button", { name: "Create account" });
    await expect(name).toHaveAttribute("autocomplete", "name");
    await expect(email).toHaveAttribute("autocomplete", "email");
    await expect(password).toHaveAttribute("autocomplete", "new-password");
    await expect(password).toHaveAccessibleDescription("Use at least 8 characters.");
    await expect(terms).toHaveAttribute("required", "");

    await submit.click();
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription("Error: Enter your full name.");
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(6);
    await expectNoA11yViolations(page);

    await name.fill("Test Person");
    await email.fill("new.person@example.com");
    await password.fill("short");
    await submit.click();
    // The first field still wrong takes focus: the phone number, then its format, then the country.
    await expect(phone).toBeFocused();
    await expect(phone).toHaveAttribute("autocomplete", "tel");
    await expect(phone).toHaveAccessibleDescription("With the country code, for example +44 7700 900123. We send a code to it. Error: Enter your mobile number.");
    await phone.fill("07700 900456");
    await submit.click();
    await expect(phone).toHaveAccessibleDescription(/Error: Enter your mobile number with the country code/);
    await phone.fill("+44 7700 900456");
    await submit.click();
    await expect(country).toBeFocused();
    await country.click();
    await page.getByRole("option", { name: "United Kingdom" }).click();
    await submit.click();
    await expect(password).toBeFocused();
    await expect(password).toHaveAccessibleDescription("Use at least 8 characters. Error: Your password must be at least 8 characters.");

    await password.fill("long-enough-1");
    await submit.click();
    await expect(terms).toBeFocused();
    await expect(terms).toHaveAccessibleDescription("Error: You must agree to the terms to create an account.");
    await expect(page).toHaveURL(/\/register$/);

    await page.keyboard.press("Space");
    await expect(terms).toBeChecked();
    await submit.click();

    // An email code, then a phone code, on the same screen.
    await expect(page).toHaveURL(/\/login\/verify$/);
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
    await expect(page.getByText("We sent a code by email to n\u2022\u2022\u2022@example.com.")).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByLabel("Code").fill(demo.code);
    await page.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(page.getByText("We sent a code by text message to \u2022\u2022\u2022\u2022 \u2022\u2022\u2022 456.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Enter your code" })).toBeFocused();
    await expect(page.getByLabel("Code")).toHaveValue("");
    await page.getByLabel("Code").fill(demo.code);
    await page.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(page).toHaveURL(/\/home$/);
    // The new account: its own name, and no transfers yet.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/, Test$/);
    await expect(page.getByText("No transactions yet.")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a protected page sends you to log in and brings you back afterwards", async ({ page }) => {
    await page.goto("/send?recipient=rcp_1&amount=50");
    await expect(page).toHaveURL(/\/login\?next=%2Fsend%3Frecipient%3Drcp_1%26amount%3D50$/);
    // Nothing from the protected page is shown while signed out.
    await expect(page.getByText("Total fees")).toHaveCount(0);
    // The return path survives a detour through the register screen.
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/register\?next=%2Fsend%3Frecipient%3Drcp_1%26amount%3D50$/);
    await page.getByRole("link", { name: "Log in" }).click();
    await signIn(page);
    await expect(page).toHaveURL(/\/send\?recipient=rcp_1&amount=50$/);
    await expect(page.getByText("Total fees")).toBeVisible();
  });

  // "/" is the public landing page, covered signed out in marketing.spec.ts.
  for (const path of ["/profile", "/transactions", "/transactions/trf_1", "/recipients", "/recipients/new", "/send"]) {
    test(`${path} needs a session`, async ({ page }) => {
      await page.goto(path);
      const expected = path;
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(expected).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
      await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    });
  }

  for (const next of ["https://evil.example/", "//evil.example", "/\\evil.example", "/.//evil.example", "javascript:alert(1)"]) {
    test(`an unsafe next value is ignored: ${next}`, async ({ page }) => {
      await page.goto(`/login?next=${encodeURIComponent(next)}`);
      await signIn(page);
      await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/home$/);
    });
  }

  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`auth screens fit at ${size.width}px`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const [path, heading] of [["/login", "Log in"], ["/register", "Create an account"]] as const) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: heading })).toBeVisible();
        await expectNoHorizontalScroll(page);
        await expectNoA11yViolations(page);
      }
      await page.goto("/login");
      await page.getByLabel("Email address").fill("tester@example.com");
      await page.getByLabel("Password", { exact: true }).fill(demo.password);
      await page.getByRole("button", { name: "Log in", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectNoA11yViolations(page);
    });
  }
});

test.describe("signed in", () => {
  test("log out from the top bar returns to log in and closes the session", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("/transactions");
    await expect(page.locator("main ul a.list-item")).toHaveCount(5);

    const account = page.getByRole("button", { name: "Account" });
    await expect(account).toHaveAttribute("aria-expanded", "false");
    await account.focus();
    await page.keyboard.press("Enter");
    // While the menu is open the rest of the page, trigger included, is hidden from assistive
    // technology, so the trigger is found by its class here. Focus moves into the menu.
    await expect(page.locator(".sidebar .account-trigger")).toHaveAttribute("aria-expanded", "true");
    const menu = page.getByRole("menu");
    await expect(menu.getByText("Tola Sample")).toBeVisible();
    await expect(menu.getByText("sample.user@example.com")).toBeVisible();
    await expect(menu.getByRole("menuitem")).toHaveText(["Profile", "Security", "Log out"]);
    await expect(menu.getByRole("menuitem", { name: "Profile" })).toBeFocused();
    await expectNoA11yViolations(page);

    // Escape closes the panel and hands focus back.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menuitem", { name: "Log out" })).toHaveCount(0);
    await expect(account).toBeFocused();

    await account.click();
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    expect(await page.evaluate(() => window.sessionStorage.getItem("remi.mock.signedIn"))).toBeNull();

    // The session is gone: a protected page asks for a login again, also after a reload.
    await page.goto("/transactions");
    await expect(page).toHaveURL(/\/login\?next=%2Ftransactions$/);
    await page.reload();
    await expect(page).toHaveURL(/\/login\?next=%2Ftransactions$/);
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("log out is reachable at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/transactions");
    await page.getByRole("button", { name: "Account" }).click();
    await expect(page.getByRole("menuitem", { name: "Log out" })).toBeVisible();
    await expectNoHorizontalScroll(page);
    await expectNoA11yViolations(page);
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  for (const path of ["/login", "/register", "/login/verify"]) {
    test(`a signed-in user opening ${path} goes to home`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/home$/);
      await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
    });
  }

  test("a signed-in user opening log in with a next value goes there", async ({ page }) => {
    await page.goto("/login?next=%2Frecipients");
    await expect(page).toHaveURL(/\/recipients$/);
  });
});
