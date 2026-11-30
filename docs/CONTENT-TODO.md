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
| All | Brand applied from the identity standards (version 02, proposed) | Colours, Lato, the logo artwork and the 50 degree graphic language are in place. The standards are marked proposed: confirm they are final. The abstract illustrations (`art.tsx`) are gone; photography and the R symbol replace them |
| All | Logo artwork at very large sizes | Rebuilt on main (5dc86fc): straight 50 degree edges, a round bowl and an exact i-dot, so the oversized R on the Security and legal pages no longer shows notches. Confirm the rebuild against the master artwork when it exists (standards page 19) |
| All | CBN statement that the operator does not take deposits or lend, and a glossary of terms | Required of the IMTO (row 38). Decide whether it appears on the public site |
| All | Social share image | Open Graph has title, description, URL, site name, locale and type. No share image is set until the brand exists |

## Placeholder photography and video (replace before launch)

Every photograph and video of people on the public site is an AI-generated placeholder. Each must
be replaced with commissioned photography before launch, following the art direction on page 13 of
the brand standards: observed, not staged; everyday people across ages and backgrounds with natural
gestures; soft daylight, real environments and authentic skin texture; intentional copy space and
human-scale perspectives. Avoid artificial stock smiles, luxury cliches, synthetic-looking imagery
and cash rain.

The manifest is `src/components/marketing/media.ts` (every file has `status: "placeholder-generated"`).
A unit test fails if a file in the manifest is missing from `public/media/` or from this list.
When a file is replaced: keep the name or update the manifest, rewrite its alt text in
`src/messages/marketing.en.ts` (`media.*.alt`) to describe the new picture, check the place caption
still fits, and set its status to `commissioned`.

| File | What it shows now | Where it appears | Notes for the shoot |
| --- | --- | --- | --- |
| `hero-poster.webp` | Woman at her kitchen window, morning, Kent | `/` hero, the framed panel from 900px (the still under the video, and the LCP element) | First frame of the hero video. Shown cropped to a portrait panel with the subject on the right |
| `hero-1080.mp4`, `hero-1080.webm`, `hero-720.mp4`, `hero-720.webm` | Same scene, 7 second seamless loop, slow push-in, silent | `/` hero, the framed panel from 900px | Keep it silent, under 10 seconds and loopable, with the copy space on the left for the whole clip. The WebM files are VP9 encodes of the MP4s for browsers without H.264 |
| `hero-kitchen-portrait.webp` | Same scene, 4:5 crop | `/` hero below 900px, under the quote card | Needs the face in the upper half and calm space at the bottom for the type |
| `hero-kitchen.webp`, `hero-kitchen-900.webp` | Source still of the hero scene | Not shown | The video was made from a different take; delete these or replace the poster with them once the final hero is chosen |
| `recipient-1080.mp4`, `recipient-1080.webm`, `recipient-720.mp4`, `recipient-720.webm`, `recipient-poster.webp` | Man on a veranda in Abuja reading his phone, 8 second loop, silent | `/` UK to Nigeria band, recipient side (mirrored there) | Has a pause control (longer than 5 seconds) |
| `recipient-veranda.webp`, `recipient-veranda-900.webp` | Same man and veranda, still | `/about` header | Subject on the left third; the type sits bottom left |
| `sender-bus.webp`, `sender-bus-900.webp` | Student on a bus in Manchester, rain on the window | `/` UK to Nigeria band, sender side, caption "Manchester" | 4:5, cropped to the band |
| `sender-kitchen-evening.webp`, `sender-kitchen-evening-900.webp` | Nurse home from a shift, Birmingham | `/help` header | 3:2, subject left of centre |
| `family-sofa.webp`, `family-sofa-900.webp` | Grandmother and granddaughter on a sofa, Lagos | Not shown since the landing rebuild | 4:5 |
| `sender-bridge.webp`, `sender-bridge-900.webp` | Man on a Thames footbridge at dusk | `/send-money` header | 3:2; the sky is the copy space |
| `market-trader.webp`, `market-trader-900.webp` | Fabric trader at a Lagos market stall | Not shown since the landing rebuild | 3:2 |
| `detail-table.webp`, `detail-table-900.webp` | Hands, notebook, coffee and a phone face down | `/pricing` header | 3:2, copy space on the right |
| `phone-violet.webp` | Hand holding a phone straight on, Remi Violet backdrop, lilac sleeve | `/` product story, steps 1 and 2 | PNG-derived WebP with a transparent screen. A new plate needs its four screen corners measured into `public/media/phone-plates.json`; keep the arm leaving by the bottom and left edges |
| `phone-midnight.webp` | Hand holding a phone tilted about 10 degrees, Midnight backdrop, violet rim light | `/` product story, steps 3 and 4 | As above |

## New copy on the rebuilt site that needs approval

| Page | Item | Why it needs sign-off |
| --- | --- | --- |
| `/` UK to Nigeria band | Brand line "Money in motion." in the band's caption | Proposed in the brand standards for brand communications. Confirm it can be used on the public site |
| `/` UK to Nigeria band | "From the UK to Nigeria." | Assumes the UK to Nigeria corridor is the main one (open question on markets) |
| `/` UK to Nigeria band | Place captions: Manchester, Abuja | They describe the placeholder photos. Recheck them against the commissioned photography |
| `/` product story | Step 4, "Follow the transfer": "Each transfer has its own page in your account, with its status, what you pay and what your recipient gets." | Describes the current transaction page. Must stay true as statuses and tracking change (rows 8, 20) |
| `/` product story | The four example phone screens | Drawn from the current send flow and transaction page, with invented names (the mock's sample names) and the example quote. Update them if the flow changes, for example if authentication or a scam warning step is added (rows 10, 11, 29) |
| `/` product story | "Example screens. The names are invented and the figures are an example quote from a test system." | Shown while `NEXT_PUBLIC_API_MODE` is `mock`. With a real backend it reads "Example screens. The names are invented." and the figures become a live example quote: decide whether a live quote may appear on the marketing site at all, and how long it holds (open question 5) |
| `/` hero | The quote card replaces the glass chips: the page's one calculator, default 100 GBP to NGN | Same basis and default pair as every calculator |
| `/` closing scene | "Open a Remi account" with the Sign up action in Signal Lime | Existing approved copy; new treatment only |
| All with video | Control names: "Pause the video of a morning in a kitchen", "Pause the video of an afternoon on a veranda" and their "Play" versions | Plain descriptions of the placeholder clips. Rewrite with the final footage |
| All | Alt text for every photograph (`media.*.alt`) | Describes the placeholder images. Rewrite for the commissioned photography |

## New copy from the landing page rebuild (UI pass, December 2026)

The landing page was rebuilt after the client's review: the live quote in the hero, product tiles,
a shorter story, the quote anatomy, where you can send, the UK to Nigeria band, safety tiles, top
questions, and one "Important information" block per scene. Existing approved copy is reused where
it fits; these strings are new and need sign-off.

| Where | Key | Text | Why it needs sign-off |
| --- | --- | --- | --- |
| Hero quote card, every calculator | `calc.held`, `calc.heldLabel` | "Quote held until {time}", "Quote held until" | Shows the quote's `expiresAt` from the backend. Confirm quotes are held and that the time shown is the one the backend enforces (decision 15; open question 5) |
| Hero quote card | `nav.sendMoney` as the card's action | "Send money" (links to sign up) | Existing label, new use: the card's primary action goes to sign up. Confirm |
| Mobile menu | `nav.close` | "Close" | Plain control label |
| Product tiles | `home.products.balances.link`, `home.products.recipients.link` | "Questions about balances" (to /help), "How sending works" (to the story) | Link labels |
| Product tiles | `home.products.balances.row`, `home.products.balances.screen` | "{code} balance", "Example Remi screen: balances in more than one currency." | The balances fragment lists currencies from `api.getCurrencies()` with no amounts. Confirm which currencies can be held (open question 2) |
| Every number before you pay | `home.anatomy.title`, `home.anatomy.lead` | "Every number before you pay", "This is the quote above, line by line. Change the amount or a currency and it changes with it." | Same basis as the hero claim (rows 1 to 3) |
| Every number before you pay | `home.anatomy.held` | "A quote is held for a short time. If it runs out before you pay, you get a new quote and see its figures before you confirm." | Describes decision 15 (an expired quote is never confirmed). Must stay true of the live flow |
| Where you can send | `home.corridors.title`, `home.corridors.lead`, `home.corridors.label`, `home.corridors.loading`, `home.corridors.empty` | "Where you can send", "The currencies you can send to today.", "Currencies you can send to", loading and empty lines | The list comes from `api.getCurrencies()`. Confirm the backend's list means "can send to" and whether corridors differ by currency pair (open question on markets) |
| Safety | `home.security.name.title`, `home.security.name.body` | "Check the name before you pay", "Where a name check is available for the account, Remi checks the name you enter against it when you save a recipient, and tells you if it does not match." | The check runs only where the backend asks for it (decision 10: `nameCheck` in the recipient requirements; the mock asks for it for GBP only), so the copy says "where available" and names no country. Confirm against the live Confirmation of Payee set-up and any Nigerian name lookup (rows 15 to 17) |
| Safety | `home.security.cancel.title` with `faq.cancel.a` | "You can cancel before you pay" | Describes current cancellation (row 21) |
| Safety, footer | `info.title` | "Important information" | Heading for the designed slot that holds the regulatory, company and money-protection placeholders |
| Top questions | `home.help.title`, `home.help.link` | "Common questions", "See all questions" | Labels |

The landing page placeholders moved: "How money in Remi balances is protected" (was in the products
section) and "How customer money is protected" now sit together in the safety scene's "Important
information" card; the footer's regulatory and company placeholders sit in the footer's
"Important information" block. The text of each is unchanged.

Photography: `family-sofa` and `market-trader` are no longer shown (the people section was replaced
by one band). In the band the veranda footage is mirrored so the recipient faces in across the 50
degree seam; recheck this crop with the commissioned shoot.

## New copy from the navigation and site-wide pass (stage 3)

The header now has two panels (Send money, Your account), the phone menu mirrors them as accordion
groups, the footer lists the whole site, and the quote card can swap its currencies and shows the
time left on the quote. These strings are new and need sign-off. The account features have no
public pages of their own, so their links go to the help topic or page that explains them.

| Where | Key | Text | Why it needs sign-off |
| --- | --- | --- | --- |
| Header, Send money panel | `nav.send.featured.body` | "See the fee, the exchange rate and what your recipient gets before you pay." | Same basis as the hero claim (rows 1 to 3) |
| Header, Send money panel | `nav.send.abroad`, `nav.send.abroad.body` | "Send money abroad", "From your Remi account to a bank account in another country." | Payout methods (open questions 6, 9). "Bank account" is the recipient's bank, never a Remi balance |
| Header, Send money panel | `nav.send.fees`, `nav.send.fees.body` | "How fees work", "The fee and the exchange rate are on your quote before you pay." | Same basis as the hero claim |
| Header, Send money panel | `nav.send.rate`, `nav.send.rate.body` | "Check a rate", "Try an example quote for an amount and a pair of currencies." | Links to the landing page's quote card. With a real backend the quote is live: decide whether that may appear on the public site (open question 5) |
| Header, Send money panel; footer | `nav.send.track`, `nav.send.track.body` | "Track a transfer", "Each transfer has a page in your account that shows its status." | Describes the current transaction page (rows 8, 20). Links to the help topic on sending |
| Header, Send money panel | `nav.destinations` | "Where you can send" | Heads one link per currency from `api.getCurrencies()`, each to `/send-money?to=CODE`. Same question as the corridors list: does the backend's list mean "can send to" |
| Header, Your account panel | `nav.account`, `nav.account.featured.body` | "Your account", "Keep balances in different currencies in your Remi account and see each one in the same place." | Licence type and which currencies can be held (open question 2) |
| Header, Your account panel | `nav.account.balances`, `nav.account.balances.body` | "Balances", "Hold money in more than one currency." | As above |
| Header, Your account panel | `nav.account.addMoney`, `nav.account.addMoney.body` | "Add money", "Add money to a balance by bank transfer." | Describes the app (decision 14: money is added by a bank transfer to a balance's details). Confirm the funding methods |
| Header, Your account panel | `nav.account.recipients`, `nav.account.recipients.body` | "Recipients", "Save the people you send money to." | Describes the app (rows 15 to 17) |
| Header, Your account panel | `nav.account.security`, `nav.account.security.body` | "Security", "Keep your account safe and spot a scam." | Links to `/security` |
| Header panels | `nav.features`, `nav.featured` | "Features", "Featured" | Labels |
| Help, Your account | `faq.addMoney.q`, `faq.addMoney.a` | "How do I add money to a balance?", "Open the balance in your account and make a bank transfer to the details shown there." | As `nav.account.addMoney` |
| Help, Sending money; `/send-money` | `faq.recipient.q`, `faq.recipient.a` | "How do I save a recipient?", "Enter their full name and bank details. The details we ask for depend on the country and the currency. Where a name check is available for the account, Remi checks the name before you save." | Recipient data rules and the name check (decision 10; rows 15 to 17) |
| Footer | `footer.send`, `nav.contact` | "Send money" (column heading), "Contact us" (to the help page's contact section) | Labels. The footer now lists every public page in four columns: Send money, Your account, Company, Legal |
| Quote card, every calculator | `calc.swap` | "Swap the currencies" (the button's name) | The amount sent becomes what the recipient was getting on the quote shown, so the reverse quote is for a comparable sum; the figure is the backend's |
| Quote card, every calculator | `calc.left` | "{time} left" | A countdown to the quote's `expiresAt`, shown beside "Quote held until". Not read out by screen readers |
| Quote card, every calculator | `calc.expired`, `calc.refresh` | "This example quote has expired.", "Get a new quote" | Shown once `expiresAt` passes; the figures are struck through and a new quote is one press away (decision 15) |
| Carousels | `carousel.previous`, `carousel.next` | "Previous", "Next" | Button names |
| Phone, every page | `nav.sendMoney` as a pinned button | "Send money" (links to sign up) | Appears at the foot of the screen once the first scene has scrolled away. Same label and target as the hero card's action |

The corridor pills on the landing page now link to `/send-money?to=CODE` too, so each one opens the
calculator with that currency chosen.
