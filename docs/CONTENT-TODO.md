# Marketing site: content that needs client sign-off

Everything on the public site (`src/app/(marketing)`) that the client must supply, confirm or
approve before launch. Copy lives in `src/messages/marketing.en.ts`; visible gaps use the
`Placeholder` component and show the label "Awaiting client content".

"Row n" refers to the requirements table in the compliance research (`docs/COMPLIANCE-UX.md`
on the main checkout). That research is a brief for a compliance adviser, not legal advice.

## Placeholders shown on the site

| Page | Item | Why it needs sign-off |
| --- | --- | --- |
| Every page (footer) | Regulatory information: who provides the service, its regulator and register number | No statement about authorisation or regulation can be made until the client confirms the regulated entity and licence type (rows 24, 25; open questions 1 and 2) |
| Every page (footer) | Company name, registered office and company number | Legal identity of the firm; must match the regulated entity |
| `/` (products, balances) | How money in Remi balances is protected, and whether FSCS cover applies | E-money firms must not imply FSCS cover, overstate safeguarding or call balances "bank accounts" (row 24) |
| `/` (security band) and `/security` | How customer money is protected | Same as above. Wording must come from the client's compliance team (row 24) |
| `/send-money` | What can delay a transfer, and any maximum delivery times for payments to UK accounts | Maximum execution time is required for UK sterling payments; honest estimates and causes of delay are expected for one-leg payments (row 4) |
| `/pricing` | Fee schedule, including any other charges | Charges must be complete and shown up front; no drip pricing (rows 1, 3, 5) |
| `/pricing` | Exchange rate margin: whether the rate includes a margin over a reference rate | If it does, it must be shown as a cost; affects whether any "low fee" style wording is possible (rows 3, 6; open question 10) |
| `/pricing` | Third-party fees: whether intermediary or recipient banks can reduce the amount received | The FCA expects a warning before payment where this can happen (row 3) |
| `/security` | How to report fraud, including a phone or live chat route | A real-time human route is expected for fraud (row 28); scam reporting route (rows 19, 23) |
| `/about` | Company background, team and registered details | Company facts the client must supply |
| `/help` | Contact details, opening hours and how to make a complaint | Complaints entry point and Ombudsman signposting (rows 28, 31); help in a consistent place (WCAG 3.2.6) |
| `/legal/terms` | Terms of use | Pre-contract information (row 25). Not written here by design |
| `/legal/privacy` | Privacy notice | UK GDPR and Nigeria Data Protection Act notices, including recipients in Nigeria (rows 34, 44) |
| `/legal/cookies` | Cookie notice | PECR and GAID 2025 (rows 35, 45). See the cookie note below |
| `/legal/complaints` | Complaints procedure | FCA and CBN complaint rules, Ombudsman and CBN escalation (rows 31, 32, 41, 42) |

## Claims in the copy that need approval

| Page | Item | Why it needs sign-off |
| --- | --- | --- |
| `/` hero, page titles and descriptions | "Send money abroad and see the numbers first" and "Before you pay, Remi shows you the fee, the exchange rate and the amount your recipient gets" | Only true if every transfer shows all charges, the rate and the received amount before payment. Third-party deductions or a rate set on the day of receipt (Nigeria) could make the received amount an estimate (rows 1 to 3; open question 5) |
| `/`, `/about`, `/help` | "Hold money in more than one currency" | Depends on the licence type (e-money) and which currencies are offered (open question 2) |
| `/` products, `/send-money` | "Send from your Remi account to a bank account in another country" | Payout methods (bank only, cash, wallet) and whether domestic payments exist (open questions 6, 9). "Bank account" refers to the recipient's bank, never a Remi balance |
| `/` products | "Save the people you send money to, find them by name and start a new transfer from their saved details" | Describes the current app. Recipient data rules may change this (rows 15 to 17) |
| `/` steps, `/help` | The three steps and "Choose a recipient, enter an amount and check the quote. Then review the summary, confirm and pay" | Must match the live flow, including authentication and any scam warning steps added later (rows 10, 11, 29) |
| `/send-money` | "You can sign up online"; "The details we ask for depend on the country and the currency" | Sign-up and recipient data requirements (rows 17, 33) |
| `/send-money` | "Sometimes we may need more information about you or the payment before it can go ahead" | Describes checks and possible delays (rows 20, 33) |
| `/send-money`, `/help` | "Your quote shows an estimated arrival time before you pay. It is an estimate, not a guarantee" | For UK sterling payments a maximum execution time applies and must be stated (row 4) |
| `/send-money`, `/help` | "You can cancel a transfer from its page in your account as long as you have not paid for it yet" | Revocation rules and cut-off times (row 21). What happens after payment is not stated |
| `/pricing` | "Remi charges a fee to send money. The fee depends on the amount and the currencies" | Fee model (open question 10). Must not be contradicted by any "free" offer (row 6) |
| `/pricing`, `/help` | "The quote shows the exchange rate for your transfer" | Quote validity and whether the payout rate can differ from the quoted rate (open question 5; CBN rate on day of receipt) |
| `/pricing`, every calculator | Demo note: "Figures shown on this demo are examples from a test system" | Shown only while `NEXT_PUBLIC_API_MODE` is `mock`. Decide what replaces it when a real backend is connected, for example a note on how long a quote holds |
| Every calculator | "When you send money, your own quote shows the fee, the exchange rate and the estimated arrival before you pay" | Same basis as the hero claim (rows 1 to 3) |
| Every calculator | Default example of 100 GBP to NGN | Assumes the UK to Nigeria corridor is the main one. Confirm the default pair and amount |
| Every calculator | Delivery estimate text comes from the backend. The mock returns "In seconds" for same-currency quotes | Backend wording must not promise speed. Confirm the real backend's estimate wording |
| `/` security band, `/security`, `/help` | "Never share a code we send you, with anyone. That includes someone who says they work for Remi" | Implies Remi staff never ask for codes. Must match the client's real policy and SCA design (row 10) |
| `/security` | "Keep your email address and phone number up to date in your account" | Assumes the account will let users change these (settings are not built yet) |
| `/security` | Scam warning signs and "If something feels wrong" steps | Written fresh as general guidance. Must not imply scam refund cover, which does not apply to international payments (row 19) |
| `/help` | All answers, including "contact us using the details on this page" | Depend on the contact placeholder being filled |
| Footer | "Send money abroad and hold money in more than one currency. See the fee, the exchange rate and what your recipient gets before you pay." | Same basis as the hero claim |

## Other decisions for the client

| Page | Item | Why it needs sign-off |
| --- | --- | --- |
| All | Site address (`NEXT_PUBLIC_SITE_URL`) | Used for canonical links, Open Graph URLs, `sitemap.xml` and `robots.txt`. Defaults to `http://localhost:3000` |
| All | Search indexing | `robots.txt` allows the marketing pages and blocks the signed-in app. Decide whether the site should be indexed at all before launch |
| All | Cookie banner | None is built. The site sets no cookies of its own (checked: no `Set-Cookie` on any marketing page). If analytics or other non-essential cookies are added, a banner with equal accept and reject, visible without scrolling, is needed (rows 35, 45) |
| All | Wordmark, colours, typeface and illustrations | Placeholder brand. The site restyles from `src/styles/tokens.css`; the illustrations in `src/components/marketing/art.tsx` are abstract stand-ins |
| All | CBN statement that the operator does not take deposits or lend, and a glossary of terms | Required of the IMTO (row 38). Decide whether it appears on the public site |
| All | Social share image | Open Graph has title, description, URL, site name, locale and type. No share image is set until the brand exists |
