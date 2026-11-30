# Remi brand standards for developers

Brand standards, version 03 (elevated draft for approval). The full, illustrated version is
the page **[/brand](/brand)**; the same content as 16:9 slides is `/brand/print`, printed to
[`public/brand/Remi-Brand-Standards-v03.pdf`](../public/brand/Remi-Brand-Standards-v03.pdf).

Source: Remi brand identity standards, version 02, November 2026, marked proposed
(`brand-source/Remi_Brand_Identity_Standards_v02.pdf`). Version 03 keeps every decision in
version 02 (logo, palette, Lato, brand line, rules) and adds the detail below. Nothing here is
approved until the client signs it off; record approvals at the end of this file.

## Where things live

| What | Where |
| --- | --- |
| Tokens (colour, type, space, radius, shadow, motion, brand angle) | `src/styles/tokens.css` |
| Logo artwork, every colourway, app icon, favicon, avatar | `public/brand/*.svg` (a trace of the v02 raster; see `brand-source/README.md`) |
| Logo component | `src/components/logo.tsx` |
| Brand page and deck | `src/app/(brand)`, `src/components/brand/`, `src/styles/brand.css` (classes `bs-`), copy in `src/messages/brand.en.ts` |
| Values the page prints, logo geometry | `src/components/brand/data.ts`; `data.test.ts` fails if they drift from `tokens.css` |
| PDF | `npm run build`, then `node scripts/brand-pdf.mjs` (starts `next start` on port 3399, uses installed Chrome) |

## Logo

- Always artwork, never typeset text. Use `Logo` / `LogoSymbol` or the files; never recolour with CSS.
- Colourway by background: white or Soft Lilac → Primary (Monochrome also on Soft Lilac);
  Midnight → Reversed; Remi Violet → White knockout. Never on Signal Lime.
  Fails: Primary on Midnight (2.3:1), Reversed on white (2.1:1), Primary on Violet.
- Clear space X = a quarter of the symbol height (64.6 units in the 1149 × 261 lockup), on every side.
- Minimum: lockup 100 px / 30 mm wide; the R 24 px / 7 mm wide. The symbol files include their
  clear space (the R is 72 % of the artboard), so a 24 px R needs a 34 px image.
- Construction: the R is drawn on a 50° diagonal (`--brand-angle`). Measured from the artwork:
  top cut 50.4°, lower diagonal 50.4° (inner edge 51.7°), leg 51.5° to 52.4°.
- Lockup: top of symbol = top of the i-dot; wordmark cap height and symbol-to-wordmark gap are
  both 0.86 of the symbol height / X. Never respace.
- Placement: lockup top left on the layout margin; 28 px high in product headers.
  Symbol alone only where the name is established (app icon, favicon, avatar, compact chrome).

## Colour

| Name | HEX | Token | Use |
| --- | --- | --- | --- |
| Remi Violet | `#5200EB` | `--brand-violet` | Main action, links, focus, current place |
| Midnight | `#110C26` | `--brand-midnight` | Text, depth, dark surfaces |
| Soft Lilac | `#F3EFFF` | `--brand-soft-lilac` | Light space, soft emphasis |
| Signal Lime | `#D9FF68` | `--brand-lime` | A signal on Midnight only |
| Lilac | `#BDA4FF` | `--brand-lilac` | Symbol and accents on Midnight |
| Violet strong / deep | `#4400C4` / `#3A00A8` | `--brand-violet-strong` / `-deep` | Hover / pressed |

- Components use semantic tokens (`--color-*`), never brand tokens or HEX values directly.
- Proportion guide: about 60 % white, 18 % Soft Lilac, 14 % Midnight, 6 % Violet, 2 % Lime.
- Contrast (computed on `/brand`): Violet on white 8.2:1, muted text 6.3:1, tertiary 5.1:1,
  input border (`--color-border-strong`) 3.4:1 (meets 3:1), divider 1.3:1 (decorative only).
- Signal Lime on Midnight only (16.7:1). It also passes on Violet (7.2:1) but is excluded by rule.
- Status colour always comes with a label and its own icon shape (circle tick, triangle, octagon cross, circle dash).

## Type

Lato 400 / 700 / 900 only (`--font-weight-medium` maps to 700).

| Style | Size / line | Weight | Token |
| --- | --- | --- | --- |
| Display | 48 / 56 | 900 | `--type-display` |
| Heading 1 | 32 / 40 | 700 | `--type-h1` |
| Heading 2 | 24 / 32 | 700 | `--type-h2` |
| Heading 3 | 20 / 28 | 700 | `--type-h3` |
| Body | 16 / 24 | 400 | `--type-body` |
| Caption | 14 / 20 | 400 | `--type-caption` |
| Label | 12 / 16 | 700 | `--type-label` |

- Money: `formatMoney` only (amount then code: `100.00 GBP`), two decimals, `.num` (tabular
  figures), right-aligned in lists. Never animate a figure.
- 45 to 75 characters a line. Sentence case everywhere; no text in capitals except codes and acronyms. Remi, never REMI.

## Layout

- Space: `--space-4` … `--space-128`, multiples of 8 (4 and 12 inside components).
- Radius: 8 small, 12 inputs and buttons, **16 cards**, 24 dialogs, full for badges and avatars.
- Touch targets at least 44 px (`--touch-target-min`); controls 44 / 48 / 56 px.
- Shadows: `--shadow-raised`, `--shadow-floating`. Prefer a border or surface colour first.

## Motion

| Token | Value | Use |
| --- | --- | --- |
| `--duration-instant` | 100 ms | Colour and opacity on press |
| `--duration-fast` | 160 ms | Hover, focus, small cross-fades (a changed figure) |
| `--duration-base` | 240 ms | Open, expand, enter, confirmation tick |
| `--duration-slow` | 480 ms | Step and screen changes |
| `--duration-scene` | 900 ms | Brand films only, never in a money-moving flow |

- Easing: `--ease-out` by default, `--ease-in-out` between two places, `--ease-spring` for brand
  communications only (it overshoots: never on money or status).
- Forward movement travels up and to the right at 50°; back reverses it.
- Amounts never count, spin or bounce; a changed quote cross-fades in place and is announced.
- Confirmations draw one tick once. No confetti.
- `prefers-reduced-motion: reduce`: no movement; fades of 100 ms or less may stay; loaders still.
- Anything that moves for more than 5 seconds needs a pause control (WCAG 2.2.2).

## Graphic language, icons, imagery

- Oversized symbol crops run off an edge, keep half the R and its counter, never rotate or mirror.
- Directional rhythm: 3 to 6 equal bars at 50°, leaning up and to the right; never behind body text.
- Icons: 24 px grid, 2 px margin, 1.75 px stroke, round caps and joins, outlines, `currentColor`,
  `aria-hidden` beside a label; icon-only buttons need a name and a 44 px target.
- No photographs of real people on this page. Commissioned photography needs releases; no stock
  smiles, luxury clichés, synthetic people shown as customers, cash rain or affiliation imagery.

## Voice: do and don't

| Don't | Do |
| --- | --- |
| Initiate transaction | Send money |
| Free transfers / no fees | See the fee before you pay. |
| Arrives instantly | Estimated arrival: today by 18:00. This is an estimate, not a guarantee. |
| Best rate, real rate, mid-market | Exchange rate for this transfer: 1 GBP = 2,000.00 NGN. |
| Your Remi bank account | Your GBP balance |
| Oops! Something went wrong. | Your transfer could not be completed. Check the recipient's details and try again. |
| No data | No transactions yet. When you send or receive money, it will show here. |
| Success! Your money is on its way! | Transfer submitted. We will update you when your transfer is complete. |

Rules from `docs/COMPLIANCE-UX.md`: every fee, the rate and what the recipient gets before
confirmation; no fee added later; no FSCS logo or implied cover; Cancel only while possible, with
the cut-off; no regulatory or protection claim without the client's sign-off.
`src/messages/brand.en.test.ts` checks every recommended string for banned claims.

## Components

States: default, hover, focus, pressed, disabled, loading, error, success, using the classes in
`base.css` (`.btn--*` with `:active` on the pressed tokens and `.btn__spinner` for loading,
`.input`, `.money`, `.currency-pill`, `.field__error`, `.notice--*`, `.skeleton`). Hover applies
only where the device can hover. Menus, selects, dialogs, sheets, tooltips, toasts and the
segmented control are Radix primitives styled in `primitives.css` (ARCHITECTURE.md, decision 16).
Buttons are fully round (`--radius-button`). The directional rhythm in the product is the
`Rhythm` SVG: four bars at exactly 50 degrees.

## Open items

Master vector artwork; confirm leg and inner-edge angles; trademark clearance (UK, Nigeria);
compliance review of the brand line and microcopy; PNG exports and a full-bleed app-store icon;
assistive technology testing; photography; a full icon set; decisions on button shape, pressed and
loading states, `LogoSymbol` minimum (it sizes the artboard, so the R can render at 17 px), the
Lime-on-Violet rule, the brand line, and whether `/brand` goes in the sitemap (the helper is a
marketing file, so it was not edited).

## Approvals

| Date | Version | Approved by | Notes |
| --- | --- | --- | --- |
| | 03 (draft) | | |
