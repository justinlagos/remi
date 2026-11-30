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
const quoteReady = (page: Page) => expect(quoteRegion(page).getByLabel("Recipient gets", { exact: true })).toHaveValue("198,500.00");
const jumpTo = (page: Page, top: number | string) => page.evaluate((target) => {
  const y = typeof target === "number" ? target : document.querySelector(target)!.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: y, behavior: "instant" });
}, top);

test.describe("hero: the live quote in the first screen", () => {
  // The protected area: the subject's face, hands and phone across the whole hero loop (the clip
  // cross-fades through a second pose), in pixels of the 1920 by 1080 poster.
  const SUBJECT = { left: 1130, top: 90, right: 1670, bottom: 800 };
  for (const [width, height] of [[1024, 768], [1280, 800], [1440, 900], [1680, 1050], [1920, 1080]] as const) {
    test(`at ${width} by ${height} the quote card is in the first screen and never covers the subject's face, hands or phone`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await skipIntro(page);
      await page.goto("/");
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
      const card = (await quoteRegion(page).boundingBox())!;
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
    await page.getByRole("option", { name: /^EUR/ }).click();
    await expect(quote.getByText(/^1 GBP = [\d.,]+ EUR$/)).toBeVisible();
    await expect(quote.getByRole("link", { name: "Send money" })).toHaveAttribute("href", "/register");
    await expectNoA11yViolations(page);
    expect(errors).toEqual([]);
  });

  test("there is one calculator on the landing page", async ({ page }) => {
    await page.goto("/");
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
  test("three product tiles, each with a heading, a link and a piece of the real screens", async ({ page }) => {
    await page.goto("/");
    const tiles = page.locator(".mkt-tile");
    await expect(tiles).toHaveCount(3);
    for (const [index, title] of ["Send money abroad", "Hold more than one currency", "Keep your recipients together"].entries()) {
      const tile = tiles.nth(index);
      await expect(tile.getByRole("heading", { level: 3 })).toHaveText(title);
      await expect(tile.getByRole("link")).toHaveCount(1);
      await expect(tile.getByRole("img", { name: /^Example Remi screen/ })).toBeVisible();
    }
    // Signal Lime only on Midnight.
    const lime = await tiles.evaluateAll((elements) => elements.map((tile) => getComputedStyle(tile.querySelector("a")!).color));
    expect(lime[1]).toBe("rgb(217, 255, 104)");
    expect(lime[0]).not.toBe("rgb(217, 255, 104)");
    expect(lime[2]).not.toBe("rgb(217, 255, 104)");
  });

  test("where you can send: one pill per currency from the API, code and name, each leading to send money", async ({ page }) => {
    await page.goto("/");
    const pills = page.getByRole("list", { name: "Currencies you can send to" }).getByRole("link");
    await expect(pills).toHaveCount(4);
    for (const [index, [code, name]] of [["GBP", "British pound"], ["EUR", "Euro"], ["USD", "US dollar"], ["NGN", "Nigerian naira"]].entries()) {
      await expect(pills.nth(index)).toHaveText(`${code}${name}`);
      await expect(pills.nth(index)).toHaveAttribute("href", "/send-money");
    }
  });

  test("the UK to Nigeria band joins the two photos with a 50 degree seam and one caption line each", async ({ page }) => {
    await page.goto("/");
    const band = page.getByRole("figure", { name: "People sending and receiving money" });
    await expect(band.locator(".mkt-band__side")).toHaveCount(2);
    const seam = await band.locator("[data-side=sender]").evaluate((sender) => {
      // The seam is the clip path's third point: (100% minus the run) at the foot of the band.
      const clip = getComputedStyle(sender).clipPath;
      const run = parseFloat(/100% - ([\d.]+)px/.exec(clip)?.[1] ?? "NaN");
      return { height: sender.getBoundingClientRect().height, run };
    });
    expect(Math.abs(seam.height / seam.run - Math.tan((50 * Math.PI) / 180))).toBeLessThan(0.02);
    await expect(band.getByText("Manchester", { exact: true })).toBeVisible();
    await expect(band.getByText("Abuja", { exact: true })).toBeVisible();
  });

  test("at 1440 the landing page is at most eight screens tall", async ({ page }) => {
    await page.goto("/");
    await quoteReady(page);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(8 * 900);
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
    { selector: ".mkt-hero", tone: "light" }, { selector: ".mkt-tiles", tone: "light" }, { selector: ".mkt-story", tone: "violet" },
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

  test("on an inner page it is dark over the photo header and light over the page body", async ({ page }) => {
    await page.goto("/pricing");
    const header = page.locator(".mkt-header");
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
      const quote = page.getByRole("region", { name: "Try an example quote" });
      const send = quote.getByLabel("You send", { exact: true });
      const gets = quote.getByLabel("Recipient gets", { exact: true });
      await expect(gets).toHaveValue("198,500.00");
      await expect(send).toHaveValue("100.00");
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
      await expect(gets).not.toHaveValue("198,500.00");
      await expect(gets).toHaveValue(/^\d{1,3}(,\d{3})+\.\d{2}$/);
      await send.blur();
      await expect(send).toHaveValue("1,250.00");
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
