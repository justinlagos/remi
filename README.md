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
| Home | `/home` | Balances, tasks, recent transactions, rate calculator. Block order and visibility come from the backend |
| Transactions | `/transactions` | Search, status filter, paging |
| Transaction detail | `/transactions/[id]` | Amounts, status, cancel for unpaid transfers |
| Balance | `/balances/[id]` | Amount, account details, transactions in that currency |
| Recipients | `/recipients` | Search, pick one to start a transfer, add a recipient |
| Add recipient | `/recipients/new` | Currency, Details, Check, Done. The Details form is built from the backend's requirements for the currency. The Check step shows the account name check result, and only appears when the requirements say `nameCheck: true` (in the mock, GBP only); otherwise Details saves straight away. With `?return=send` (the "Add recipient" button in the send flow), saving goes straight back to `/send?recipient=<new id>` and keeps `amount` and `source` |
| Send flow | `/send` | Recipient, Amount, Review, Pay. Accepts `?recipient=`, `?amount=`, `?source=` |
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
  `mkt-`. Marketing tokens are one commented block at the end of `src/styles/tokens.css`.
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
- The final brand. Colours, type and the wordmark are placeholders (see Rebranding).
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
| `GET /home/layout` | `HomeLayout` | Which home blocks show, in what order |
| `GET /currencies` | `string[]` | Currency codes the user can send from |
| `GET /balances` | `Balance[]` | All balances |
| `GET /balances/:id` | `Balance` | One balance with account details |
| `GET /activities?search&statuses&currency&cursor&size` | `ActivityPage` | Paged transaction list. `statuses` is comma separated |
| `GET /activities/:id` | `Activity` | One transaction |
| `GET /recipients?search` | `Recipient[]` | Saved recipients |
| `GET /recipients/:id` | `Recipient` | One recipient |
| `GET /recipient-requirements?currency` | `RecipientRequirements` | The fields a recipient in that currency needs, with their validation rules (length, pattern, options), examples and help text, and `nameCheck`: whether the name is checked before saving. The Details form is drawn from this, so the rules can change without a frontend release |
| `POST /recipients/check` | `NameCheck` | Body: `name`, `currency`, `details` (keyed by field `key`). Only called when the requirements have `nameCheck: true`. Checks the name against the account. Returns `MATCH`, `CLOSE_MATCH` (with `suggestedName`), `NO_MATCH` or `UNAVAILABLE` |
| `POST /recipients` | `Recipient` | Body as for the check. Creates the recipient; it then appears in `GET /recipients` |
| `POST /quotes` | `Quote` | Body: `sourceCurrency`, `targetCurrency`, and one of `sourceAmount` or `targetAmount` |
| `POST /transfers` | `Transfer` | Body: `quoteId`, `recipientId`, optional `reference`. Creates an unpaid transfer |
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
  components/     ui.tsx (buttons, inputs, modal, stepper), app-shell.tsx, activity-row.tsx,
                  form.tsx (auth fields: text, password, checkbox, form error),
                  fields.tsx (recipient fields: text, select, checkbox, notices),
                  requirement-field.tsx (draws one backend-described field),
                  session.tsx (session provider and gate)
    marketing/    site header and footer, quote calculator, FAQ, placeholder, illustrations
  lib/api/        types.ts (contract), mock.ts, http.ts, index.ts (picks one)
  lib/            use-query.ts, format.ts, field-validation.ts, safe-redirect.ts, auth-errors.ts,
                  marketing-site.ts (routes, metadata, sitemap)
  messages/       en.ts (app copy), marketing.en.ts (marketing copy)
  styles/         tokens.css (brand), base.css (components and layouts), marketing.css
```

## Rebranding

Edit `src/styles/tokens.css`. The "brand" block at the top holds the placeholder ink,
accent and font. Components read semantic tokens only, such as
`--color-interactive-primary`, so they follow automatically.

- Wordmark: the text "Remi" in `components/app-shell.tsx`, `send-flow.tsx` and `app/(auth)/auth-shell.tsx` (class `logo`), and in
  `components/marketing/site-header.tsx` and `site-footer.tsx` (class `mkt-wordmark`). Replace with the logo file.
- Marketing illustrations: abstract shapes in `components/marketing/art.tsx`, coloured from tokens.
- Favicon: `src/app/icon.svg`.
- Font: Inter, self-hosted through `@fontsource-variable/inter`, imported in `src/app/layout.tsx`.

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

Current state: 78 unit tests and 68 end-to-end tests pass. The end-to-end suite has not
been run in GitHub Actions yet, only locally against Chrome.
