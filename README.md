# Remi web app

Milestone 1 of the Remi frontend, plus the public marketing site. It runs end to end on a
built-in mock backend. To go live, point it at a backend that implements the contract below.

All names, balances, rates and fees in the mock are invented sample data.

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
| Home | `/home` | Greeting by time of day with the first name, total balance with Send money and Add money, recent activity, tasks, balances, rate calculator. Block order and visibility come from the backend. The total comes from `GET /balances/summary`; the frontend never adds up money across currencies. Add money opens the account details of the balance in the summary's currency |
| Activity | `/transactions` | Search, status filter, paging. Called Activity in the product, as in the brand's dashboard |
| Transaction detail | `/transactions/[id]` | Amounts, status, cancel for unpaid transfers |
| Balance | `/balances/[id]` | Amount, Send money and Add money, account details with how to add money, activity in that currency. `#account-details` moves to the details once loaded |
| Recipients | `/recipients` | Search, pick one to start a transfer, add a recipient |
| Add recipient | `/recipients/new` | Currency, Details, Check, Done. The Details form is built from the backend's requirements for the currency. The Check step shows the account name check result, and only appears when the requirements say `nameCheck: true` (in the mock, GBP only); otherwise Details saves straight away. With `?return=send` (the "Add recipient" button in the send flow), saving goes straight back to `/send?recipient=<new id>` and keeps `amount` and `source` |
| Send flow | `/send` | Recipient, Amount, Review, Done. Amount shows every fee, the total fees, the rate and the estimated arrival before Continue. Review shows the recipient, You send, every fee, total fees, total to pay, the rate and how long the quote is held, what the recipient gets and the estimated delivery, then Confirm transfer. Done is "Transfer submitted" with the status from the backend and View activity. If the quote has expired when the user confirms (or `POST /transfers` answers 410), the flow gets a new quote for the same amount, says the rate has changed (old and new rate) and stays on Review until the user confirms again. Accepts `?recipient=`, `?amount=`, `?source=` |
| Log in | `/login` | Email and password. Accepts `?next=` (see Sessions) |
| One-time code | `/login/verify` | Shown when the backend answers a login with a code challenge. Paste and autofill work. "Send the code again" and "Send it by email/text message instead". Reloading it asks the user to log in again |
| Locked log in | `/login`, `/login/verify` | Shown when the backend answers 423: why, when to try again, what to do if it was not you. Wrong password or code warns how many attempts are left |
| Create an account | `/register` | Name, email, password (at least 8 characters), terms checkbox |
| Log out | Top bar | Avatar button opens a panel with the signed-in user and "Log out" |

### Marketing site

Public pages in the `(marketing)` route group, with their own header, mobile menu and footer.
All are statically rendered. The calculators use `api.getCurrencies` and `api.createQuote`,
so they show whatever the connected backend quotes.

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
- Taking payment. The Pay step creates the transfer and stops. Payment methods depend on the backend's provider.
- Editing or deleting recipients. Recipient detail screen.
- Cards, settings, statements, notifications.
- Recipient types other than a bank account in the recipient's name (business recipients, email or phone recipients, addresses). The contract can describe more fields; the mock does not ask for them.
- Brand photography, flag artwork for currencies and an icon set from the identity designer. Currency marks are code badges and icons are simple line drawings until then.
- Master logo artwork. `public/brand/` is a careful trace from the guideline PDF (see `brand-source/README.md`).
- Other languages. All copy is already in one message file.

## Mock name check

The mock asks for a name check for GBP recipients only (as for UK payees under Confirmation of
Payee). EUR, USD and NGN recipients are saved without one, and the mock refuses a check for them.
For GBP the check answers from the name typed, in any letter case, first rule wins:

| Name contains | Result |
| --- | --- |
| `close` | `CLOSE_MATCH`, suggesting the name with "close" replaced by "Clara" (Close Tester becomes Clara Tester) |
| `wrong` | `NO_MATCH` |
| `offline` | `UNAVAILABLE` |
| anything else | `MATCH` |

Mock account details: GBP sort code (6 digits) and account number (8 digits), EUR IBAN,
USD routing number (9 digits) and account number (4 to 17 digits), NGN bank (from four invented
banks) and account number (10 digits). Examples such as `000000` are placeholders. Nigerian
recipients are NGN only; the mock offers no USD account in Nigeria.

## Mock quotes and the rate-changed state

Mock quotes last 30 minutes. To see or test the "rate changed" state, set a shorter life in
the browser's sessionStorage, for example in the console:

```js
sessionStorage.setItem("remi.mock.quoteTtlMs", "5000") // quotes made from now on expire after 5 seconds
sessionStorage.removeItem("remi.mock.quoteTtlMs")      // back to 30 minutes
```

Each quote for a currency pair that has expired moves that pair's sample rate down by 0.1% for
the next quote, so a new quote after an expired one has a new rate (2,000 NGN per GBP becomes
1,998). `POST /transfers` with an expired quote answers 410. The end-to-end test sets the key to
one second, waits for the quote to expire, removes the key and confirms
(`e2e/send-flow.spec.ts`). The mock user is Tola Sample; the mock adds the balances up in GBP
at its sample rates for `GET /balances/summary`.

## Connect a backend

1. Set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL` in `.env.local`. Set
   `NEXT_PUBLIC_SITE_URL` to the public address for canonical links, Open Graph and the sitemap.
2. Implement these endpoints. Shapes are defined, with field names and types, in `src/lib/api/types.ts`.

| Method and path | Returns | Purpose |
| --- | --- | --- |
| `GET /session` | `Session` | Current user, profile, locale, feature flags. Must answer 401 when there is no session |
| `POST /auth/login` | `AuthResult` | Body: `email`, `password`. `AUTHENTICATED` with a `Session`, or `CHALLENGE` with `challengeId`, `method` (`SMS` or `EMAIL`) and a masked `destinationHint` |
| `POST /auth/challenge` | `AuthAuthenticated` | Body: `challengeId`, `code`. Completes a one-time code challenge |
| `POST /auth/challenge/resend` | `AuthChallenge` | Body: `challengeId`, optional `method` (`SMS` or `EMAIL`). Sends the code again, by the other method if given |
| `POST /auth/register` | `AuthResult` | Body: `name`, `email`, `password`. Same answer shapes as login |
| `POST /auth/logout` | empty | Ends the session. Any 2xx status, body ignored |
| `GET /home/layout` | `HomeLayout` | Which home blocks show, in what order: `SUMMARY`, `BALANCES`, `TASKS`, `ACTIVITY`, `CALCULATOR`. A `SUMMARY` followed directly by `ACTIVITY` sits beside it on screens 1280px and wider |
| `GET /currencies` | `string[]` | Currency codes the user can send from |
| `GET /balances` | `Balance[]` | All balances |
| `GET /balances/:id` | `Balance` | One balance with account details |
| `GET /balances/summary` | `BalanceSummary` | `total` (Money) and `asOf` (ISO 8601): every balance added up in the user's main currency at the backend's rates. Home shows it as sent. `summary` is a reserved word under `/balances/` |
| `GET /activities?search&statuses&currency&cursor&size` | `ActivityPage` | Paged transaction list. `statuses` is comma separated |
| `GET /activities/:id` | `Activity` | One transaction |
| `GET /recipients?search` | `Recipient[]` | Saved recipients |
| `GET /recipients/:id` | `Recipient` | One recipient |
| `GET /recipient-requirements?currency` | `RecipientRequirements` | The fields a recipient in that currency needs, with their validation rules (length, pattern, options), examples and help text, and `nameCheck`: whether the name is checked before saving. The Details form is drawn from this, so the rules can change without a frontend release |
| `POST /recipients/check` | `NameCheck` | Body: `name`, `currency`, `details` (keyed by field `key`). Only called when the requirements have `nameCheck: true`. Checks the name against the account. Returns `MATCH`, `CLOSE_MATCH` (with `suggestedName`), `NO_MATCH` or `UNAVAILABLE` |
| `POST /recipients` | `Recipient` | Body as for the check. Creates the recipient; it then appears in `GET /recipients` |
| `POST /quotes` | `Quote` | Body: `sourceCurrency`, `targetCurrency`, and one of `sourceAmount` or `targetAmount` |
| `POST /transfers` | `Transfer` | Body: `quoteId`, `recipientId`, optional `reference`. Creates an unpaid transfer. Answer 410 when the quote has expired: the send flow then gets a new quote and asks the user to review again |
| `POST /transfers/:id/cancel` | `Activity` | Cancels an unpaid transfer |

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
then the code `123456`. Registering accepts any valid details and saves nothing. The mock keeps
one flag in `sessionStorage` (`remi.mock.signedIn`), nothing else. The demo password and code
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
  lib/api/        types.ts (contract), mock.ts, http.ts, index.ts (picks one)
  lib/            use-query.ts, format.ts, field-validation.ts, safe-redirect.ts, auth-errors.ts,
                  marketing-site.ts (routes, metadata, sitemap)
  messages/       en.ts (app copy), marketing.en.ts (marketing copy)
  styles/         tokens.css (brand), primitives.css (the primitives), base.css (components and layouts), marketing.css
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
  so the swap does not move the layout; extended Latin loads only when a page needs it). Balances,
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

Current state: 89 unit tests and 74 end-to-end tests pass. The end-to-end suite has not
been run in GitHub Actions yet, only locally against Chrome.
