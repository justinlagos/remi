import { expect, test, type Page } from "@playwright/test";
import { MOCK_QUOTE_TTL_KEY } from "../src/lib/api/mock";
import { expectNoA11yViolations, trackErrors } from "./helpers";

// The public site's navigation and site-wide controls: the header's two panels (keyboard, hover
// intent, the currency links), the header stepping out of the way while scrolling down, the
// phone menu's accordion, the phone's Send money button, the quote card's one-way corridors and
// hold countdown, and the carousels' previous and next buttons.

const skipIntro = (page: Page) => page.addInitScript(() => { try { sessionStorage.setItem("remi.mkt.intro", "1"); } catch { /* storage blocked */ } });
const banner = (page: Page) => page.getByRole("banner");
const trigger = (page: Page, name: "Send money" | "Your account") => banner(page).getByRole("navigation", { name: "Main" }).getByRole("button", { name });
const viewport = (page: Page) => page.locator(".nav-menu__viewport");
const quoteRegion = (page: Page) => page.getByRole("region", { name: "Try an example quote" });
/** The landing hero opens on Ask Remi; its card's second tab is the calculator. */
const openCalculator = (page: Page) => page.locator(".mkt-try").getByRole("radio", { name: "Calculator" }).click();

/**
 * Records, in the page, when the panel appears and disappears (performance.now()), so the hover
 * timings are measured where they happen. A timer can only fire late under load, never early, so
 * lower bounds on these times hold on a busy machine.
 */
async function watchViewport(page: Page) {
  await page.evaluate(() => {
    const log: { at: number; open: boolean }[] = [];
    (window as unknown as { panelLog: typeof log }).panelLog = log;
    let open = Boolean(document.querySelector(".nav-menu__viewport"));
    new MutationObserver(() => {
      const now = Boolean(document.querySelector(".nav-menu__viewport[data-state=open]"));
      if (now !== open) { open = now; log.push({ at: performance.now(), open }); }
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
  });
}
const panelLog = (page: Page) => page.evaluate(() => (window as unknown as { panelLog: { at: number; open: boolean }[] }).panelLog);
const now = (page: Page) => page.evaluate(() => performance.now());

test.describe("desktop navigation menu", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("opens from the keyboard, runs Tab through the panel, and Escape closes it back onto its trigger", async ({ page }) => {
    const errors = trackErrors(page);
    await skipIntro(page);
    await page.goto("/");
    const send = trigger(page, "Send money");
    await expect(send).toHaveAttribute("aria-expanded", "false");
    await send.focus();
    // A visible focus ring on the trigger.
    expect(await send.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");

    for (const key of ["Enter", "Space", "ArrowDown"] as const) {
      await send.focus();
      await page.keyboard.press(key);
      await expect(send, key).toHaveAttribute("aria-expanded", "true");
      await expect(viewport(page)).toBeVisible();
      // ArrowDown also moves into the panel, as on a menu button.
      if (key === "ArrowDown") await expect(page.locator(".mkt-panel[data-panel=send] .mkt-featured")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(send).toHaveAttribute("aria-expanded", "false");
      await expect(send).toBeFocused();
    }

    await page.keyboard.press("Enter");
    const panel = page.locator(".mkt-panel[data-panel=send]");
    await expect(panel).toBeVisible();
    // Tab goes into the panel: the featured card, then the four links, then the currencies.
    await page.keyboard.press("Tab");
    await expect(panel.locator(".mkt-featured")).toBeFocused();
    for (const name of ["Send money abroad", "How fees work", "Check a rate", "Track a transfer", "NGN", "GHS", "USD"]) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? "")).toMatch(new RegExp(`^${name}`));
    }
    // Past the last currency, Tab leaves the panel for the next top item.
    await page.keyboard.press("Tab");
    await expect(trigger(page, "Your account")).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator(".mkt-panel[data-panel=send]").getByRole("link", { name: /USD/ })).toBeFocused();
    // One link per currency money can be sent to (from the corridors), to the send money page with that currency chosen.
    const destinations = panel.getByRole("list", { name: "Where you can send" }).getByRole("link");
    await expect(destinations).toHaveCount(3);
    expect(await destinations.evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual(
      ["/send-money?to=NGN", "/send-money?to=GHS", "/send-money?to=USD"]);
    // While open, the bar is solid and the open item is a soft lilac pill.
    await expect(page.locator(".mkt-header")).toHaveAttribute("data-menu", "send");
    expect(await send.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(243, 239, 255)");
    await expectNoA11yViolations(page);

    await page.keyboard.press("Escape");
    await expect(viewport(page)).toHaveCount(0);
    await expect(send).toBeFocused();
    expect(errors).toEqual([]);
  });

  test("hover opens a panel after a short pause, moves between panels without closing, and closes a little after the pointer leaves", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/");
    await watchViewport(page);
    const send = trigger(page, "Send money");
    const account = trigger(page, "Your account");

    const box = (await send.boundingBox())!;
    const entered = await now(page);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 2 });
    await expect(send).toHaveAttribute("aria-expanded", "true");
    const opened = (await panelLog(page)).find((entry) => entry.open)!;
    expect(opened.at - entered, "opened before the hover pause").toBeGreaterThanOrEqual(70);

    // Across to the second trigger: the panel switches and never closes on the way.
    const second = (await account.boundingBox())!;
    await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2, { steps: 4 });
    await expect(account).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".mkt-panel[data-panel=account]")).toBeVisible();
    await expect(send).toHaveAttribute("aria-expanded", "false");
    expect((await panelLog(page)).filter((entry) => !entry.open), "the panel closed while switching").toEqual([]);

    // Into the panel and out of the header: it stays while the pointer is on it, then closes.
    await page.mouse.move(second.x + 40, 300, { steps: 4 });
    await expect(page.locator(".mkt-panel[data-panel=account]")).toBeVisible();
    const left = await now(page);
    await page.mouse.move(720, 860, { steps: 2 });
    await expect(viewport(page)).toHaveCount(0);
    const closed = (await panelLog(page)).find((entry) => !entry.open)!;
    expect(closed.at - left, "closed before the hover grace period").toBeGreaterThanOrEqual(180);
  });

  test("a currency link goes to the send money page with that currency chosen, and the pages mark where you are", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/");
    await trigger(page, "Send money").click();
    await page.locator(".mkt-panel[data-panel=send]").getByRole("link", { name: /GHS/ }).click();
    await expect(page).toHaveURL(/\/send-money\?to=GHS$/);
    await expect(viewport(page)).toHaveCount(0);
    await expect(quoteRegion(page).getByRole("combobox", { name: "Recipient gets currency" })).toHaveText(/GHS/);
    await expect(quoteRegion(page).getByText("1 GBP = 19.4 GHS")).toBeVisible();
    // Another currency from the menu on the same page follows the address.
    await trigger(page, "Send money").click();
    await page.locator(".mkt-panel[data-panel=send]").getByRole("link", { name: /USD/ }).click();
    await expect(page).toHaveURL(/\?to=USD$/);
    await expect(quoteRegion(page).getByRole("combobox", { name: "Recipient gets currency" })).toHaveText(/USD/);

    // On the send money page, its panel item is marked and its link carries aria-current.
    await page.goto("/send-money");
    await expect(trigger(page, "Send money")).toHaveAttribute("data-current", "true");
    await trigger(page, "Send money").click();
    await expect(page.locator(".mkt-panel[data-panel=send]").getByRole("link", { name: /^Send money abroad To a bank account/ })).toHaveAttribute("aria-current", "page");
    // A plain top item carries aria-current itself; the panel holding the same page is not marked twice.
    await page.goto("/pricing");
    await expect(banner(page).getByRole("link", { name: "Pricing" })).toHaveAttribute("aria-current", "page");
    await expect(trigger(page, "Send money")).not.toHaveAttribute("data-current");
  });

  test("with reduced motion a panel appears at once, without the drop", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await trigger(page, "Send money").click();
    await expect(viewport(page)).toBeVisible();
    const animations = await page.evaluate(() => document.getAnimations().filter((animation) => (animation.effect as KeyframeEffect | null)?.target?.closest?.(".nav-menu")).length);
    expect(animations).toBe(0);
  });
});

test.describe("header on scroll", () => {
  for (const width of [1440, 390]) {
    test(`at ${width}px it steps out of the way while scrolling down and comes back on the way up`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await skipIntro(page);
      await page.goto("/");
      const header = page.locator(".mkt-header");
      const bottom = () => header.locator(".mkt-header__surface").evaluate((element) => element.getBoundingClientRect().bottom);
      // A jump (a link, a script) never hides it: only the person's own scrolling does.
      await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
      await page.waitForTimeout(150);
      await expect(header).not.toHaveAttribute("data-hidden");
      await page.mouse.move(width / 2, 450);
      for (let step = 0; step < 4; step += 1) await page.mouse.wheel(0, 60);
      await expect(header).toHaveAttribute("data-hidden", "true");
      await expect.poll(bottom).toBeLessThanOrEqual(0);
      await page.mouse.wheel(0, -40);
      await expect(header).not.toHaveAttribute("data-hidden");
      await expect.poll(bottom).toBeGreaterThan(0);
    });
  }

  test("it stays while a panel is open, while keyboard focus is in it, and always with reduced motion", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await skipIntro(page);
    await page.goto("/");
    const header = page.locator(".mkt-header");
    await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
    await trigger(page, "Send money").focus();
    await page.mouse.move(720, 600);
    for (let step = 0; step < 6; step += 1) await page.mouse.wheel(0, 80);
    await page.waitForTimeout(300);
    await expect(header).not.toHaveAttribute("data-hidden");
    await page.keyboard.press("Enter");
    for (let step = 0; step < 6; step += 1) await page.mouse.wheel(0, 80);
    await page.waitForTimeout(300);
    await expect(header).not.toHaveAttribute("data-hidden");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.mouse.move(720, 600);
    for (let step = 0; step < 10; step += 1) await page.mouse.wheel(0, 120);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(600);
    await expect(header).not.toHaveAttribute("data-hidden");
  });
});

test.describe("phone menu and Send money button", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the menu groups the two panels in an accordion of 56 px rows, with Log in and Sign up pinned at the foot", async ({ page }) => {
    const errors = trackErrors(page);
    await skipIntro(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    const sheet = page.getByRole("dialog", { name: "Menu" });
    const nav = sheet.getByRole("navigation", { name: "Main" });
    const send = nav.getByRole("button", { name: "Send money" });
    const account = nav.getByRole("button", { name: "Your account" });
    // The sheet is the whole screen.
    await expect.poll(() => sheet.evaluate((element) => { const r = element.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })).toEqual([0, 0, 390, 844]);
    for (const row of [send, account, nav.getByRole("link", { name: "Pricing" }), nav.getByRole("link", { name: "Help" })]) {
      expect(Math.round((await row.boundingBox())!.height)).toBeGreaterThanOrEqual(56);
    }
    await expect(send).toHaveAttribute("aria-expanded", "false");
    await send.click();
    await expect(send).toHaveAttribute("aria-expanded", "true");
    await expect(nav.getByRole("link", { name: /^Send money abroad/ })).toBeVisible();
    await expect(nav.getByRole("list", { name: "Where you can send" }).getByRole("link")).toHaveCount(3);
    // One group at a time.
    await account.click();
    await expect(account).toHaveAttribute("aria-expanded", "true");
    await expect(send).toHaveAttribute("aria-expanded", "false");
    await expect(nav.getByRole("link", { name: /^Ways to pay/ })).toBeVisible();
    // The account buttons stay at the foot of the screen while the list scrolls.
    const signUp = sheet.getByRole("link", { name: "Sign up" });
    const logIn = sheet.getByRole("link", { name: "Log in" });
    expect(Math.round((await signUp.boundingBox())!.y + (await signUp.boundingBox())!.height)).toBeGreaterThan(844 - 40);
    await expect(logIn).toBeInViewport();
    await send.click();
    await nav.evaluate((element) => element.scrollTo({ top: element.scrollHeight }));
    expect(Math.round((await signUp.boundingBox())!.y + (await signUp.boundingBox())!.height)).toBeGreaterThan(844 - 40);
    // The arrow keys move between the two groups.
    await send.focus();
    await page.keyboard.press("ArrowDown");
    await expect(account).toBeFocused();
    await expectNoA11yViolations(page);
    // Following a link closes the menu.
    await nav.getByRole("link", { name: "Help" }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(sheet).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("a Send money button waits at the foot of the screen once the first scene has scrolled away, and steps aside over the footer", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/");
    const sticky = page.locator(".mkt-sticky-send").getByRole("link", { name: "Send money" });
    await expect(sticky).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: document.querySelector(".mkt-hero")!.getBoundingClientRect().bottom + window.scrollY + 40, behavior: "instant" }));
    await expect(sticky).toBeVisible();
    await expect(sticky).toHaveAttribute("href", "/register");
    expect(Math.round((await sticky.boundingBox())!.y + (await sticky.boundingBox())!.height)).toBeGreaterThan(844 - 40);
    await expectNoA11yViolations(page);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await expect(sticky).toBeHidden();
    // On an inner page too, after its photo header.
    await page.goto("/pricing");
    await expect(sticky).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: 1200, behavior: "instant" }));
    await expect(sticky).toBeVisible();
  });
});

test.describe("quote card: corridors and hold", () => {
  test("the corridors are one-way: no swap, and each sending currency offers only the currencies it can be sent to", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/");
    await openCalculator(page);
    const quote = quoteRegion(page);
    await expect(quote.getByLabel("Recipient gets", { exact: true })).toHaveValue("198,500.00");
    await expect(quote.getByRole("button", { name: "Swap the currencies" })).toHaveCount(0);
    await quote.getByRole("combobox", { name: "You send currency" }).click();
    await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["GBP British pound", "USD US dollar"]);
    await page.getByRole("option", { name: /^USD/ }).click();
    await expect(quote.getByText("1 USD = 1,575 NGN")).toBeVisible();
    await quote.getByRole("combobox", { name: "Recipient gets currency" }).click();
    await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["NGN Nigerian naira"]);
    await page.keyboard.press("Escape");
    await expectNoA11yViolations(page);
  });

  test("a quiet countdown shows the time left, and an expired quote asks to be refreshed", async ({ page }) => {
    await skipIntro(page);
    await page.addInitScript((key) => { try { sessionStorage.setItem(key, "4000"); } catch { /* storage blocked */ } }, MOCK_QUOTE_TTL_KEY);
    await page.goto("/");
    await openCalculator(page);
    const quote = quoteRegion(page);
    await expect(quote.getByText(/^0:0[0-4] left$/)).toBeVisible();
    // The countdown is for the eye; assistive technology reads the time it is held until.
    await expect(quote.locator(".mkt-quote__left")).toHaveAttribute("aria-hidden", "true");
    await expect(quote.getByText("This example quote has expired.")).toBeVisible({ timeout: 8000 });
    await expect(quote.locator(".mkt-quote__result")).toHaveAttribute("data-expired", "true");
    await expectNoA11yViolations(page);
    await page.evaluate((key) => sessionStorage.setItem(key, String(30 * 60_000)), MOCK_QUOTE_TTL_KEY);
    await quote.getByRole("button", { name: "Get a new quote" }).click();
    await expect(quote.getByText(/^Quote held until \d{2}:\d{2}$/)).toBeVisible();
    await expect(quote.getByText(/^\d{1,2}:\d{2} left$/)).toBeVisible();
    await expect(quote.locator(".mkt-quote__result")).not.toHaveAttribute("data-expired");
  });
});

test.describe("carousels", () => {
  test("on a phone the safety tiles step with previous and next, swipe and arrow keys, and the buttons turn off at the ends", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await skipIntro(page);
    await page.goto("/");
    const carousel = page.locator(".mkt-safety .mkt-carousel");
    const track = carousel.getByRole("list", { name: "Keeping your account safe" });
    const previous = carousel.getByRole("button", { name: "Previous" });
    const next = carousel.getByRole("button", { name: "Next" });
    const scrollLeft = () => track.evaluate((element) => Math.round(element.scrollLeft));
    await track.scrollIntoViewIfNeeded();
    await expect(previous).toHaveAttribute("aria-disabled", "true");
    await expect(next).toHaveAttribute("aria-disabled", "false");
    await expect(carousel).toHaveAttribute("data-fade-end", "true");

    await next.click();
    await expect.poll(scrollLeft).toBeGreaterThan(200);
    await expect(previous).toHaveAttribute("aria-disabled", "false");
    await expect(carousel).toHaveAttribute("data-fade-start", "true");
    await next.click();
    await expect(next).toHaveAttribute("aria-disabled", "true");
    // The button that reached the end keeps focus.
    await expect(next).toBeFocused();
    await previous.click();
    await previous.click();
    await expect.poll(scrollLeft).toBe(0);

    // The row takes focus and scrolls with the arrow keys; it never moves on its own.
    await track.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(scrollLeft).toBeGreaterThan(0);
    // Once the key's scroll has snapped to a card, the row stays where it is.
    await page.waitForFunction((element) => new Promise<boolean>((resolve) => {
      const x = element!.scrollLeft;
      setTimeout(() => resolve(element!.scrollLeft === x), 300);
    }), await track.elementHandle());
    const settled = await scrollLeft();
    await page.waitForTimeout(1500);
    expect(await scrollLeft()).toBe(settled);
    await expectNoA11yViolations(page);
  });

  test("where every card fits, there are no buttons and the row is an ordinary list", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(page.locator(".mkt-carousel__button")).toHaveCount(0);
    await expect(page.locator(".mkt-carousel__track[tabindex]")).toHaveCount(0);
  });
});
