# Quality gates

A change is done when `npm run check` passes. CI runs the same steps on every push and
pull request.

| Gate | Command | What it catches |
| --- | --- | --- |
| Types | `npm run typecheck` | Type errors, with strict mode on |
| Lint | `npm run lint` | React and Next.js rule violations, including hook misuse |
| Unit | `npm run test` | Formatting (amounts grouped and read back, list dates, sentence-case currency names), motion tokens against tokens.css and the 50 degree step direction, quote and fee maths, corridors, mock behaviour, mock against contract, expired quotes, payment intents (lock, hash, every confirm refusal in order, the PIN lock, the authenticator threshold, limits per tier), the transfer state machine for every provider outcome with refunds and balanced journal entries, KYC timing, sign-up's two codes, the HTTP client's confirm errors, multipart upload, streamed agent events and polling, app copy against the brand voice (no em dashes, no speed, safety or savings promises), the demo agent's golden utterances and injection cases, the admin mock, onboarding routing, return paths, photo checks and the QR drawing |
| Build | `npm run build` | Production build failures |
| End to end | `npm run test:e2e` | Full send flow with every fee, the rate and the arrival estimate before Continue, the payment method, the payment slip, the confirm sheet (PIN pad by keyboard and keys, wrong PIN, the lock, the authenticator code, a bottom sheet on a phone, a quote that runs out in the sheet), the live status timeline and Done, the rate-changed state after an expired slip, a declined card, a bank transfer with its details and cancel, a payment over the limit, an amount the backend refuses, search, filter, paging, error states, the home greeting and recent activity with no balances, the transaction timeline and refund, step motion along the brand angle and none under reduced motion, navigation at 1440, 1024 (sheet), 768 and 390px, no horizontal scroll, no console errors. Primitives where screens use them (`e2e/primitives.spec.ts`): the currency Select by keyboard (open, arrows, typeahead, Escape, focus back) and by pointer, grouped amounts, the busy figure, the navigation Sheet's focus trap and Escape, the bottom Sheet and its swipe, the cancel Dialog and its toast announcement. Empty and error states with their next action, a tooltip on the way back, the activity filter as a radio group whose marker slides or, with reduced motion, does not. Add recipient for NGN, USD and GHS mobile money, validation errors and focus, each name check outcome for NGN, no Check step where the requirements do not ask for one, the entry from the send flow and the return to it. Sign-up with the email code and then the phone code. Phone layout at 320, 360 and 390px (`e2e/mobile-layout.spec.ts`): on the landing, pricing, send money, home, recipients, transaction and send screens no word or figure breaks across lines, no amount is cut off in its field, no status is shortened, the quote anatomy's labels and figures never overlap, the quote's swap button covers no currency, label or figure, and the app's top bar symbol is a 44px target |
| Remi Boost end to end | part of end to end | Remi (`e2e/remi.spec.ts`): the PRD journey from a plain request to a slip, the PIN sheet, the live timeline and the receipt, under 90 seconds; typing yes never confirms a slip; a wrong PIN; an expired slip; Remi unavailable with the classic flow offered; suggestions, quote, recipient picker, activity and handoff cards; the composer keys; the conversation list and search; a missing conversation. Onboarding (`e2e/onboarding.spec.ts`): the full path at 390px ending on Remi, PIN mismatch and too few digits, skipping the authenticator, `?return=` from Profile, signing in again with no PIN, a rejected and a slow identity check, a finished account skipping onboarding, 320 and 390px. Account (`e2e/account.spec.ts`): activity summary and filters, the transaction page with copy, cancel and Send again, the receipt, recipients view, edit and delete, notifications and the unread count. Profile (`e2e/profile.spec.ts`): the four tabs, the bell, limits, payment methods with the simulated card form, security, preferences, the `/home` redirect and the offline page. Admin (`e2e/admin.spec.ts`): sign-in with the code and its own session, an AML review held, approved, completed, balanced and receipted, a conversation with each turn's trace, empty and error states |
| Accessibility | part of end to end | axe scan for WCAG 2.2 A and AA, after loading and entrance animations have settled, on every screen, each send step, the payment slip and each confirm sheet state, the status timeline, each add recipient step and outcome, the cancel dialog and sheet, the open currency list, the open account menu, the navigation sheet, a tooltip and a toast, the log in, code, locked and register screens, every onboarding step with reduced motion, Remi's thread and cards, and each admin screen |

End-to-end tests run against the production build on the mock backend. Run `npm run build`
first. Import `test` from `e2e/fixtures.ts`, not from `@playwright/test`: it starts each test
signed in to the mock, with payment slips held for 10 minutes. Use `test.use({ signedIn: false })`
to start signed out, `test.use({ controls: { ... } })` to set the simulated providers' outcomes,
`signIn(page)` to log in through the screens and `confirmWithPin(page)` to confirm an open slip. To use an installed Chrome instead of Playwright's browser: `PW_CHANNEL=chrome npm run test:e2e`.

## Before a release, by hand

- Keyboard only: log in with the code, complete a transfer, cancel it and log out without a mouse.
- Password managers and SMS code autofill on iOS and Android fill the auth forms.
- Screen reader: VoiceOver on Safari and NVDA on Firefox, same journey.
- 200% zoom and 320px width: no lost content.
- Real devices: one iOS and one Android phone.
- Against the real backend: every endpoint in the README table.

## Adding a screen

1. Add its data to the contract in `types.ts`, then to `mock.ts` and `http.ts`.
2. Add a unit test that parses the mock response with the schema.
3. Build the screen with existing components and tokens; add copy to `messages/en.ts`.
4. Cover loading, empty and error states.
5. Add an end-to-end test with an axe scan.
