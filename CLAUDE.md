# Working on Remi with an AI coding agent

Read `docs/ARCHITECTURE.md` and `docs/QUALITY.md` first. The rules that matter most:

- Run `npm run check` before calling anything done. Do not weaken or skip a failing test
  to get it green; fix the cause.
- No `fetch` outside `src/lib/api`. New data goes into the contract, the mock and the
  HTTP client together.
- No raw colours, radii or font names in components. Use tokens from `src/styles/tokens.css`.
- No user-facing string literals in components. Add to `src/messages/en.ts`.
- Every screen handles loading, empty and error states and gets an end-to-end test with
  an accessibility scan.
- The frontend does not calculate fees or rates. It displays quotes from the backend.
- Remi is its own product. Do not copy code, assets, icons, fonts or branding from any
  other company's product.
- Mock data is invented. Never put real personal or account data in the repository.
