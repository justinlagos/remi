# Transformation pass, December 2026

The brief: make Remi's conversation the product's signature, cut repetition, make the signed-in
home about sending, repeating and tracking, and prove the result with tests and measurements.
Brand colours, routes, the API contract and every security step stay as they are.

## Audit method

- Every public and signed-in route (32) at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px:
  horizontal overflow, tap targets, text under 12 px, heading order, console errors. axe
  (WCAG 2.0, 2.1 and 2.2 A and AA rules) at 390 and 1440. Full-page screenshots at 390 and 1440,
  first-screen screenshots at the other widths. The audit script is not in the repo; it uses only
  Playwright and `@axe-core/playwright`, both already dev dependencies.
- Load measurements in Playwright on a 390 px phone with the CPU slowed 4x and a 1.6 Mbps, 150 ms
  network (Lighthouse's slow 4G figures). Lighthouse itself could not be run in this environment,
  so these are lab figures from the browser's own performance entries, median of three runs.

## What the audit found

Automated checks were clean before any change: no overflow at any width, no console errors, no
axe violations on any route, one h1 per page, no skipped heading levels. The problems are in
structure, flow and loading.

| ID | Priority | Where | Observed |
|----|----------|-------|----------|
| H1 | High | /remi | Layout shift 0.48 on open (limit 0.1). The rate card's loading block is 88 px and the card 137 px; the payment slip and transfer status cards grow by 190 to 430 px after they appear. |
| H2 | High | /remi | Opening Remi drops a returning user into their latest conversation, scrolled to a slip paid days ago. No view of the people they send to, transfers in progress or a way to repeat one. |
| H3 | High | Landing hero | The hero is a calculator. Remi is described, not shown; the conversation sits one section down and cannot be tried. |
| H4 | High | Landing | Sending is explained three times (Meet Remi's three steps, three product tiles, the four-step phone story) and the same example quote is drawn four times. 10,164 px at 1440 (11 screens), 8,742 px at 390. |
| M1 | Medium | /login, /register | Layout shift 0.17 on phones: the logo is centred in a header row that shrinks when the form replaces its loading block. |
| M2 | Kept | Landing | "Awaiting client content" sits in the safety section as well as the footer. Kept on purpose: it is the slot for the money-protection statement that UK rules expect near marketing claims (docs/COMPLIANCE-UX.md row 24). It is labelled as missing, not presented as a claim. |
| M3 | Medium | Landing | One band with two photos is the only human story. Two approved-for-use photos (family, market trader) are unused. |
| M4 | Medium | /transactions | Layout shift 0.08: the rates panel loading block is 88 px shorter than the panel. |
| M5 | Medium | Signed-in pages | First paint of real content about 3.1 s and largest paint about 3.4 s on the slowed phone, because the whole screen waits for the session check. |
| L1 | Low | Footer, slips, Activity | Tap targets under 44 px on touch screens: footer links 32 px, "View transfer" 24 px, "See your limits" 20 px, skip link 40 px. (Inline links in sentences are exempt under WCAG 2.5.8.) |
| L2 | Low | Landing phone screens | 11 px text inside the phone illustrations. Decorative, but read aloud. |

Lab load figures before (390 px, slowed): landing LCP 1.26 s, CLS 0; /pricing LCP 3.63 s;
/remi LCP 3.38 s, CLS 0.48; /transactions LCP 3.46 s, CLS 0.08; /login CLS 0.17.

## Missing information for the product owner

These stay as marked placeholders. Nothing here is written by us.

- Regulatory status, firm name, registered office and company number.
- How customer money is protected (safeguarding), and how card and bank transfer payments are
  protected until payout.
- Legal documents: terms, privacy, cookies, complaints (pages exist, text to be supplied).
- Photography: every photo is a generated placeholder (`MediaStatus "placeholder-generated"`),
  to be replaced by the client's own shoot. See docs/CONTENT-TODO.md.
- Real corridors, fees and rates: the site shows the test system's quote and says so.

## What changed

| ID | Change | Result (same method as the audit) |
|----|--------|-----------------------------------|
| H1 | Loading blocks reserve the loaded height: Remi's rate card, payment slip, receipt, transfer timeline. | An open conversation: layout shift 0.48 to 0.04. The new home: 0.006. |
| H2 | `/remi` picks a conversation up only if used in the last 30 minutes; otherwise it opens on Remi's home: the hello, the four people this person pays (one tap asks Remi to pay them), transfers not finished yet, then suggestions. ARCHITECTURE decision 27. | People are on the first phone screen, directly under "Who would you like to pay?". |
| H3 | The hero card opens on Ask Remi: four example questions answered with structured cards from the backend's quote, nothing that can pay; the calculator is the second tab and shares the quote. A primary "Open a Remi account" action sits under the lead. Decision 28. | Remi is shown in the first screen at every width. |
| H4 | Meet Remi and the product tiles removed. The story is Ask Remi, Review your transfer, Confirm with your PIN, Track your money, with two new phone screens (the conversation, the PIN). | Landing height with reduced motion: 8,742 to 7,307 px at 390, 10,164 to 9,489 at 1440. With motion on: about 7,400 and 7,600, now guarded by the height test. |
| M1 | Phone sign-in rows no longer stretch. | /login layout shift 0.17 to 0. |
| M3 | "What people send money for": family, school fees, a start, with three photographs from the library. | |
| M4 | Activity's rates loading block mirrors the four tiles. | 0.08 to 0.06. |
| L1 | Footer links, hero links, See your limits, View transfer and the skip link are 44 px targets on touch screens. | Phone targets under 44 px at 390: 132 to 25 (the rest are 44 px tall short words such as "Help", and checkboxes inside their 44 px labels). |
| Menus | The featured cards in the Send money and Your account menus take five columns and stack (words, then picture) below 1300 px. The phone photo shows the whole hand and phone, mirrored so the arm enters from the card's corner, its background recoloured to exactly Remi Violet (the hand, sleeve and phone untouched; the screen stays transparent). The ways to pay are a "Pay with" panel held inside the card. | Nothing runs off a card at 1024, 1190, 1300 or 1440. |
| System | Layer tokens (`--layer-*`) replace raw z-index values in seven files; `--space-48` and `--space-80` added; breakpoints recorded in tokens.css. | |

Checks after the change, all 32 routes at all 9 widths: no horizontal overflow, no console
errors, no axe violations at 390 and 1440, one h1 per page, no skipped heading levels.

## Load figures (390 px, CPU 4x slower, 1.6 Mbps and 150 ms, median of 3)

| Page | LCP before | LCP after | CLS before | CLS after |
|------|-----------|-----------|-----------|-----------|
| / | 1.26 s | 1.12 s | 0 | 0 |
| /login | 2.75 s | 2.76 s | 0.17 | 0 |
| /pricing | 3.63 s | 3.63 s | 0 | 0 |
| /remi | 3.38 s | 3.51 s | 0.48 | 0.006 |
| /remi/thr_1 | (was /remi) | 3.55 s | 0.48 | 0.04 |
| /transactions | 3.46 s | 3.43 s | 0.08 | 0.06 |

Targets not met, and why:

- LCP over 2.5 s on signed-in pages. The whole screen waits for the session check in the
  browser, then the data. A real fix renders the shell before the session is known, or checks the
  session on the server; both change the auth architecture and are left for the backend
  integration (M5).
- LCP over 2.5 s on /pricing and /send-money. A 3x phone picks the 1,800 px photo (198 KB). When
  the client's photography arrives, add a 1,200 px variant to the media pipeline.
- Lighthouse scores were not measured: it could not be run in this environment.

## Internal design scores

Expert assessment against the brief's weights (visual 15, brand 15, UX 20, financial clarity 15,
mobile 10, accessibility 10, interaction 5, performance 10). Not user research.

| Screen | Score | What holds it back |
|--------|-------|--------------------|
| Landing | 89 | Photography is generated placeholder; accessibility is automated plus keyboard tests, not a full manual audit. |
| Remi home and conversation | 87 | Signed-in LCP 3.5 s on a slowed phone. |
| Activity and transfer detail | 84 | LCP; the month summary is in the backend's limit currency (USD), which reads oddly for a GBP sender. |
| Send flow (classic) | 85 | LCP; unchanged in this pass beyond touch targets. |
| Sign in and register | 87 | LCP on a slowed phone 2.8 s. |

## Preserved

Routes and deep links (`/remi/[threadId]` still opens a conversation; `/remi` still works), the
API contract, the mock and HTTP clients, authentication, PIN and authenticator confirmation,
identity checks, recipients, Activity, receipts, notifications, onboarding and admin are
unchanged apart from what is listed above. Brand colours are unchanged. The full quality gate
(`npm run check`: types, lint, unit tests, build, end-to-end tests with axe) passed on the result:
340 unit tests and 301 end-to-end tests.

## Proposed next

- Render the app shell before the session is known (M5), once the real session endpoint exists.
- A 1,200 px variant for each page-hero photo when the real photography arrives.
- A manual screen reader pass (VoiceOver on iOS, TalkBack on Android) on the Remi home and the
  landing demo.
- Show the month summary in the sender's currency if the backend can supply it.
