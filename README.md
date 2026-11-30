# Remi web app

Milestone 1 of the Remi frontend. It runs end to end on a built-in mock backend. To go
live, point it at a backend that implements the contract below.

All names, balances, rates and fees in the mock are invented sample data.

## Run it

Requires Node.js 20.9 or later.

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000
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

## What is not built yet

- Sign in, sign up and session handling. The app assumes an authenticated session.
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

1. Set `NEXT_PUBLIC_API_MODE=http` and `NEXT_PUBLIC_API_BASE_URL` in `.env.local`.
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
- Requests send cookies (`credentials: "include"`). For bearer tokens, edit `headers()` in
  `src/lib/api/http.ts`. With a backend on another origin, enable CORS with credentials.
- Amounts are numbers in major units (10.50, not 1050). Dates are ISO 8601 strings.
- Recipient details are checked in the browser against the rules in `GET /recipient-requirements`
  before they are sent. The backend must still validate them; the frontend's check is a convenience.
  A `pattern` must be a JavaScript regular expression source and is matched against the whole value.

If the backend's shapes differ, adapt them in `src/lib/api/http.ts`. Screens only ever see
the types in `types.ts`.

## Structure

```
src/
  app/
    (app)/      screens with the sidebar layout
    (flow)/     full-screen step flows (send, add recipient)
  components/   ui.tsx (buttons, inputs, modal, stepper), form.tsx (text, select and checkbox
                fields with inline errors, notices), requirement-field.tsx (draws one
                backend-described field), app-shell.tsx, activity-row.tsx
  lib/api/      types.ts (contract), mock.ts, http.ts, index.ts (picks one)
  lib/          use-query.ts, format.ts, field-validation.ts (rules for backend-described fields)
  messages/     en.ts (all copy)
  styles/       tokens.css (brand), base.css (components and layouts)
```

## Rebranding

Edit `src/styles/tokens.css`. The "brand" block at the top holds the placeholder ink,
accent and font. Components read semantic tokens only, such as
`--color-interactive-primary`, so they follow automatically.

- Wordmark: the text "Remi" in `components/app-shell.tsx` and `send-flow.tsx` (class `logo`). Replace with the logo file.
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

Current state: 37 unit tests and 21 end-to-end tests pass. The end-to-end suite has not
been run in GitHub Actions yet, only locally against Chrome.
