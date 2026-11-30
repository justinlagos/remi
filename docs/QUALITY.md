# Quality gates

A change is done when `npm run check` passes. CI runs the same steps on every push and
pull request.

| Gate | Command | What it catches |
| --- | --- | --- |
| Types | `npm run typecheck` | Type errors, with strict mode on |
| Lint | `npm run lint` | React and Next.js rule violations, including hook misuse |
| Unit | `npm run test` | Formatting, quote and fee maths, mock behaviour, mock against contract |
| Build | `npm run build` | Production build failures |
| End to end | `npm run test:e2e` | Full send flow, cancel, search, filter, paging, error states, navigation at 1440, 1024, 768 and 390px, no horizontal scroll, no console errors. Log in with a code, wrong password, wrong code, pasting a password and a code, lockout after 5 failures with warnings, resending the code by another method, register, form validation and focus, session guard with return to the page, unsafe `next` values, log out |
| Accessibility | part of end to end | axe scan for WCAG 2.2 A and AA on every screen, each send step, the cancel dialog, the log in, code, locked and register screens (also with errors shown) and the account panel |

End-to-end tests run against the production build on the mock backend. Run `npm run build`
first. Import `test` from `e2e/fixtures.ts`, not from `@playwright/test`: it starts each test
signed in to the mock. Use `test.use({ signedIn: false })` to start signed out, and `signIn(page)`
to log in through the screens. To use an installed Chrome instead of Playwright's browser: `PW_CHANNEL=chrome npm run test:e2e`.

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
