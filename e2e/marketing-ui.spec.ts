import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, settleAnimations, trackErrors } from "./helpers";

// The public site's landing page and shared UI: the hero's live quote (the page's one calculator)
// keeps clear of the subject, the product tiles, the quote anatomy and the corridors come from the
// same API data, no image is ever a blank box, the page stays within its height budget, the header
// takes the right tone and never covers what a jump lands on, hover styles only apply where there
// is a pointer that hovers, the calculator reads as a matched pair, placeholders are one labelled
// component, and nothing shifts while the page scrolls.
// See docs/MARKETING-MOTION.md.

const skipIntro = (page: Page) => page.addInitScript(() => { try { sessionStorage.setItem("remi.mkt.intro", "1"); } catch { /* storage blocked */ } });
const quoteRegion = (page: Page) => page.getByRole("region", { name: "Try an example quote" });
/** The landing hero opens on Ask Remi; this switches its card to the calculator (elsewhere it is already there). */
const openCalculator = async (page: Page) => {
  const tab = page.locator(".mkt-try").getByRole("radio", { name: "Calculator" });
  if (await tab.count() && (await tab.getAttribute("aria-checked")) !== "true") await tab.click();
};
const quoteReady = async (page: Page) => {
  await openCalculator(page);
  await expect(quoteRegion(page).getByLabel("Recipient gets", { exact: true })).toHaveValue("198,500.00");
};
const jumpTo = (page: Page, top: number | string) => page.evaluate((target) => {
  const y = typeof target === "number" ? target : document.querySelector(target)!.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: y, behavior: "instant" });
}, top);

test.describe("hero: Remi and the live quote in the first screen", () => {
  // The protected area: the subject's face, hands and phone across the whole hero loop (the clip
  // cross-fades through a second pose), in pixels of the 1920 by 1080 poster.
  const SUBJECT = { left: 1130, top: 90, right: 1670, bottom: 800 };
  for (const [width, height] of [[1024, 768], [1280, 800], [1440, 900], [1680, 1050], [1920, 1080]] as const) {
    test(`at ${width} by ${height} the hero card is in the first screen and never covers the subject's face, hands or phone`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await skipIntro(page);
      await page.goto("/");
      // It opens on Remi: the example questions are on screen without scrolling.
      await expect(page.getByRole("region", { name: "Ask Remi" }).getByRole("button", { name: "Send £100 to Mum in Nigeria" })).toBeInViewport({ ratio: 1 });
      await quoteReady(page);
      await settleAnimations(page);
      const subject = await page.locator(".mkt-hero__still").evaluate((img, box) => {
        const rect = img.getBoundingClientRect();
        const scale = Math.max(rect.width / 1920, rect.height / 1080);
        const [px, py] = getComputedStyle(img).objectPosition.split(" ").map((value) => parseFloat(value) / 100);
        const x = rect.left + (rect.width - 1920 * scale) * px!;
        const y = rect.top + (rect.height - 1080 * scale) * py!;
        return { left: x + box.left * scale, top: y + box.top * scale, right: x + box.right * scale, bottom: y + box.bottom * scale };
      }, SUBJECT);
      const card = (await page.locator(".mkt-try").boundingBox())!;
      const covers = card.x < subject.right && card.x + card.width > subject.left && card.y < subject.bottom && card.y + card.height > subject.top;
      expect(covers, `card ${JSON.stringify(card)} covers the subject at ${JSON.stringify(subject)}`).toBe(false);
      // The answer to "how much will they get?" is on screen without scrolling.
      await expect(quoteRegion(page).getByLabel("Recipient gets", { exact: true })).toBeInViewport({ ratio: 1 });
      await expect(quoteRegion(page).getByRole("term").filter({ hasText: "Exchange rate" })).toBeInViewport();
    });
  }

  test("the quote card is interactive and API-driven: amount, currencies, fee, rate, arrival and how long it is held", async ({ page }) => {
    const errors = trackErrors(page);
    await skipIntro(page);
    await page.goto("/");
    await quoteReady(page);
    const quote = quoteRegion(page);
    await expect(quote.getByText(/^Quote held until \d{2}:\d{2}$/)).toBeVisible();
    await expect(quote.getByText("1 GBP = 2,000 NGN")).toBeVisible();
    await quote.getByLabel("You send", { exact: true }).fill("250");
    await expect(quote.getByLabel("Recipient gets", { exact: true })).toHaveValue("497,140.00");
    await expect(quote.getByText("1.43 GBP")).toBeVisible();
    // The same quote drives the anatomy further down: one state for the page.
    await expect(page.locator(".mkt-anatomy__row[data-callout=gets] .mkt-anatomy__value")).toHaveText("497,140.00 NGN");
    await quote.getByRole("combobox", { name: "Recipient gets currency" }).click();
    // Only the currencies GBP can be sent to are offered.
    await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["NGN Nigerian naira", "GHS Ghanaian cedi", "USD US dollar"]);
    await page.getByRole("option", { name: /^GHS/ }).click();
    await expect(quote.getByText("1 GBP = 19.4 GHS")).toBeVisible();
    await expect(quote.getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/register");
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("there is one calculator on the landing page", async ({ page }) => {
    await page.goto("/");
    await openCalculator(page);
    await expect(page.locator(".mkt-quote")).toHaveCount(1);
    await expect(page.getByRole("textbox", { name: "You send" })).toHaveCount(1);
    await expect(page.locator(".mkt-hero .mkt-quote")).toHaveCount(1);
  });

  test("on a phone: the headline, then the quote card, then the portrait still", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const order = await page.locator(".mkt-hero__title, .mkt-hero__card, .mkt-hero__panel").evaluateAll((elements) => elements.map((element) => [element.className, Math.round(element.getBoundingClientRect().top)] as const));
    expect(order.map(([name]) => name)).toEqual(["mkt-hero__title", "mkt-hero__card", "mkt-hero__panel"]);
    expect(order[0]![1]).toBeLessThan(order[1]![1]);
    expect(order[1]![1]).toBeLessThan(order[2]![1]);
  });
});

test.describe("landing scenes", () => {
  test("Ask Remi: each example question gets Remi's answer, with figures from the example quote and nothing that can pay", async ({ page }) => {
    const errors = trackErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const ask = page.getByRole("region", { name: "Ask Remi", exact: true });
    await expect(ask.getByText("Pick a question to see how I answer.")).toBeVisible();
    await expect(ask.getByRole("group", { name: "Example questions" }).getByRole("button")).toHaveCount(4);

    // A payment: the slip with the masked account and the quote's figures; the PIN stays in the account.
    await ask.getByRole("button", { name: "Send £100 to Mum in Nigeria" }).click();
    await expect(ask.getByText("Send £100 to Mum in Nigeria")).toBeVisible();
    await expect(ask.getByText("Payment slip to Mum")).toBeVisible();
    await expect(ask.getByText("Demo Bank, account ending 3318")).toBeVisible();
    await expect(ask.getByRole("definition").filter({ hasText: "198,500.00 NGN" })).toBeVisible();
    await expect(ask.getByText("In your account, you confirm a slip with your PIN.")).toBeVisible();
    await expect(ask.getByRole("button", { name: /Confirm|Pay/ })).toHaveCount(0);
    await expect(ask.getByRole("link", { name: "Open a Remi account" })).toHaveAttribute("href", "/register");
    await expectNoA11yViolations(page);

    // A conversion: the backend's quote for 200 GBP, and the calculator now shows the same quote.
    await ask.getByRole("button", { name: "How much is £200 in naira?" }).click();
    await expect(ask.getByText(/200\.00 GBP gets your recipient .* NGN today\./)).toBeVisible();
    await page.locator(".mkt-try").getByRole("radio", { name: "Calculator" }).click();
    await expect(quoteRegion(page).getByLabel("You send", { exact: true })).toHaveValue("200.00");
    await page.locator(".mkt-try").getByRole("radio", { name: "Ask Remi" }).click();

    // A rate to another currency, and tracking, which a visitor can only see as an example.
    await ask.getByRole("button", { name: "What's today's rate to Ghana?" }).click();
    await expect(ask.getByText("Today's rate is 1 GBP = 19.4 GHS.", { exact: false })).toBeVisible();
    await ask.getByRole("button", { name: "Where's my last transfer?" }).click();
    await expect(ask.getByText("In your account I'd show your own transfer.", { exact: false })).toBeVisible();
    await expect(ask.locator("[aria-current=step]")).toHaveText("Paying out to Ada's bank");
    await expect(ask.getByText("Nothing is sent.", { exact: false })).toBeVisible();
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("what people send money for: three photographs, each with a plain line", async ({ page }) => {
    await page.goto("/");
    const reasons = page.getByRole("list", { name: "What people send money for" });
    await expect(reasons.getByRole("listitem")).toHaveCount(3);
    for (const line of ["Family.", "School fees.", "A start."]) await expect(reasons.getByText(line)).toBeAttached();
    await expect(reasons.getByRole("img")).toHaveCount(3);
  });

  test("where you can send: one pill per currency from the API, code and name, each leading to send money with that currency chosen", async ({ page }) => {
    await page.goto("/");
    const pills = page.getByRole("list", { name: "Currencies you can send to" }).getByRole("link");
    await expect(pills).toHaveCount(3);
    for (const [index, [code, name]] of [["NGN", "Nigerian naira"], ["GHS", "Ghanaian cedi"], ["USD", "US dollar"]].entries()) {
      await expect(pills.nth(index)).toHaveText(`${code}${name}`);
      await expect(pills.nth(index)).toHaveAttribute("href", `/send-money?to=${code}`);
    }
  });

  test("the UK to Nigeria band joins the two photos with a 50 degree seam and one caption line each", async ({ page }) => {
    await page.goto("/");
    const band = page.getByRole("figure", { name: "People sending and receiving money" });
    await expect(band.locator(".mkt-band__side")).toHaveCount(2);
    const seam = await band.locator(".mkt-band__side[data-side=sender]").evaluate((sender) => {
      // The seam is the clip path's third point: (100% minus the run) at the foot of the band.
      const clip = getComputedStyle(sender).clipPath;
      const run = parseFloat(/100% - ([\d.]+)px/.exec(clip)?.[1] ?? "NaN");
      return { height: sender.getBoundingClientRect().height, run };
    });
    expect(Math.abs(seam.height / seam.run - Math.tan((50 * Math.PI) / 180))).toBeLessThan(0.02);
    // Each caption sits under its own photo: the sender's at the photo's left edge, the
    // recipient's where the seam meets the foot of the band.
    const captions = await band.evaluate((figure) => {
      const box = (selector: string) => figure.querySelector(selector)!.getBoundingClientRect();
      const sender = box("[data-side=sender].mkt-band__side");
      const recipientSide = figure.querySelector<HTMLElement>("[data-side=recipient].mkt-band__side")!;
      return { senderLeft: sender.left, senderBottom: sender.bottom, recipientFoot: recipientSide.getBoundingClientRect().left,
        manchester: box(".mkt-band__captions [data-side=sender]").toJSON(), abuja: box(".mkt-band__captions [data-side=recipient]").toJSON() };
    });
    expect(Math.abs(captions.manchester.left - captions.senderLeft)).toBeLessThan(1);
    expect(Math.abs(captions.abuja.left - captions.recipientFoot)).toBeLessThan(1);
    expect(captions.manchester.top).toBeGreaterThan(captions.senderBottom);
    await expect(band.getByText("Manchester", { exact: true })).toBeVisible();
    await expect(band.getByText("Abuja", { exact: true })).toBeVisible();
  });

  test("safety: three tiles with brand icons and the money-protection slot as an Important information card", async ({ page }) => {
    await page.goto("/");
    const safety = page.getByRole("region", { name: "Keeping your account safe" });
    for (const title of ["Keep codes to yourself", "Check the name before you pay", "You can cancel before you pay"]) {
      await expect(safety.getByRole("heading", { level: 3, name: title })).toBeVisible();
    }
    // Icons are drawn to the brand rules: 24 px, outline, 1.75 px stroke, decorative.
    const icons = await safety.locator(".mkt-safety__tile svg").evaluateAll((svgs) => svgs.map((svg) => [svg.getAttribute("width"), svg.getAttribute("aria-hidden"), svg.querySelector("path")!.getAttribute("stroke-width")]));
    expect(icons).toEqual([["24", "true", "1.75"], ["24", "true", "1.75"], ["24", "true", "1.75"]]);
    const info = safety.getByRole("region", { name: "Important information" });
    await expect(info.getByRole("note")).toContainText("How customer money is protected");
    await expect(info.getByRole("note")).toContainText("How card and bank transfer payments for a transfer are protected");
  });

  test("top questions open in place and lead to the help page; the footer groups the legal slots in one block", async ({ page }) => {
    await page.goto("/");
    const help = page.getByRole("region", { name: "Common questions" });
    await expect(help.locator("summary")).toHaveCount(3);
    const answer = help.getByText("It depends on the amount and the currencies.");
    await expect(answer).toBeHidden();
    await help.locator("summary", { hasText: "How much does it cost?" }).click();
    await expect(answer).toBeVisible();
    await expect(help.getByRole("link", { name: "See all questions" })).toHaveAttribute("href", "/help");
    const footer = page.getByRole("contentinfo").getByRole("region", { name: "Important information" });
    await expect(footer.getByRole("note")).toContainText("Regulatory information: to be supplied by [client].");
    await expect(footer.getByRole("note")).toContainText("Company name, registered office and company number");
  });

  // Each idea said once: about 7,600 px at 1440 and 7,400 at 390 in December 2026, after the Ask
  // Remi hero replaced Meet Remi and the product tiles (the budgets were 8,100 and 9,300 before).
  // They leave a little room; growing past them means something is being said twice.
  for (const { width, height, budget, screens } of [{ width: 1440, height: 900, budget: 8100, screens: 9 }, { width: 390, height: 844, budget: 7800, screens: 9 }]) {
    test(`at ${width} by ${height} the landing page is within its height budget (about ${screens} screens)`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/");
      await quoteReady(page);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(budget);
    });
  }

  test("on a phone the story's steps, the reasons and the safety tiles are swipeable rows, the next card peeking, the page never sideways", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    // The intro holds the quote card's entrance; skip it so the scan sees the settled page.
    await skipIntro(page);
    await page.goto("/");
    await quoteReady(page);
    for (const [row, card] of [[".mkt-story__steps", ".mkt-story__step"], [".mkt-reasons__list", ".mkt-reasons__item"], [".mkt-safety__tiles", ".mkt-safety__tile"]]) {
      const shape = await page.locator(row).evaluate((element, selector) => {
        const cards = element.querySelectorAll(selector);
        return { scrolls: element.scrollWidth > element.clientWidth, snap: getComputedStyle(element).scrollSnapType, nextLeft: cards[1]!.getBoundingClientRect().left };
      }, card);
      expect(shape.scrolls, `${row} scrolls sideways`).toBe(true);
      expect(shape.snap).toContain("x");
      expect(shape.nextLeft, `the second card in ${row} peeks in`).toBeLessThan(390);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    // The steps row is reachable from the keyboard.
    await expect(page.getByRole("list", { name: "Steps" })).toHaveAttribute("tabindex", "0");
    await expectNoA11yViolations(page);
  });

  test("the pinned story is about 2.2 screens and shows where you are in it", async ({ page }) => {
    await page.goto("/");
    const height = await page.locator(".mkt-story").evaluate((element) => element.getBoundingClientRect().height);
    expect(height / 900).toBeGreaterThan(2);
    expect(height / 900).toBeLessThan(2.4);
    await expect(page.locator(".mkt-story__progress")).toBeVisible();
  });
});

/**
 * Every photograph the page draws (images in a hidden layout are not drawn): loaded, or with a
 * coloured surface behind it (its frame, panel or scene), so it is never a blank box.
 */
async function imageStates(page: Page) {
  return page.locator(".mkt-main img[src^='/media/']").evaluateAll((images) => images.filter((img) => img.getClientRects().length > 0).map((element) => {
    const img = element as HTMLImageElement;
    let placeholder = false;
    for (let box = img.parentElement; box && !placeholder; box = box.parentElement) {
      const background = getComputedStyle(box).backgroundColor;
      placeholder = background !== "rgba(0, 0, 0, 0)" && background !== "transparent";
    }
    const rect = img.getBoundingClientRect();
    return { src: img.currentSrc || img.src, loaded: img.complete && img.naturalWidth > 0, placeholder, sized: rect.width > 0 && rect.height > 0 };
  }));
}

test.describe("images are never blank boxes", () => {
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`after a fast scroll to the end and back (${reducedMotion} motion), every photo is loaded or shows its placeholder`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await skipIntro(page);
      await page.goto("/");
      await quoteReady(page);
      await jumpTo(page, 1_000_000);
      await page.waitForTimeout(100);
      await jumpTo(page, 0);
      for (const image of await imageStates(page)) {
        expect(image.sized, `${image.src} has no box`).toBe(true);
        expect(image.loaded || image.placeholder, `${image.src} is a blank box`).toBe(true);
      }
      // Scrolled through at reading pace, every photo has loaded.
      const end = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < end; y += 700) { await jumpTo(page, y); await page.waitForTimeout(80); }
      await expect.poll(async () => (await imageStates(page)).every((image) => image.loaded), { timeout: 8000 }).toBe(true);
    });
  }
});

test.describe("header", () => {
  const SECTIONS = [
    { selector: ".mkt-hero", tone: "light" }, { selector: ".mkt-story", tone: "violet" },
    { selector: ".mkt-anatomy", tone: "light" }, { selector: ".mkt-corridors", tone: "light" }, { selector: ".mkt-safety", tone: "light" },
    { selector: ".mkt-help", tone: "light" }, { selector: ".mkt-closing", tone: "dark" }, { selector: ".mkt-footer", tone: "dark" },
  ];
  for (const width of [1440, 390]) {
    test(`at ${width}px it takes the tone of each landing section as the section reaches it`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await skipIntro(page);
      await page.goto("/");
      const header = page.locator(".mkt-header");
      for (const { selector, tone } of SECTIONS) {
        await jumpTo(page, selector);
        await expect(header, selector).toHaveAttribute("data-tone", tone);
      }
    });
  }

  test("on an inner page it is light on the page's own ground at the top, dark over the photo header and light over the page body", async ({ page }) => {
    await page.goto("/pricing");
    const header = page.locator(".mkt-header");
    // The photo header is a panel below the bar, so at the top the bar sits on the white page.
    await expect(header).toHaveAttribute("data-tone", "light");
    await jumpTo(page, ".mkt-page-hero");
    await expect(header).toHaveAttribute("data-tone", "dark");
    await jumpTo(page, ".mkt-page-body");
    await expect(header).toHaveAttribute("data-tone", "light");
    await expect(header).toHaveAttribute("data-scrolled", "true");
  });

  for (const width of [1440, 390]) {
    test(`at ${width}px a jump to a heading lands it below the glass header, with room to spare`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/help#topic-sending");
      const heading = page.getByRole("heading", { name: "Sending money" });
      await expect(heading).toBeInViewport();
      // The page scrolls smoothly, and the jump to the hash can still be travelling when the
      // heading first enters the viewport: measure where it lands, once scrolling has stopped.
      await page.waitForFunction(() => new Promise<boolean>((resolve) => {
        const y = window.scrollY;
        setTimeout(() => resolve(window.scrollY === y), 150);
      }));
      const headerBottom = await page.locator(".mkt-header").evaluate((element) => element.getBoundingClientRect().bottom);
      const top = await heading.evaluate((element) => element.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(headerBottom + 8);
      expect(top).toBeLessThan(headerBottom + 80);
    });
  }
});

test("hover styles only apply where the pointer can hover, so they never stick after a tap", async ({ page }) => {
  await page.goto("/");
  const { hover, ungated } = await page.evaluate(() => {
    const found = { hover: 0, ungated: [] as string[] };
    const visit = (rules: CSSRuleList, gated: boolean) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSMediaRule) visit(rule.cssRules, gated || /\(hover:\s*hover\)/.test(rule.conditionText));
        else if (rule instanceof CSSStyleRule) {
          if (!rule.selectorText.includes(":hover") || !rule.selectorText.includes(".mkt")) continue;
          found.hover += 1;
          if (!gated) found.ungated.push(rule.selectorText);
        } else if ("cssRules" in rule) visit((rule as CSSGroupingRule).cssRules, gated);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules, false);
    return found;
  });
  expect(hover, "marketing hover rules found").toBeGreaterThan(8);
  expect(ungated).toEqual([]);
});

test.describe("calculator", () => {
  for (const { width, path, cta } of [{ width: 1440, path: "/send-money", cta: "Sign up to send money" }, { width: 390, path: "/send-money", cta: "Sign up to send money" }, { width: 1440, path: "/", cta: "Send money" }]) {
    test(`on ${path} at ${width}px the two amounts are a matched pair, grouped, with the action on the grid`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await openCalculator(page);
      const quote = page.getByRole("region", { name: "Try an example quote" });
      const send = quote.getByLabel("You send", { exact: true });
      const gets = quote.getByLabel("Recipient gets", { exact: true });
      await expect(gets).toHaveValue("198,500.00", { timeout: 15_000 });
      await expect(send).toHaveValue("100.00");
      // On / the calculator has just been switched to: measure it once it has settled.
      await settleAnimations(page);
      const [left, right] = await quote.locator(".money").evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().toJSON()));
      expect(Math.abs(left!.width - right!.width)).toBeLessThan(1);
      expect(Math.abs(left!.height - right!.height)).toBeLessThan(1);
      const action = await quote.getByRole("link", { name: cta }).evaluate((element) => element.getBoundingClientRect().toJSON());
      // Under "Recipient gets", edge to edge (on a phone the fields stack, so it spans the column).
      expect(Math.abs(action.left - right!.left)).toBeLessThan(1);
      expect(Math.abs(action.right - right!.right)).toBeLessThan(1);

      // Typed amounts show as typed while editing, and grouped with two decimals once left.
      await send.fill("1250");
      await expect(send).toHaveValue("1250");
      await expect(gets).not.toHaveValue("198,500.00", { timeout: 15_000 });
      await expect(gets).toHaveValue(/^\d{1,3}(,\d{3})+\.\d{2}$/, { timeout: 15_000 });
      await send.blur();
      await expect(send).toHaveValue("1,250.00", { timeout: 10_000 });
      await send.focus();
      await expect(send).toHaveValue("1,250.00");
      await expectNoA11yViolations(page);
    });
  }
});

test.describe("placeholders for client content", () => {
  for (const path of ["/", "/pricing", "/about", "/legal/terms"]) {
    test(`on ${path} every one is the same labelled component, on light and dark grounds`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      const notes = page.locator(".mkt-placeholder");
      const count = await notes.count();
      expect(count).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        const note = notes.nth(index);
        await expect(note).toHaveRole("note");
        await expect(note.locator(".mkt-placeholder__label")).toHaveText("Awaiting client content");
        expect(await note.evaluate((element) => getComputedStyle(element, "::before").height)).toBe("8px");
      }
      // The footer's sits on Midnight: light text on a dark surface, not the light variant's.
      const footer = page.getByRole("contentinfo").locator(".mkt-placeholder");
      const colours = await footer.evaluate((element) => ({ text: getComputedStyle(element).color, surface: getComputedStyle(element).backgroundColor }));
      expect(colours.text).toBe("rgb(255, 255, 255)");
      expect(colours.surface).not.toBe(await notes.first().evaluate((element) => getComputedStyle(element).backgroundColor));
      await expectNoA11yViolations(page);
    });
  }
});

for (const { width, height } of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`at ${width}px scrolling the whole landing page shifts nothing: reveals and entrances move no layout`, async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      const store = window as unknown as { shifts: number };
      store.shifts = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) store.shifts += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/");
    await quoteReady(page);
    const end = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < end; y += Math.round(height * 0.7)) {
      await jumpTo(page, y);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => (window as unknown as { shifts: number }).shifts), "cumulative layout shift").toBe(0);
    expect(errors).toEqual([]);
  });
}
