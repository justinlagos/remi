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
| Recipients | `/recipients` | Search, pick one to start a transfer |
| Send flow | `/send` | Recipient, Amount, Review, Pay. Accepts `?recipient=`, `?amount=`, `?source=` |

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

- Sign in, sign up and session handling. The app assumes an authenticated session. The
  marketing site links to `/login` and `/register`, which do not exist on this branch.
- Final marketing copy and all legal text. See `docs/CONTENT-TODO.md`.
- Taking payment. The Pay step creates the transfer and stops. Payment methods depend on the backend's provider.
- Adding or editing recipients, cards, settings, statements, notifications.
- The final brand. Colours, type and the wordmark are placeholders (see Rebranding).
- Other languages. All copy is already in one message file.

## Connect a backend

1. Set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL` in `.env.local`. Set
   `NEXT_PUBLIC_SITE_URL` to the public address for canonical links, Open Graph and the sitemap.
2. Implement these endpoints. Shapes are defined, with field names and types, in `src/lib/api/types.ts`.

| Method and path | Returns | Purpose |
| --- | --- | --- |
| `GET /session` | `Session` | Current user, profile, locale, feature flags |
| `GET /home/layout` | `HomeLayout` | Which home blocks show, in what order |
| `GET /currencies` | `string[]` | Currency codes the user can send from |
| `GET /balances` | `Balance[]` | All balances |
| `GET /balances/:id` | `Balance` | One balance with account details |
| `GET /activities?search&statuses&currency&cursor&size` | `ActivityPage` | Paged transaction list. `statuses` is comma separated |
| `GET /activities/:id` | `Activity` | One transaction |
| `GET /recipients?search` | `Recipient[]` | Saved recipients |
| `GET /recipients/:id` | `Recipient` | One recipient |
| `POST /quotes` | `Quote` | Body: `sourceCurrency`, `targetCurrency`, and one of `sourceAmount` or `targetAmount` |
| `POST /transfers` | `Transfer` | Body: `quoteId`, `recipientId`, optional `reference`. Creates an unpaid transfer |
| `POST /transfers/:id/cancel` | `Activity` | Cancels an unpaid transfer |

Rules the frontend relies on:

- Responses are JSON and are validated on arrival. A response that does not match the
  contract shows an error state and logs the mismatch to the console.
- Errors use normal HTTP status codes. The frontend shows a generic message with a retry.
- Requests send cookies (`credentials: "include"`). For bearer tokens, edit `headers()` in
  `src/lib/api/http.ts`. With a backend on another origin, enable CORS with credentials.
- Amounts are numbers in major units (10.50, not 1050). Dates are ISO 8601 strings.

If the backend's shapes differ, adapt them in `src/lib/api/http.ts`. Screens only ever see
the types in `types.ts`.

## Structure

```
src/
  app/
    (app)/        screens with the sidebar layout
    (flow)/       full-screen step flows (send)
    (marketing)/  public site: landing, send-money, pricing, security, about, help, legal/[doc]
    sitemap.ts, robots.ts
  components/     ui.tsx (buttons, inputs, modal, stepper), app-shell.tsx, activity-row.tsx
    marketing/    site header and footer, quote calculator, FAQ, placeholder, illustrations
  lib/api/        types.ts (contract), mock.ts, http.ts, index.ts (picks one)
  lib/            use-query.ts, format.ts, marketing-site.ts (routes, metadata, sitemap)
  messages/       en.ts (app copy), marketing.en.ts (marketing copy)
  styles/         tokens.css (brand), base.css (components and layouts), marketing.css
```

## Rebranding

Edit `src/styles/tokens.css`. The "brand" block at the top holds the placeholder ink,
accent and font. Components read semantic tokens only, such as
`--color-interactive-primary`, so they follow automatically.

- Wordmark: the text "Remi" in `components/app-shell.tsx` and `send-flow.tsx` (class `logo`), and in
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

Current state: 26 unit tests and 27 end-to-end tests pass (12 and 16 of them cover the
marketing site). The end-to-end suite has not been run in GitHub Actions yet, only locally
against Chrome.
