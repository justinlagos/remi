# Architecture decisions

Short records of the choices that shape the codebase. Add a new entry when a choice
changes; do not rewrite old ones.

## 1. One Next.js app, feature areas as folders

Remi ships as a single Next.js app (App Router, TypeScript). Feature areas are route
folders. Route groups pick the layout: `(app)` is the sidebar shell, `(flow)` is the
full-screen step layout for money-moving flows.

Why: one team delivers and hands over one codebase. Splitting into several apps only pays
off when many teams release independently.

## 2. The backend contract is one typed module

`src/lib/api/types.ts` defines every request and response as a Zod schema plus the
`RemiApi` interface. `mock.ts` and `http.ts` both implement it. Screens import `api` from
`src/lib/api` and nothing else.

Why: the client plugs in a backend by implementing a list of endpoints. A mismatch fails
at the boundary with a logged schema error, not as a broken screen somewhere else.

Rule: no `fetch` outside `src/lib/api`.

## 3. Home is a fixed set of blocks with server-controlled order and visibility

Superseded by decision 23: Remi Boost has no home screen. `/home` redirects to `/remi`.

`GET /home/layout` returns the block list. Each block type has one component.

Why: cheaper than fully server-described screens, and the client can still reorder or hide
blocks without a frontend release. Revisit if the client wants to author new block types
from the backend.

## 4. Brand lives in tokens

`src/styles/tokens.css` holds a small brand block and semantic tokens derived from it.
Components use semantic tokens only.

Rule: no hex colours, pixel radii or font names in component CSS or TSX.

## 5. Data loading is a small hook, not a library

`useQuery` runs a loader, ignores stale results and keeps previous data while reloading.

Why: the current screens need nothing more. Move to TanStack Query when caching across
screens, optimistic updates or background refresh are required.

## 6. Money

Amounts are numbers in major units at the contract boundary and are formatted only by
`formatMoney`. The frontend never computes fees or rates; it shows what a quote returns.

## 7. Copy

Every user-facing string is in `src/messages/en.ts` and read through `t()`.

Rule: no string literals for user-facing text in components.

## 8. Accessibility baseline

WCAG 2.2 AA. Each step of a flow moves focus to its heading. Dialogs use the native
`dialog` element. Automated axe checks run on every screen in CI; they do not replace a
manual screen reader and keyboard pass before release.

## 9. Recipient forms are described by the backend

`GET /recipient-requirements?currency=` returns the fields a recipient needs in that currency,
each with its label, type (text or select), length limits, pattern, example, help text and
options. The Details step draws one generic field per entry (`components/requirement-field.tsx`)
and validates with the same rules (`lib/field-validation.ts`). The account holder's name is the
one field the frontend always asks for itself.

Why: account formats differ by currency and change with the payment provider. Describing them
from the backend lets the client add a currency or change a rule without a frontend release.
It is a narrow version of server-described screens: fields only, not layout. Labels, help text
and option labels come from the backend as they will be shown; validation messages are composed
from `messages/en.ts`.

Rule: the browser check is for the user's benefit. The backend validates again on save.

## 10. Account name check before saving a recipient, where the backend asks for one

When the requirements response has `nameCheck: true`, saving a recipient goes through
`POST /recipients/check` first, on its own Check step. When it is false there is no Check step
and no warning: the Details step saves straight away. The mock sets it for GBP only, because the
UK check (Confirmation of Payee) applies to UK payees. The result is shown with its own
icon shape, title and border as well as its colour. A close match offers the suggested name or
going back. No match needs a ticked confirmation before "Continue anyway" is enabled. Unavailable
offers a retry or saving without the check.

Why: payee name checks are required for UK payees in scope and reduce misdirected transfers.
Where the check applies depends on the market and the provider, so the backend decides. The
contract keeps the result provider-neutral so it can map to Confirmation of Payee or another
provider's check, such as a Nigerian bank's name lookup if the client turns one on.

## 11. Sessions belong to the backend

The backend authenticates and keeps the session in an HTTP-only cookie. The frontend never
stores a token or a password. It learns whether someone is signed in from `GET /session`
(401 means signed out), held once per page load in `SessionProvider`. `(app)` and `(flow)`
render inside `SessionGate`, which sends a signed-out user to `/login?next=<path>`. `next` is
only followed when it is a same-site path (`src/lib/safe-redirect.ts`). Login can answer with a
one-time code challenge; the challenge is kept in memory only, so it never reaches the URL or
storage, and a reload of the code screen asks the user to log in again.

Why: a cookie the page cannot read is out of reach of injected scripts, and the guard stays a
convenience for the user rather than a security boundary. The backend refuses data requests
without a session.

Lockout and attempt counts are the backend's. The frontend shows what it is told: an optional
`attemptsRemaining` with a wrong password or code, and 423 with an optional `lockedUntil`. These
arrive as `AuthApiError`, a subclass of `ApiError`, so other code that checks `ApiError` and
`status` is unchanged. Code and password fields never block paste and carry the right
`autocomplete` values (WCAG 2.2 SC 3.3.8).

Revisit: if the backend issues bearer tokens, keep them in memory only, and add handling for a
401 from any endpoint (today only `GET /session` triggers the login redirect).

The `RemiApi` interface is declared in two blocks in `types.ts`; TypeScript merges them. This
keeps the auth additions in one block at the end of the file.

## 12. The marketing site is a route group in the same app

The public site lives in `src/app/(marketing)` with its own layout, so `/` is the landing page
and the signed-in app keeps its routes. Pages are server components rendered statically. Only
the header (mobile menu) and the example quote calculator run on the client. The calculator
calls `api.getCurrencies` and `api.createQuote`, so it follows the same contract as the app and
never computes a fee or a rate.

Copy is in `src/messages/marketing.en.ts`, styles in `src/styles/marketing.css` (classes start
with `mkt-`), components in `src/components/marketing/`. These are separate files so this work
merges cleanly with branches that edit `en.ts` and `base.css`.

Why: one deploy, one design system and one backend contract. A separate marketing app or a CMS
pays off once non-developers need to publish pages; revisit then.

Rules: no regulatory, authorisation or protection claims without client sign-off. Gaps use the
`Placeholder` component and are listed in `docs/CONTENT-TODO.md`. A unit test rejects em dashes
and banned marketing claims in the marketing copy.

## 13. The brand is applied through tokens, the logo component and a few shared components

The signed-in product follows the client's brand identity standards (version 02). The brand
block in `src/styles/tokens.css` holds the palette, Lato, the type scale, spacing, radii, motion
and the R's 50 degree angle; product semantics are one block at the end of that file, marked
"app (feature/brand-app)". Components still use semantic tokens only (decision 4).

- The logo is artwork, never text: `Logo` (lockup) and `LogoSymbol` (the R) render the files in
  `public/brand/`, with "Remi" as their accessible name.
- The shell is a Soft Lilac canvas with a white sidebar panel and white cards, as in the
  brand's illustrative dashboard. Flows stay on a white canvas. Signal Lime appears only on the
  Midnight auth panel.
- `Button` has a `loading` state: spinner, `aria-busy`, presses ignored, focus kept. A disabled
  button would drop focus, so loading never uses `disabled`.
- Status is a dot and a label (`.status[data-status]`). The amount field (`MoneyInput`) has its
  label above, the figure on an underline that meets 3:1 against the field, and its error below,
  tied with `aria-describedby`. Its class names are shared with the marketing calculator.
- Motion answers an action or a first load: step transitions along the brand angle, a short
  stagger for lists, the success check, press feedback, a skeleton shimmer. Every animated
  element is drawn in its final state and keyframes only describe where it comes from, so the
  reduced motion rule (`animation: none`, `transition: none` inside the product) shows the end
  state at once.

Why: one place to change the brand, and states that look the same on every screen. The
end-to-end helper waits for loading and entrance animations to finish before an axe scan, so
contrast is measured on the settled screen.

## 14. The total balance comes from the backend

Superseded by decision 18: Remi Boost holds no balances. The sender pays for each transfer.

`GET /balances/summary` returns `{ total: Money, asOf }`: every balance added up in the user's
main currency, at the backend's rates. Home shows it in a `SUMMARY` block, which the home layout
orders like any other block. "Add money" opens the account details of the balance in
`total.currency` (falling back to the first balance with details), because money is added by a
bank transfer to those details.

Why: adding money across currencies is a conversion, and the frontend does not convert or
calculate money (decision 6). The backend owns the rates and can explain the figure with `asOf`.

## 15. An expired quote is never confirmed

Before `POST /transfers` the send flow compares `Quote.expiresAt` with the clock, and it treats a
410 from `POST /transfers` the same way. Either way it asks for a new quote for the same amount
on the side the user typed, shows that the rate has changed (old and new rate; "Your quote has
been updated" if the rate is the same) and stays on Review, so the user confirms the new figures
themselves. Review also shows how long the quote is held.

Why: the compliance research expects a defined "rate changed" behaviour (open question 5), and
the user must see the figures they are agreeing to. The mock can shorten quote life with a
sessionStorage key so the state can be tested (README, "Mock quotes and the rate-changed state").

## 16. Interactive primitives follow shadcn/ui, styled with the Remi tokens

Menus, selects, dialogs, sheets, tooltips, toasts and segmented controls are built on Radix
primitives (the `radix-ui` package), with the component structure and behaviour shadcn/ui uses
(Select, Dialog, Sheet, DropdownMenu, Tooltip, Toast). They live in `src/components/primitives/`
and are styled with the brand tokens in CSS, not Tailwind. Motion uses the `motion` package
(Framer Motion), loaded through `LazyMotion` so only the features in use ship, and it always
respects reduced motion (`MotionConfig reducedMotion="user"`).

Why: shadcn/ui components are written in Tailwind, and Remi is styled through its own token
system (decision 13). Taking shadcn's Radix foundations and component patterns gives the same
accessibility and keyboard behaviour without a second styling system. Native `<select>` cannot be
styled consistently across browsers, which is why the currency picker moved to a Radix Select.

## 17. One shell, one page pattern and one form module (feature/ui-product)

- Shell: from 1160px the navigation is a full-height column (lockup, Send money, the links, the
  account at the foot) whose contents stay in view as the page scrolls. From 840 to 1159px a top
  bar opens the same links in a `Sheet`; below 840px there is bottom navigation. The account
  (`DropdownMenu`: name, email, Log out) sits at the foot of the column on wide screens and at the
  end of the top bar otherwise. Only one is shown at a time.
- Every signed-in screen starts with `PageHeader` (back, h1, an optional line, an optional action)
  and searches with `SearchField`; empty states use `EmptyState` with the next action, and loading
  lists use skeletons shaped like their rows (`components/page.tsx`).
- `components/fields.tsx` and `components/form.tsx` are one module, `form.tsx`, with one
  `TextField` (it takes `onValue` or `onChange`). Every field error is read with "Error:" before
  it. `SelectField` uses the Radix `Select`, like the currency picker.
- Dialogs moved from the native `dialog` element (decision 8) to the Radix `Dialog`. The cancel
  confirmation is a bottom `Sheet` below 600px. Focus starts on the choice that changes nothing.
- Flows change step through `StepTransition` (AnimatePresence, mode "wait"): the leaving step is
  inert and hidden from assistive technology while it fades, and each step's h1 takes focus as it
  mounts (a callback ref), which replaces the CSS step keyframes of decision 13.
- While a select list or a menu is open, Radix hides the rest of the page with aria-hidden; the
  same part is also made inert, to match the focus trap.
- Amount fields show figures grouped and read grouping back (`lib/amount-input.ts`); they never
  round or calculate.
- The directional rhythm is one SVG of 50 degree parallelograms (`Rhythm` in `ui.tsx`), not skewed
  boxes, because a skewed box is wider than the bar it draws and confused contrast checks.
- Home: from 1280px the total balance (on Midnight, with the rhythm) and recent activity share
  the first row; other blocks span the page in the backend's order.
- Hover styles sit inside `@media (hover: hover)`.

Why: the client's review found a floating sidebar, screens without a title, three search fields,
two form APIs and a native select that could not be styled. One pattern of each is cheaper to
keep consistent.

## 18. Pay per transfer, through payment intents (Remi Boost)

Remi Boost holds no balances (docs/BOOST.md). This replaces decisions 3 and 14: there is no home
layout, no total balance, no Add money and no account details. The sender pays each transfer by
card or bank transfer when confirming it.

- Every payment goes through a payment intent, the "payment slip": `POST /payment-intents`
  locks a quote (`quote.expiresAt` is the lock, 30 seconds in the PRD), names the payment method
  and carries a `confirmationHash` of recipient, amounts, currencies, quote and method. `charge`
  is what the card or bank transfer is charged: the amount sent, fee included. The classic send
  flow (`channel: "CLASSIC"`) and Remi (`"REMI"`) both pay this way.
- Only `POST /payment-intents/:id/confirm` with the hash, the user's PIN and, when `requiresMfa`
  (above the 100 USD equivalent) or when the backend answers MFA_REQUIRED, an authenticator code
  moves money. A refusal is a `ConfirmErrorBody` code turned into `PaymentApiError`; the confirm
  sheet has one state for each code (wrong PIN with the tries left, locked until a time, no PIN
  with a link to set one, a new quote shown before confirming again, changed figures, a limit with
  the upgrade). Nothing typed anywhere else confirms a payment.
- Limits are the backend's: the slip's `limit` says whether the user's KYC tier allows the charge,
  why not and which tier would. The slip then shows the backend's message and an upgrade instead
  of Confirm. The frontend never adds up usage or compares amounts with limits.
- Decision 15 still holds on the slip: an expired quote is never confirmed. The slip counts the
  lock down, strikes the figures through when it runs out and offers only "Get a new quote"
  (`POST /payment-intents/:id/refresh`), after which Review says the rate has changed. The confirm
  sheet checks the clock before sending and treats 410 QUOTE_EXPIRED the same way, in the sheet.
- The shared pieces live in `src/components/pay/` (PaymentSlip, ConfirmSheet with its PinPad,
  TransferTimeline, PaymentMethodPicker, SimulatedBadge), with copy in `messages/pay.en.ts` and
  styles in `styles/pay.css`, so Remi's cards and the classic screens show the same slip.

Why: the PRD's model is pay per transfer, and a server-held slip with a hash means the figures the
user confirms are the figures executed, whether the slip came from a form or from Remi.

## 19. The transfer state machine and its timeline come from the backend

A transfer moves through eleven states: CREATED, AWAITING_PAYMENT (a bank transfer pay-in not yet
arrived), PAID_IN, CONVERTING, SETTLING, PAYING_OUT, COMPLETED, and FAILED (pay-in did not happen,
nothing charged), REFUNDED (stopped after pay-in, refund pending then completed), UNDER_REVIEW and
CANCELLED. `GET /transfers/:id` returns a `TransferDetail` with the five-step `timeline` (each
step DONE, CURRENT, UPCOMING or FAILED, with the time it was reached), a plain-language `issue`
with its next step, the `refund`, the bank details to pay to while awaited, and whether it can
be cancelled or repeated.

- `StatusBadge` gives every state a plain label and one of five tones (done, progress,
  attention, failed, neutral), always as a dot and a label. Activity filters by groups of states:
  All, In progress, Completed, Refunded, Needs attention (awaiting payment, under review, failed).
- `TransferTimeline` draws the timeline as an ordered list (each mark a different shape as well as
  colour), announces a change of status in a polite live region, and follows the transfer live
  through `api.subscribeTransfer`: server-sent events on `GET /transfers/:id/events`, falling
  back to polling `GET /transfers/:id` every 2 seconds if the stream fails.
- Activity rows are derived from transfers (`Activity.type` is TRANSFER, with its `channel`).

Why: the states, their order and what each failure means are compliance and operations decisions.
The screens show them; they do not work them out.

## 20. Simulated providers and the mock store

In the MVP every money rail is simulated. `GET /environment` says so (`simulated: true`) and the
`SimulatedBadge` shows "Simulated" in the shell, on the auth panel and on the marketing quote card.

The mock backend keeps its state in `src/lib/api/mock-store.ts`: one versioned JSON blob in
sessionStorage (memory only in Node), so a reload keeps the demo going. Its exported API is
documented at the top of the file; the admin mock builds on it.

- Nothing runs on a timer. Confirming a payment writes the transfer's whole life as a schedule of
  timestamped events, following the provider controls in force (card outcome or the demo card's
  own, bank transfer, AML, payout, seconds per step). Every read works out what is visible now.
  Provider calls, double-entry journal lines (pay-in, fee, FX, USDC settlement, payout, and
  refunds that reverse what was posted, through transit and clearing accounts), outbox messages
  (the sender's receipt and the recipient's notice) and notifications are scheduled the same way.
  An admin review decision appends to the schedule; cancelling drops what was still to come.
- KYC outcomes resolve lazily from the submission time plus `kycDelaySeconds`.
- Test hooks in sessionStorage, all read by the mock only: `MOCK_QUOTE_TTL_KEY` (indicative
  quotes), `MOCK_INTENT_TTL_KEY` (how long a slip holds its quote) and `MOCK_CONTROLS_KEY`
  (provider controls applied once when the store loads). The e2e fixture holds slips for 10
  minutes and accepts `test.use({ controls })`.
- Recipient name checks (decision 10) are asked for NGN and GHS in the mock now, not GBP: Remi
  Boost does not pay out in GBP. The trigger words are unchanged.
- `mock-agent.ts` answers Remi's messages. It may use only public `mockApi` methods and the
  store's thread and trace helpers, so every figure on its cards comes from the platform.

Why: demos and tests need every outcome on demand and must survive a reload, without a server.
Deriving state from timestamps keeps the mock deterministic under fake clocks in unit tests.

## 21. Remi, the conversational agent ("generative banking")

The client's generative banking feature is Remi: the user asks in plain words, and Remi answers
with short text and cards built from platform records. The rule is "Remi proposes, the platform
executes."

- Contract: threads (`getThreads`, `createThread`, `getThread`) and `sendAgentMessage`, which
  streams `AgentEvent`s (`TEXT`, `CARD`, `DONE`, `ERROR`). Over HTTP the stream is server-sent
  events. `getAgentStatus` says whether Remi is available; when it is not, the screens offer the
  classic send flow.
- Cards are a closed union (`AgentCard`): payment slip, clarify, recipient picker, rate quote,
  status timeline, receipt, activity and handoff. A card names records by id. The screen loads
  every amount, fee, rate and name from the platform, never from the agent's text.
- Only the PIN sheet moves money. The slip card opens the same `ConfirmSheet` as the classic flow,
  which calls `confirmPaymentIntent` with the confirmation hash, the PIN and, above the threshold,
  the authenticator code. The agent cannot call that method.
- A handoff card opens a classic screen for what Remi cannot do in the conversation (add a
  recipient, set a PIN, verify identity). Onboarding detours carry a return path, so the user
  comes back to the thread (decision 24).
- An empty conversation opens with Remi greeting the user by first name, one line on what it can
  do, the question "Who would you like to pay?" and the suggestions under it. Suggestions appear
  only before the first message; after that, Remi's cards offer the next choices.
- A reply taller than the space above the composer (a payment slip) is scrolled into view from its
  top, so the slip is read in order; shorter replies keep the end of the conversation in view.
- The demo agent (`src/lib/api/mock-agent.ts`) is a deterministic parser over public `RemiApi`
  methods. Unit tests cover golden utterances and prompt-injection cases (names, memos and pasted
  text are data). Every reply records a trace for the admin console.

Why: a model can misread a request, but it can never move money or invent a figure. The backend
team can replace the demo agent with a hosted model without changing the screens.

## 22. The admin console is its own surface

`src/app/(admin)` with its own contract (`src/lib/api/admin.ts`, `adminApi`), its own session and
an authenticator code at every sign-in. It is built for a desktop. It shows users, transactions
with provider calls and journal lines, conversations with agent traces (including the check that
a confirmed slip matched what the user saw), the outbox, review decisions, webhook replay and the
simulated provider controls.

Why: staff tools must not share a session or a bundle path with customer screens, and the PRD
asks for operations to see and steer every simulated rail in a demo.

## 23. The app shell: four tabs, no home, installable

- Tabs: Remi, Activity, Recipients and Profile, as a bottom bar on phones and in the sidebar on
  wider screens. The bell and the notifications page share one unread count
  (`useUnreadNotificationCount`).
- On phones each screen's own header leads. The row above it holds only the bell and the account
  (none on Remi, whose header has its own actions). Send money lives on Remi, the Activity card and
  each recipient; "Simulated" shows where simulated money is involved (Remi, the PIN sheet,
  identity checks, payment methods, the receipt), not on every screen.
- Installed on a home screen the page runs under the status bar (`viewport-fit=cover`), so the
  shell and the flow header keep clear of `safe-area-inset-top`. Phones never turn names, emails
  or numbers into links (`formatDetection`).
- `/home` is a route handler that answers 307 to `/remi`, so old links and bookmarks still work.
- The app is installable: `src/app/manifest.ts`, icons made by `scripts/pwa-icons.mjs`, and
  `public/sw.js`. The worker caches only the offline page and content-hashed built assets. It
  never caches a signed-in page, an API response or another origin.

Why: the PRD makes Remi the starting point and asks for a phone-first app that can be added to a
home screen, without account data kept on the device.

## 24. Onboarding is routed by the backend's step list

`getOnboarding()` returns the steps (PIN, authenticator, identity, Meet Remi), which are required
and which are done. After sign-up or sign-in the user goes to `/onboarding` while a required step
is unfinished, otherwise to the safe `next` path or `/remi`. If the step list cannot load, the
user carries on; the backend still refuses payments without a PIN.

- `?return=` lets any screen send the user through one step and back. Only same-site paths are
  accepted (`safeNextPath`). The payment slip, the confirm sheet and Remi's handoff cards pass the
  path of the payment the user was on; the classic flow comes back through `/send?intent=`.
- Identity photos are held in memory in the onboarding layout and dropped once sent. Files that
  are empty, not images or over 15 MB are refused before upload.
- The result screen asks again every 2 seconds. After 20 seconds it says the check is still in
  review and what happens next.
- Changing a PIN does not ask for the old one, because the contract has no field for it. That is
  the backend's decision.

## 25. Activity, receipts and notifications read the transfer record

Activity, the transaction page and the receipt read `getTransfer` and `getReceipt`; nothing is
worked out on the device. The transaction page shows the timeline, bank details to copy for a bank
transfer, cancel while it is allowed, and Send again, which makes a new slip with
`repeatTransfer` and opens it in the classic flow. The receipt page has a Print button and its own
print styles.

## 27. Remi opens on a home, and picks a conversation up only if it is current

- `/remi` opens the latest conversation only if it was used in the last 30 minutes
  (`RESUME_WITHIN_MS` in `remi-screen.tsx`): a slip may be waiting. Otherwise it opens a new
  conversation, whose empty state is Remi's home.
- The home is the hello plus `RemiHomePanels`: up to four people from `GET /recipients` (one tap
  sends "Send money to {name}" to Remi, which asks how much) and up to three transfers not
  finished yet (`UNFINISHED` in `account/status-groups.ts`: in progress, awaiting payment, under
  review), each a `TransferRow` to its tracking page. No transfers in progress draws nothing;
  no recipients says how to add one. Each section has its own loading and error state.
- The home opens at the top: the scroll follower ignores an empty conversation, and the composer
  only takes focus from 840 px, so a phone keyboard never covers the home.

Why: people open the app to send, repeat or track. Landing them in the middle of an old
conversation showed a slip they had already paid and none of that.

## 28. The landing hero lets a visitor ask Remi, safely

- The hero card has two tabs: Ask Remi (first) and Calculator. Ask Remi offers four fixed example
  questions; there is no free text, because a visitor has no account and no agent session.
- A question that needs figures sets the page's one quote (`useLandingQuote`) and the reply reads
  the backend's quote; the calculator, the quote anatomy and the story screens show the same
  numbers. Tracking shows an example transfer, labelled as one. Names come from the example data.
- Nothing in the demo can pay or looks like it can: no Confirm or Pay control, a line saying the
  PIN confirms a slip in the account, and an "Open a Remi account" link.
- Replies land 350 ms after the tap (none with reduced motion) and keep their shape while figures
  fill in, so the page below never shifts outside the input window. The conversation is a
  `role="log"`, not `aria-live`: Radix dialogs keep `aria-live` regions and their ancestors
  visible, which would leave the page exposed behind the phone menu.

Why: the brief asks to show Remi rather than describe it, and the conversation repeated further
down (Meet Remi, then the tiles, then the story) said the same thing three times.

## Follow-up: two form modules (done in decision 17)

Auth and add recipient were built in parallel and each added form controls:
`components/form.tsx` (auth: text, password, checkbox, form error) and
`components/fields.tsx` (recipients: text, select, checkbox, notices). They overlap. Merge them
into one module with one `TextField` API before more forms are added.

## 29. Reactions: what moves when something happens

Motion answers the person's own action or a real change in their money; nothing moves on its own
to decorate. All timings are tokens (160 to 480 ms); reduced motion turns every one off.

| When | What happens | Where |
|------|--------------|-------|
| A PIN digit is typed | Its dot fills with a small spring (`settle`). | `pin-pad`, pay.css |
| The PIN is wrong | The dots shake once and their rings flash red; a short double vibration where the phone supports it. | `PinPad shake`, `haptic("error")` |
| The payment is confirmed | The sheet keeps its height and shows a tick that settles and draws, "Payment confirmed" and the amount, for 900 ms (`CONFIRMED_HOLD_MS`), then closes; one short vibration. With reduced motion it closes at once. The words say confirmed, not paid: a bank transfer is not paid yet. | `confirm-sheet.tsx` |
| A transfer step is reached while watched | Its mark settles, its tick draws, the line to the next step fills, and a new status badge settles in. The first load is drawn still (`useChanges` compares with what was last drawn). | `transfer-timeline.tsx` |
| A figure changes in place (a new quote) | The new value shows at once with a Soft Lilac wash that fades. Never a count-up: money is never shown as an in-between value. | `ChangingValue`, payment slip, calculator facts |
| A message is sent to Remi | The bubble rises from the composer's corner. | remi.css `remi-sent` |
| An answer chip is chosen | It fills and settles. | remi.css |
| Something is copied | The tick that replaces the copy icon settles in. | account.css |
| A field error appears | It rises in quickly, so it reads as a response. | base.css |

Haptics (`src/lib/haptics.ts`) only run after the person's own tap, only where the browser
supports vibration, and never with reduced motion.
