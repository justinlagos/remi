# Remi Boost: building the PRD on this codebase

Source: "Remi Boost, MVP Product Requirements" (Andoria AI, 8 Nov 2026). Decisions taken with
Justin on 1 Dec 2026:

- Follow the PRD's pay-per-transfer model. Remi Boost holds no balances: no balances, Add
  money, account details or conversions anywhere in the app or on the site. The sender pays
  each transfer by card or bank transfer when confirming.
- Keep the violet Remi brand (tokens, logo, guideline). The PRD's green mockups set
  direction only. Product name in the UI stays "Remi" until the client confirms "Remi Boost".
- Build generative banking first (Remi, the conversational payments agent), then every P0 gap.

## The rules that matter (on top of CLAUDE.md)

- Remi proposes, the platform executes. Every amount, rate, fee, limit and recipient on a
  card comes from a platform call (`api.getPaymentIntent`, `api.getTransfer`, ...), never from
  agent text. Only `api.confirmPaymentIntent` with the user's PIN on a server-backed slip moves
  money. Typing "yes" never confirms anything.
- Screens show "Simulated" wherever `api.getEnvironment()` says `simulated: true`.
- Status words are plain (see `StatusBadge`). Every state has a label and a tone.
- Copy rules from `src/messages/en.test.ts` apply: no speed, safety or savings promises, no
  "funds", "beneficiary", "initiate"; no em or en dashes.

## Contract

`src/lib/api/types.ts`, section "Remi Boost": environment, corridors and rates, payment
methods, payment intents (the slip), transfers with the 11-state machine and timeline,
receipts, KYC tiers and limits, security (PIN, MFA), onboarding, profile, notifications,
recipient edit and delete, and the agent (threads, messages, streamed events, cards).
`src/lib/api/admin.ts` is the separate admin contract.

## Routes

| Area | Routes |
| --- | --- |
| Remi (home) | `/remi`, `/remi/new`, `/remi/[threadId]`; `/home` answers 307 to `/remi` |
| Classic send | `/send` (flow layout) |
| Activity | `/transactions`, `/transactions/[id]`, `/transactions/[id]/receipt` |
| Recipients | `/recipients`, `/recipients/new` (flow), `/recipients/[id]` (edit) |
| Profile | `/profile`, `/profile/limits`, `/profile/payment-methods`, `/profile/security`, `/profile/preferences` |
| Notifications | `/notifications` |
| Onboarding | `/onboarding` (sends to the first unfinished step), `/onboarding/pin`, `/onboarding/mfa`, `/onboarding/kyc`, `/onboarding/kyc/document`, `/onboarding/kyc/selfie`, `/onboarding/kyc/result`, `/onboarding/meet-remi` (flow layout) |
| Offline | `/offline` (shown by the service worker) |
| Admin | `/admin/login`, `/admin`, `/admin/users`, `/admin/transactions`, `/admin/transactions/[id]`, `/admin/conversations`, `/admin/conversations/[id]`, `/admin/outbox`, `/admin/providers` |

Tabs on phones: Remi, Activity, Recipients, Profile.

## Files by area

Each area keeps its own copy file (`src/messages/<area>.en.ts`, keys prefixed `<area>.`) and
stylesheet (`src/styles/<area>.css`), so work in parallel does not collide.

| Area | Copy | Styles | Components |
| --- | --- | --- | --- |
| Remi | `remi.en.ts` | `remi.css` | `src/components/remi/` |
| Pay (slip, confirm sheet, timeline, classic send) | `pay.en.ts` | `pay.css` | `src/components/pay/` |
| Onboarding, KYC, security | `onboarding.en.ts` | `onboarding.css` | `src/components/onboarding/` |
| Activity, recipients, notifications | `account.en.ts` | `account.css` | `src/components/account/` |
| Profile, app shell tabs, bell, installable app | `profile.en.ts` | `profile.css` | `src/components/profile/` |
| Admin | `admin.en.ts` | `admin.css` | `src/components/admin/` |

## Demo values (mock backend)

Sign in with any email, password `demo-password`, code `123456`. Transaction PIN `1234`.
Authenticator code `123456`. The admin signs in with `admin@remi.test`, `demo-password`,
code `123456`. Provider outcomes are set on `/admin/providers`.
