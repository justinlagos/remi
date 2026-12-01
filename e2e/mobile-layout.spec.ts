import { expect, test } from "./fixtures";
import { expectNoHorizontalScroll, settleAnimations } from "./helpers";

// Phone layout checks, 320 to 390 px wide, on the landing, pricing, send money, home, recipients,
// transaction, profile and send screens: nothing scrolls sideways, no word or figure is broken
// across two lines, no amount is cut off in its field, a status is never shortened, the quote
// anatomy's labels and figures never sit on top of each other, the quote's swap button covers no
// currency, label or figure, and the app's top bar fits on one line (symbol, Simulated, Send money,
// the bell and the account) with a 44 px target on the symbol, Send money and the bell.

const PAGES = [
  { path: "/", ready: "Recipient gets" },
  { path: "/pricing", ready: "Recipient gets" },
  { path: "/send-money", ready: "Recipient gets" },
  { path: "/profile", ready: "Your details" },
  { path: "/profile/payment-methods", ready: "Saved methods" },
  { path: "/recipients", ready: "Ada Example" },
  { path: "/transactions/trf_1", ready: "Transaction details" },
  { path: "/transactions/trf_3", ready: "Transfer status" },
  { path: "/send?recipient=rcp_1&amount=100", ready: "Total fees" },
] as const;

/** Text that must never break mid-word: headings, figures, labels beside figures and statuses. */
const WHOLE_WORDS = [
  "h1", "h2", ".row > dt", ".row__value", ".mkt-facts dt", ".mkt-facts dd", ".mkt-anatomy__label", ".mkt-anatomy__value",
  ".activity-row__amount", ".activity-row__secondary", ".status__label", ".money__label", ".page-header__actions",
].join(", ");

for (const width of [320, 360, 390]) {
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });

    for (const { path, ready } of PAGES) {
      test(`${path} has no broken words, clipped figures or overlapping text`, async ({ page }) => {
        await page.addInitScript(() => { try { sessionStorage.setItem("remi.mkt.intro", "1"); } catch { /* storage blocked */ } });
        await page.goto(path);
        await expect(page.getByText(ready, { exact: true }).first()).toBeVisible();
        if (ready === "Recipient gets") await expect(page.getByLabel("Recipient gets", { exact: true }).first()).toHaveValue("198,500.00");
        await settleAnimations(page);
        await expectNoHorizontalScroll(page);

        const problems = await page.evaluate((selector) => {
          const found: string[] = [];
          const shown = (element: Element) => {
            const box = element.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && getComputedStyle(element).visibility !== "hidden";
          };
          // A word drawn on two lines.
          for (const element of document.querySelectorAll(selector)) {
            if (!shown(element) || element.closest("[aria-hidden='true'], .sr-only")) continue;
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
              const node = walker.currentNode as Text;
              for (const match of node.data.matchAll(/\S{3,}/g)) {
                const range = document.createRange();
                range.setStart(node, match.index);
                range.setEnd(node, match.index + match[0].length);
                const lines = new Set([...range.getClientRects()].filter((rect) => rect.width > 1).map((rect) => Math.round(rect.top)));
                if (lines.size > 1) found.push(`"${match[0]}" breaks across lines`);
              }
            }
          }
          // An amount wider than its field, or a status cut short.
          for (const element of document.querySelectorAll<HTMLElement>(".money__amount, .status__label")) {
            if (shown(element) && element.scrollWidth > element.clientWidth + 1) found.push(`"${(element as HTMLInputElement).value ?? element.textContent}" is cut off`);
          }
          // An anatomy label and its figure drawn over each other.
          for (const row of document.querySelectorAll(".mkt-anatomy__line")) {
            const label = row.querySelector(".mkt-anatomy__label")?.getBoundingClientRect();
            const value = row.querySelector(".mkt-anatomy__value")?.getBoundingClientRect();
            if (!label || !value || !value.width) continue;
            const across = Math.min(label.right, value.right) - Math.max(label.left, value.left);
            const down = Math.min(label.bottom, value.bottom) - Math.max(label.top, value.top);
            if (across > 1 && down > 1) found.push(`"${row.textContent?.trim().slice(0, 40)}" overlaps`);
          }
          // The swap button covers no currency, label or figure.
          const swap = document.querySelector(".mkt-quote__swap");
          if (swap && shown(swap)) {
            const button = swap.getBoundingClientRect();
            for (const element of document.querySelectorAll(".mkt-quote .money__currency, .mkt-quote .money__label, .mkt-quote .money__amount")) {
              const range = document.createRange();
              range.selectNodeContents(element);
              const box = element.matches(".money__label") ? range.getBoundingClientRect() : element.getBoundingClientRect();
              const across = Math.min(box.right, button.right) - Math.max(box.left, button.left);
              const down = Math.min(box.bottom, button.bottom) - Math.max(box.top, button.top);
              if (across > 0 && down > 0) found.push(`the swap button covers "${element.textContent?.trim() || (element as HTMLInputElement).value}"`);
            }
          }
          // The symbol, Send money and the bell in the app's top bar are full touch targets.
          for (const selector of [".topbar__brand", ".topbar__send", ".topbar .bell"]) {
            const target = document.querySelector(selector);
            if (!target || !shown(target)) continue;
            const box = target.getBoundingClientRect();
            if (box.width < 44 || box.height < 44) found.push(`top bar ${selector} is ${Math.round(box.width)} by ${Math.round(box.height)}`);
          }
          // Everything in the top bar fits on one line inside the page, clear of the symbol.
          const bar = document.querySelector(".topbar");
          const end = document.querySelector(".topbar__end");
          const symbol = document.querySelector(".topbar__brand");
          if (bar && end && symbol && shown(bar)) {
            const items = [...end.children].filter(shown).map((item) => item.getBoundingClientRect());
            const tops = new Set(items.map((item) => Math.round(item.top + item.height / 2)));
            if (tops.size > 1) found.push("the top bar wraps");
            const right = Math.max(...items.map((item) => item.right));
            if (right > document.documentElement.clientWidth) found.push(`the top bar runs ${Math.round(right - document.documentElement.clientWidth)} px past the edge`);
            if (items.length && Math.min(...items.map((item) => item.left)) < symbol.getBoundingClientRect().right) found.push("the top bar overlaps the symbol");
          }
          return found;
        }, WHOLE_WORDS);
        expect(problems).toEqual([]);
      });
    }
  });
}
