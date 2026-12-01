# Remi web app

Milestone 1 of the Remi frontend, plus the public marketing site. It runs end to end on a
built-in mock backend. To go live, point it at a backend that implements the contract below.

All names, accounts, rates and fees in the mock are invented sample data. Remi Boost holds no
balances: the sender pays for each transfer by card or bank transfer when confirming it
(`docs/BOOST.md`, `docs/ARCHITECTURE.md` decisions 18 to 20).

## Run it

Requires Node.js 20.9 or later.

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000 (marketing site), /home for the app
```

Production: `npm run build` then `npm run start`.

## What is built

| Area | Route | Notes |
| --- | --- | --- |
| Home | `/home` | Interim, until Remi takes its place: greeting by time of day with the first name, Send money and recent activity |
| Activity | `/transactions` | Search, status filter, paging. Called Activity in the product, as in the brand's dashboard |
| Transaction detail | `/transactions/[id]` | Amounts, fees, rate, payment method, the live status timeline (issue, refund, bank details to pay to), cancel while a bank transfer is awaited |
| Recipients | `/recipients` | Search, pick one to start a transfer, add a recipient |
| Add recipient | `/recipients/new` | Currency (the currencies the corridors pay out in), Details, Check, Done. The Details form is built from the backend's requirements for the currency and payout type; where a currency has two (GHS: bank account or mobile money) the Details step offers the choice. The Check step shows the account name check result, and only appears when the requirements say `nameCheck: true` (in the mock, NGN and GHS); otherwise Details saves straight away. With `?return=send` (the "Add recipient" button in the send flow), saving goes straight back to `/send?recipient=<new id>` and keeps `amount` and `source` |
| Send flow | `/send` | Recipient, Amount, Pay with, Review, Status, Done. Amount offers the currencies the corridors send from to the recipient's currency and shows every fee, the total fees, the rate and the estimated arrival before Continue (an indicative quote). Pay with is the saved card or Bank transfer. Review is the payment slip (a payment intent with a locked quote and a countdown); Confirm and pay opens the confirm sheet (PIN, then an authenticator code above the 100 USD equivalent). Status follows the transfer live; Done links to the receipt and Activity. If the slip's quote runs out, the slip offers only a new quote and Review then says the rate has changed (old and new rate); the confirm sheet does the same when the backend answers QUOTE_EXPIRED. Accepts `?recipient=`, `?amount=`, `?source=` |
| Log in | `/login` | Email and password. Accepts `?next=` (see Sessions) |
| One-time code | `/login/verify` | Shown when the backend answers a login with a code challenge. Paste and autofill work. "Send the code again" and "Send it by email/text message instead". Reloading it asks the user to log in again |
| Locked log in | `/login`, `/login/verify` | Shown when the backend answers 423: why, when to try again, what to do if it was not you. Wrong password or code warns how many attempts are left |
| Create an account | `/register` | Name, email, mobile number (with the country code), country, password (at least 8 characters), terms checkbox. Then an email code and a phone code on `/login/verify` |
| Log out | Top bar | Avatar button opens a panel with the signed-in user and "Log out" |

### Marketing site

Public pages in the `(marketing)` route group, with their own header, mobile menu and footer.
All are statically rendered. The calculators use `api.getCorridors` and `api.createQuote`, so
they offer only the pairs the backend sends and show whatever it quotes. Corridors are one-way,
so the swap button only appears where the reverse pair is a corridor too.

| Page | Route | Notes |
| --- | --- | --- |
| Landing | `/` | Hero, example quote, how sending works, products, security, sign up |
| Send money | `/send-money` | Example quote, what you need, arrival times as estimates, questions |
| Pricing | `/pricing` | How fees work, example quote with the fee breakdown, demo note |
| Security | `/security` | Account safety, scam warning signs, what to do, money protection placeholder |
| About | `/about` | Placeholder company page |
| Help | `/help` | Questions by topic (native `details`), contact placeholder |
| Legal | `/legal/terms`, `/legal/privacy`, `/legal/cookies`, `/legal/complaints` | Placeholders. The client's legal text is required |
| Search | `/sitemap.xml`, `/robots.txt` | Sitemap of the public pages. Robots blocks the signed-in app |

- Copy: `src/messages/marketing.en.ts`, read through `mt()`. A unit test rejects em dashes and
  banned claims such as "free", "instant" or "cheapest".
- Styles: `src/styles/marketing.css`, imported only by the marketing layout. Classes start with
  `mkt-`. Marketing tokens are one commented block in `src/styles/tokens.css`.
- Components: `src/components/marketing/`. Only the header (mobile menu) and the calculator are
  client components.
- Content awaiting the client: `docs/CONTENT-TODO.md`. Every gap on the page shows a visible
  "Awaiting client content" block.
- Log in and Sign up link to `/login` and `/register`, which are built on another branch. Those
  links do not prefetch.

## What is not built yet

- Password reset and email verification after sign-up.
- Signing out after 5 minutes of inactivity, with a warning (needed under the SCA rules; see `docs/COMPLIANCE-UX.md` in the main checkout).
- Re-authentication for payments, with the amount and payee shown on the code step (dynamic linking). A separate task.
- A support contact route. The locked screen says "contact Remi support" with no link yet (TODO in `auth-shell.tsx`).
- Real legal text. The register screen links to `/legal/terms` and `/legal/privacy`, which are placeholders until the client supplies its text.
- Handling a session that expires mid-use. Only `GET /session`, checked once per page load, sends the user to log in; a 401 from any other endpoint shows the normal error state.
- Final marketing copy and all legal text. See `docs/CONTENT-TODO.md`.
- Remi, the conversational agent (the mock answers with a placeholder), onboarding, KYC, profile,
  notifications, receipts, recipient editing and the admin screens. Their contract, mock and HTTP
  client are in place (`docs/BOOST.md` lists the routes).
- Adding a card: card details go into the payment provider's own form, which is not connected.
  The mock lists demo card tokens (`GET /payment-methods/demo-cards`).
- Recipient types other than a bank account in the recipient's name (business recipients, email or phone recipients, addresses). The contract can describe more fields; the mock does not ask for them.
- Brand photography, flag artwork for currencies and an icon set from the identity designer. Currency marks are code badges and icons are simple line drawings until then.
- Master logo artwork. `public/brand/` is a careful trace from the guideline PDF (see `brand-source/README.md`).
- Other languages. All copy is already in one message file.

## Mock name check

The mock asks for a name check for NGN and GHS recipients (bank and mobile money). USD
recipients are saved without one, and the mock refuses a check for them. The check answers from
the name typed, in any letter case, first rule wins:

| Name contains | Result |
| --- | --- |
| `close` | `CLOSE_MATCH`, suggesting the name with "close" replaced by "Clara" (Close Tester becomes Clara Tester) |
| `wrong` | `NO_MATCH` |
| `offline` | `UNAVAILABLE` |
| anything else | `MATCH` |

Mock account details: NGN bank (from five invented banks) and account number (10 digits), GHS
bank (three invented banks) and account number (10 to 16 digits) or mobile money network and a
10-digit number starting with 0, USD routing number (9 digits) and account number (4 to 17
digits). Examples such as `0000000000` are placeholders.

## Mock backend: corridors, slips, transfers and the rate-changed state

The mock's state is in `src/lib/api/mock-store.ts`, kept in sessionStorage (`remi.mock.store.v1`)
so a reload keeps the demo going. Corridors: GBP to NGN, USD to NGN, GBP to GHS (bank and mobile
money) and GBP to USD (pending client confirmation). Sample rates 2,000, 1,575, 19.4 and 1.27; the
fee is 0.45% plus 0.30 (0.40 from USD), taken from the amount sent. Demo values are in
`docs/BOOST.md` (password, codes, PIN `1234`).

Test hooks, set in sessionStorage before or while the app runs:

```js
sessionStorage.setItem("remi.mock.quoteTtlMs", "5000")   // indicative quotes expire after 5 seconds (default 30 minutes)
sessionStorage.setItem("remi.mock.intentTtlMs", "5000")  // payment slips hold their quote for 5 seconds (default 30 seconds)
sessionStorage.setItem("remi.mock.controls", JSON.stringify({ bankTransfer: "NEVER", stepSeconds: 0.5 })) // provider controls, applied once when the store loads
```

Each quote for a currency pair that has expired moves that pair's sample rate down by 0.1% for
the next quote, so a new quote after an expired one has a new rate (2,000 NGN per GBP becomes
1,998). Confirming an expired slip answers 410 QUOTE_EXPIRED. The end-to-end tests set the slip
hold to one second, let it run out, get a new quote and confirm (`e2e/send-flow.spec.ts`,
`e2e/pay.spec.ts`). The mock user is Tola Sample; any other account signed up in the tab is kept
in the store too.

## Connect a backend

1. Set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL` in `.env.local`. Set
   `NEXT_PUBLIC_SITE_URL` to the public address for canonical links, Open Graph and the sitemap.
2. Implement these endpoints. Shapes are defined, with field names and types, in `src/lib/api/types.ts`.

| Method and path | Returns | Purpose |
| --- | --- | --- |
| `GET /session` | `Session` | Current user, profile, locale, feature flags. Must answer 401 when there is no session |
| `POST /auth/login` | `AuthResult` | Body: `email`, `password`. `AUTHENTICATED` with a `Session`, or `CHALLENGE` with `challengeId`, `method` (`SMS` or `EMAIL`) and a masked `destinationHint` |
| `POST /auth/challenge` | `AuthResult` | Body: `challengeId`, `code`. Completes a one-time code challenge. After sign-up the email code answers with the phone code's `CHALLENGE`, which then answers `AUTHENTICATED` |
| `POST /auth/challenge/resend` | `AuthChallenge` | Body: `challengeId`, optional `method` (`SMS` or `EMAIL`). Sends the code again, by the other method if given |
| `POST /auth/register` | `AuthResult` | Body: `name`, `email`, `phone` (E.164), `country` (ISO 3166-1 alpha-2), `password`. Answers with the email code's `CHALLENGE` |
| `POST /auth/logout` | empty | Ends the session. Any 2xx status, body ignored |
| `GET /environment` | `Environment` | `name` and `simulated`: the screens show "Simulated" while it is true |
| `GET /currencies` | `string[]` | Currency codes the service works in |
| `GET /corridors` | `Corridor[]` | The pairs that can be sent, each with its payout types and whether it is a demo corridor |
| `GET /corridors/rates` | `CorridorRate[]` | An indicative rate per corridor, with `asOf` |
| `POST /quotes` | `Quote` | Body: `sourceCurrency`, `targetCurrency`, and one of `sourceAmount` or `targetAmount`. A pair that is not a corridor answers 422 |
| `GET /quotes/:id` | `Quote` | One quote, for a rate card in a Remi conversation |
| `GET /activities?search&statuses&currency&cursor&size` | `ActivityPage` | Paged transfer list. `statuses` is comma separated |
| `GET /activities/:id` | `Activity` | One activity row |
| `GET /recipients?search` | `Recipient[]` | Saved recipients, searched by name and nickname |
| `GET /recipients/:id` | `Recipient` | One recipient |
| `GET /recipient-requirements?currency&payoutType` | `RecipientRequirements` | The fields a recipient in that currency and payout type needs (the first of `payoutTypes` when `payoutType` is left out), with their validation rules (length, pattern, options), examples and help text, and `nameCheck`: whether the name is checked before saving. The Details form is drawn from this, so the rules can change without a frontend release |
| `POST /recipients/check` | `NameCheck` | Body: `name`, `currency`, `payoutType`, `details` (keyed by field `key`). Only called when the requirements have `nameCheck: true`. Returns `MATCH`, `CLOSE_MATCH` (with `suggestedName`), `NO_MATCH` or `UNAVAILABLE` |
| `POST /recipients` | `Recipient` | Body as for the check, plus an optional `nickname`. Creates the recipient |
| `PUT /recipients/:id` | `Recipient` | Body as for `POST /recipients`. Changes a recipient |
| `DELETE /recipients/:id` | empty | Deletes a recipient |
| `GET /payment-methods` | `PaymentMethod[]` | Saved cards and Bank transfer, with the default |
| `GET /payment-methods/demo-cards` | `DemoCard[]` | Staging only: card tokens with set outcomes. Empty in production |
| `POST /payment-methods` | `PaymentMethod` | Body: `{ "type": "CARD", "providerToken" }` (from the provider's own card form) or `{ "type": "BANK_TRANSFER" }` |
| `DELETE /payment-methods/:id` | empty | Removes a payment method |
| `POST /payment-methods/:id/default` | `PaymentMethod` | Makes it the default |
| `POST /payment-intents` | `PaymentIntent` | Body: `recipientId`, `sourceCurrency`, one of `sourceAmount` or `targetAmount`, optional `paymentMethodId` (the default when left out), `reference`, `channel` (`REMI` or `CLASSIC`), optional `threadId`. A payment slip with a locked quote, the charge, the confirmation hash, `requiresMfa` and the limit check |
| `GET /payment-intents/:id` | `PaymentIntent` | One slip. `status` is `EXPIRED` once its quote has run out |
| `PATCH /payment-intents/:id` | `PaymentIntent` | Body: any of `paymentMethodId`, `sourceAmount`, `targetAmount`, `reference`. A new amount locks a new quote; the hash changes |
| `POST /payment-intents/:id/refresh` | `PaymentIntent` | A new locked quote for the same amount on the same side, with a new hash |
| `POST /payment-intents/:id/cancel` | `PaymentIntent` | Cancels an unconfirmed slip |
| `POST /payment-intents/:id/confirm` | `TransferDetail` | Body: `confirmationHash`, `pin`, optional `mfaCode`. Starts the transfer. Refusals carry a `ConfirmErrorBody` (`code`, optional `attemptsRemaining`, `lockedUntil`, `message`), checked in this order: 410 QUOTE_EXPIRED, 409 HASH_MISMATCH, 403 PIN_NOT_SET, 423 PIN_LOCKED, 401 PIN_INVALID (the fifth wrong PIN in a row answers 423), 401 MFA_REQUIRED, 401 MFA_INVALID, 403 LIMIT_EXCEEDED |
| `GET /transfers/:id` | `TransferDetail` | Status, timeline, issue, refund, bank details while a bank transfer is awaited |
| `GET /transfers/:id/events` | `text/event-stream` | Server-sent events, each `data:` a `TransferDetail`, sent on every change. Requests send cookies. If the stream fails the app polls `GET /transfers/:id` every 2 seconds |
| `POST /transfers/:id/cancel` | `Activity` | Cancels a transfer waiting for its bank transfer pay-in |
| `POST /transfers/:id/repeat` | `PaymentIntent` | A new slip with the same recipient, amount and payment method |
| `GET /transfers/:id/receipt` | `Receipt` | Receipt number, sender, recipient, amounts, fee, charge, rate, payment method, share link |
| `GET /kyc` | `Kyc` | Tier, latest check, limits, this month's usage, the next tier |
| `POST /kyc` | `Kyc` | Multipart form: `documentType`, `document`, `selfie`. Starts an identity check (IN_REVIEW) |
| `GET /security` | `SecuritySettings` | Whether a PIN is set or locked, the authenticator, the threshold above which a code is needed |
| `PUT /security/pin` | `SecuritySettings` | Body: `pin` (4 to 6 digits) |
| `POST /security/mfa/enrolment` | `MfaEnrolment` | A secret and an `otpauth://` URI for the authenticator app |
| `POST /security/mfa/enrolment/confirm` | `RecoveryCodes` | Body: `code`. Turns the authenticator on and returns recovery codes |
| `GET /onboarding` | `Onboarding` | The onboarding steps, done and required |
| `POST /onboarding/steps/:step/complete` | `Onboarding` | Marks an optional or informational step done |
| `GET /profile` | `Profile` | Name, email, masked phone, country, preferences |
| `PATCH /profile/preferences` | `Profile` | Body: any of `emailReceipts`, `recipientNotice`, `productNews` |
| `GET /notifications` | `AppNotification[]` | Newest first, each with an in-app `href` |
| `POST /notifications/read` | empty | Body: optional `ids`; all when left out |
| `GET /agent/status` | `AgentStatus` | Whether Remi is available (when not, the app offers the classic screens) and suggested prompts |
| `GET /agent/threads?search` | `AgentThread[]` | Conversations with Remi, newest first |
| `POST /agent/threads` | `AgentThreadDetail` | Starts a conversation |
| `GET /agent/threads/:id` | `AgentThreadDetail` | One conversation with its messages and cards |
| `POST /agent/threads/:id/messages` | `text/event-stream` | Body: `text`, optional `value` (a tapped option). Each `data:` line is one `AgentEvent`: text deltas, cards, then `DONE` with the stored message, or `ERROR` |
| `POST /admin/auth/login` | `AdminChallenge` | Body: `email`, `password`. Admin sign-in always answers with an authenticator code `CHALLENGE`. A refusal may carry `attemptsRemaining` or, with 423, `lockedUntil` |
| `POST /admin/auth/challenge` | `AdminSession` | Body: `challengeId`, `code`. Sets the admin session cookie, separate from the customer's. 401 or 422 is a wrong code, 404 or 410 an expired challenge |
| `GET /admin/session` | `AdminSession` | The signed-in admin. Must answer 401 without an admin session |
| `POST /admin/auth/logout` | empty | Ends the admin session |
| `GET /admin/users?search` | `AdminUser[]` | Users with KYC tier and status and what they sent this month, searched by name and email |
| `GET /admin/transactions?search&statuses&aml` | `AdminTransaction[]` | Every transfer, newest first. `statuses` and `aml` are comma separated; `search` matches id, user, recipient and reference |
| `GET /admin/transactions/:id` | `AdminTransactionDetail` | Summary, the `TransferDetail`, the provider call trace (oldest first), the double-entry journal and the AML result |
| `POST /admin/transactions/:id/review` | `AdminTransactionDetail` | Body: `decision` (`APPROVE` or `BLOCK`). Only for a transfer `UNDER_REVIEW`, otherwise 409. Approve converts and pays out; block refunds |
| `POST /admin/transactions/:id/webhook-replay` | `AdminTransactionDetail` | Sends the provider's last webhook for the transfer again. Must be idempotent: it is recorded in the trace and changes nothing else. 409 when there is no webhook yet |
| `GET /admin/conversations?search` | `AdminConversation[]` | Conversations with Remi across users, newest first, searched by title, user and message text |
| `GET /admin/conversations/:id` | `AdminConversationDetail` | The thread with its messages and cards, the user's name, and an `AgentTrace` per Remi turn (model, timings, tokens, cost, tool calls, confirmation check) |
| `GET /admin/outbox` | `OutboxMessage[]` | Emails and texts the platform sent, newest first, each with its transfer |
| `GET /admin/provider-controls` | `ProviderControls` | The simulated providers' outcomes in force |
| `PATCH /admin/provider-controls` | `ProviderControls` | Body: any `ProviderControls` fields. Values out of range answer 422. There is no reset endpoint: the Providers screen sends the default values |

The admin surface has its own contract in `src/lib/api/admin.ts` and its own screens under
`/admin` (`src/app/(admin)`). The admin's session is separate from the customer's, so one tab can be
signed in as both. In mock mode sign in with `admin@remi.test`, `demo-password` and the code
`123456`; the flag is kept in `sessionStorage` (`remi.mock.admin.signedIn`) and the data is the same
store the customer screens use. The admin query has no channel, so the Transactions screen filters
by channel on the list it receives.

Rules the frontend relies on:

- Responses are JSON and are validated on arrival. A response that does not match the
  contract shows an error state and logs the mismatch to the console.
- Errors use normal HTTP status codes. The frontend shows a generic message with a retry.
- Requests send cookies (`credentials: "include"`). With a backend on another origin, enable CORS with credentials.
- Errors from the auth endpoints are read by status: 401 or 422 is a wrong password or a wrong
  code, 404 or 410 on `/auth/challenge` is an expired challenge, 409 on `/auth/register` is an
  email already in use, 423 means log in is locked, 429 is too many attempts or too many codes.
  Anything else shows a generic message. A failed auth response may carry a JSON body
  `{ "attemptsRemaining": 3 }` (shown as a warning before the lock) or, with 423,
  `{ "lockedUntil": "<ISO 8601>" }` (shown as the time to try again). Both are optional.
- Lockout is the backend's decision. The SCA rules allow at most 5 failed attempts in a row.
  While an account is locked, answer 423 even to the right password.
- Amounts are numbers in major units (10.50, not 1050). Dates are ISO 8601 strings.
- Recipient details are checked in the browser against the rules in `GET /recipient-requirements`
  before they are sent. The backend must still validate them; the frontend's check is a convenience.
  A `pattern` must be a JavaScript regular expression source and is matched against the whole value.

If the backend's shapes differ, adapt them in `src/lib/api/http.ts`. Screens only ever see
the types in `types.ts`.

## Sessions

Real authentication is the backend's job. The backend sets and clears an HTTP-only session
cookie in its responses to the `/auth` endpoints. The frontend never stores tokens or
passwords: a password lives only in the form field until it is posted, and the HTTP client
keeps sending cookies with `credentials: "include"`. Do not switch to a token kept in
`localStorage` or `sessionStorage`.

- The only thing the frontend knows about being signed in is the answer to `GET /session`,
  held in `SessionProvider` (`src/components/session.tsx`).
- Screens in `(app)` and `(flow)` render inside `SessionGate`. When `GET /session` answers 401
  it opens `/login?next=<current path and query>`. After logging in the user goes to `next`.
- `next` is only followed if it is a path on this site: it must start with `/` and not `//` or
  `/\`, and backslashes, control characters and the auth screens themselves are rejected
  (`src/lib/safe-redirect.ts`, unit tested). Anything else goes to `/home`.
- A signed-in user who opens `/login`, `/login/verify` or `/register` goes to `/home`, or to `next`.
- The guard runs in the browser. It hides screens from signed-out users; it does not protect
  data. The backend must refuse every data request without a valid session.

Mock mode: signed out by default. Use any well-formed email with the password `demo-password`,
then the code `123456`. Registering accepts any valid details, asks for the email code and then the
phone code (both `123456`), and keeps the new account in the mock's store for this tab. The mock
keeps its signed-in flag in `sessionStorage` (`remi.mock.signedIn`) and its demo data, the
simulated backend's state, in `remi.mock.store.v1`; nothing typed at log in is kept. The demo password and code
are shown on the screens only in mock mode. Five wrong passwords or codes in a row (counted
together, per email) lock that email for 15 minutes; a code can be resent 3 times per login.
These counters are in memory, so reloading the page resets them.

## Structure

```
src/
  app/
    (app)/        screens with the sidebar layout
    (flow)/       full-screen step flows (send, add recipient)
    (auth)/       signed-out screens: login, login/verify, register
    (marketing)/  public site: landing, send-money, pricing, security, about, help, legal/[doc]
    sitemap.ts, robots.ts
  components/     ui.tsx (buttons, amount field and currency picker, status, stepper, rhythm, success mark),
                  logo.tsx (logo artwork), app-shell.tsx, activity-row.tsx,
                  page.tsx (page header, search field, empty state, row skeletons),
                  form.tsx (every form control: text, password, select, checkbox, notice, form error),
                  requirement-field.tsx (draws one backend-described field),
                  session.tsx (session provider and gate)
    primitives/   Radix-based Select, Dialog, Sheet, DropdownMenu, Tooltip, Toast, SegmentedControl,
                  Separator, the Motion provider, motion tokens and step transitions (decision 16)
    marketing/    site header and footer, quote calculator, FAQ, placeholder, illustrations
    pay/          payment slip, confirm sheet and PIN pad, transfer timeline, payment method picker, Simulated badge
  lib/api/        types.ts (contract), admin.ts (admin contract), mock.ts, mock-store.ts (mock state),
                  mock-agent.ts (placeholder Remi), http.ts, index.ts (picks one)
  lib/            use-query.ts, format.ts, field-validation.ts, safe-redirect.ts, auth-errors.ts,
                  marketing-site.ts (routes, metadata, sitemap)
  messages/       en.ts (app copy), <area>.en.ts (pay, remi, onboarding, account, admin), marketing.en.ts
  styles/         tokens.css (brand), primitives.css (the primitives), base.css (components and layouts),
                  <area>.css (pay, remi, onboarding, account, admin), marketing.css
```

## Brand

The product follows "Remi brand identity standards" version 02 (November 2026, proposed). The
guideline PDF and the logo trace are in `brand-source/`.

- Tokens: `src/styles/tokens.css`. The brand block at the top holds the palette (Remi Violet
  `#5200EB`, Midnight `#110C26`, Soft Lilac `#F3EFFF`, Signal Lime `#D9FF68`, which is used only
  on Midnight), Lato, the web type scale (`--type-*`), 8 px spacing, the 16 px card radius,
  44 px touch targets, motion and the 50 degree angle of the R (`--brand-angle`). Product
  surfaces, disabled states, status dots and motion distances are in the block at the end
  marked "app (feature/brand-app)". Components use semantic tokens only.
- Logo: `components/logo.tsx` renders the artwork in `public/brand/` (`Logo` for the lockup,
  `LogoSymbol` for the R alone). The wordmark is never typeset as text. The app shell sidebar
  uses the lockup; the top bar uses the lockup between 840 and 1159px and the symbol below 840px;
  the flows use the lockup, or the symbol below 600px; the auth screens use the primary lockup,
  or the reversed lockup on the Midnight panel from 960px.
- Font: Lato Regular, Bold and Heavy, self-hosted from the `@fontsource/lato` files and loaded
  with `next/font` in `src/app/fonts.ts` (preloaded, with a fallback face sized to Lato's metrics
  so the swap does not move the layout; extended Latin loads only when a page needs it). Amounts,
  fees and rates use tabular numerals.
- Components (`src/styles/base.css`, `components/ui.tsx`): pill buttons with hover, focus,
  pressed, disabled and loading states (`<Button loading>` shows a spinner, sets `aria-busy` and
  ignores presses while keeping focus); status as a dot and a label; 16 px cards; the amount field
  with the label above, a large tabular figure on an underline (grouped as "198,500.00" when not
  being typed in), the currency as a Select pill, and the error below. Error and success states
  are the field errors and the notices (`components/form.tsx`). Hover styles apply only where the
  device can hover, so a tap never leaves a hover colour behind.
- Voice: copy in `src/messages/en.ts` uses the guideline's pairs (Send money, "Your transfer could
  not be completed.", Recipient details, "Your transfer is being processed.") and promises no
  speed, safety or savings. `src/messages/en.test.ts` checks this.
- Motion, "movement, not noise": each new step in a flow travels in along the brand angle (up
  and to the right going forward, the other way going back) through Motion's AnimatePresence,
  overlays (dialog, sheet, menu, tooltip, toast) enter and leave the same way, the activity
  filter's marker slides to the new choice, lists rise in with a short stagger on first load
  only, skeletons shimmer on the brand angle, the check on "Transfer submitted" draws itself, and
  buttons give a small press. With `prefers-reduced-motion: reduce` nothing moves and every state
  change is instant: Motion skips its animations, and each CSS-animated element is drawn in its
  final state with keyframes that only say where it comes from.
- The marketing site has its own header, footer and styles (`src/styles/marketing.css`); see
  "Marketing site" above.

## Layout breakpoints

| Width | Behaviour |
| --- | --- |
| Below 840px | Bottom navigation, no sidebar |
| 840 to 1159px | Sidebar opens as an overlay from the menu button |
| 1160px and up | Fixed sidebar |

## Quality

`npm run check` runs types, lint, unit tests, the production build and the end-to-end
suite with accessibility scans. See `docs/QUALITY.md` for each gate and the manual checks
to do before a release, and `docs/ARCHITECTURE.md` for the decisions behind the structure.
`.github/workflows/ci.yml` runs the same checks on GitHub.

Current state: 201 unit tests and 200 end-to-end tests pass. The end-to-end suite has not
been run in GitHub Actions yet, only locally against Chrome.
