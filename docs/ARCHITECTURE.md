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

