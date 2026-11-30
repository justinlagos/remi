# Marketing site: motion system

How the public site (`src/app/(marketing)`) moves, why, and what happens when it should not.
The brand rule is "Movement, not noise": every animation here either answers something the
person did, or tells one part of the story once. Nothing loops for attention except the two
silent background videos, and both have a pause control.

## Principles

- **Content first.** Every page reads and works with JavaScript off and with
  `prefers-reduced-motion: reduce`. Motion is layered on top.
- **One idea per scene.** One orchestrated moment per section at most: the intro, the quote card,
  the product story, the photo reveals, the bands. No fade-up on every block.
- **The 50 degree diagonal.** The R is drawn on a 50 degree diagonal (`--brand-angle`). Things
  that enter travel up and to the right along it, and every wipe is a 50 degree edge.
  `--mkt-slant` is `1 / tan(50deg)`, the horizontal run of that edge per unit of height.
- **Cheap to render.** Animations use `transform`, `translate`, `scale` and `opacity`. The
  only other animated property is `clip-path`, for the diagonal wipes. No layout properties
  are animated, nothing reads layout in a scroll handler, and the only scroll listener (the
  header) is passive and throttled to one animation frame.
- **Never left part way.** Nothing is revealed by scroll position. The story's progress bar is
  the one scroll-linked element (CSS view timeline); without support it fills a quarter per step.

## Timings and easing

All values come from the brand motion tokens in `src/styles/tokens.css`.

| Token | Value | Used for |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances: the quote card, story screens and caption, the lockup settling |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Wipes: the plate change, the intro exit, the IO reveal fallback |
| `--duration-fast` | 160 ms | Hover colour changes, skipping the intro |
| `--duration-base` | 240 ms | Header glass appearing, step links, FAQ chevron |
| `--duration-slow` | 480 ms | Chip entrance, screen cross-fade, video fade-in, plate fade-in |
| `--duration-scene` | 900 ms | The violet to midnight plate wipe |
| `--mkt-intro-duration` | 1200 ms | The whole intro, start to finish |
| `--mkt-travel` | 28 px | How far a chip travels along the diagonal |

## The animations

Motion is purposeful and rare: the quote card's entrance, the story's screens and caption, the
story's progress, the plate wipe, the menus, the header stepping aside while you read, and small
hover responses where hover exists. Nothing on the
page reveals itself on scroll any more: an animation tied to scroll position can rest half drawn,
and a full-page capture shows it unfinished. Every element is drawn in its finished state, so the
page is complete without JavaScript, with reduced motion and in print.

| Where | What moves | What it says | Trigger | Reduced motion |
| --- | --- | --- | --- | --- |
| Landing, first visit | **Intro curtain** (`intro.tsx`, `intro-script.ts`): the R wipes in along the diagonal, travels onto the lockup's R, then a 50 degree edge sweeps the curtain off (1.2 s) | This is Remi | Inline script before first paint, once per session | Never runs |
| Landing hero | **Quote card entrance**: the card rises 28 px up and to the right along the diagonal while it fades in (480 ms, 160 ms delay). CSS, so it needs no JavaScript; paused while the intro curtain is up | The answer arrives in the brand's direction | First paint | None: the card is there |
| Landing hero | **Video** in the framed panel: a 7 second seamless loop over its still (the still is the first paint) | Morning, a person, a phone | Autoplay, muted, inline, when on screen and the tab is visible | Does not autoplay; poster with a play control |
| Landing tiles | **Fragment rise**: the piece of the app rises 12 px off the tile's foot with a deeper shadow (480 ms); its rows slide 4 px in turn (60 ms apart), the selected recipient tints, the transfer's status dot breathes | This is a target, and it is the real app | Pointer hover only, `(hover: hover)` | None |
| Every page | **Arrow nudge**: the arrow after a link or a button's label moves 3 px forward (160 ms). **Pressed**: a pill scales to 97% while held | This goes somewhere; it took the press | Hover, `(hover: hover)`; press | Neither |
| Every page, 960px and wider | **Navigation panels** (`navigation-menu.tsx`, Radix NavigationMenu): one shared white surface under the bar fades in with an 8 px drop (240 ms) and out (160 ms); between the two panels it changes height to fit (240 ms) and the content cross-fades; the trigger's chevron turns | The panel belongs to the bar | Hover after 80 ms, click, Enter, Space or ArrowDown; closes about 200 ms after the pointer leaves, at once on Escape, a click or a key | Appears and leaves at once, no height change |
| Every page | **Header steps aside**: after 80 px of your own downward scrolling (wheel, touch or keys) the bar slides up out of view (240 ms); any scroll up brings it back. A jump to a link never hides it | More room to read | Scroll direction | Never hides |
| Every page, below 960px | **Send money button**: slides up from the foot of the screen once the first scene has gone, and back down over the footer (240 ms) | The main action is a thumb away | Scroll position (IntersectionObserver) | Appears and leaves at once |
| Phone menu | **Accordion groups** (Radix Accordion): a group opens to its height (240 ms) and closes (160 ms) | The rows belong to the group | The group's button | Opens and closes at once |
| Quote card | **Swap**: the round button turns half a turn while pressed; **time left**: a small dot breathes beside the countdown (2 s) | The two currencies trade places; the quote is live | Press; while a quote is held | No turn; the dot is still |
| Landing tiles and safety tiles, below 900px | **Carousel** (`carousel.tsx`): previous and next step one card at a time with a smooth scroll; the side with more to show fades out | There is more to the side | The buttons, a swipe or the arrow keys; never on its own | Steps jump straight to the card |
| Landing story | **Screens and caption** (Motion, `product-story.tsx`): going forward, the old screen and caption leave up and to the right and the new ones arrive from down and to the left along the 50 degree diagonal (480 ms in, 320 ms out, 14 px drift); going back, the reverse. The caption is shown in the rail; the scrolling list keeps the headings for assistive technology | One step at a time, in the direction of travel | The step whose part of the page crosses the middle of the window (IntersectionObserver), or the step links | Not pinned: a stacked list (a swipeable row below 900px), nothing moves |
| Landing story | **Progress bar**: fills with the scroll through the four steps (CSS view timeline over the pinned phase; without it, a quarter per step) | Where you are in the story | Scroll | Not shown (stacked list) |
| Landing tiles, story and safety, below 900px | **Swipeable rows**: the tiles, the story's steps and the safety tiles are scroll-snap rows, the next card peeking in; the row scrolls inside itself, never the page | There is more to the side | The person's swipe or scroll | The same: it is layout, not motion |
| Landing story | **Plate wipe**: the Midnight plate wipes over the violet one on a 50 degree edge (900 ms) at step 3. The page's one 50 degree wipe between scenes | The second act | The active step | Not pinned |
| Every page, below 960px | **Menu sheet** (the product's `Sheet` primitive): the whole screen slides in from the right; out the same way | The menu is a layer over the page | The Menu button | Appears and leaves at once |
| Inner pages | **Header photo drift**: the photo moves down 12% and scales to 104% as the page scrolls away (1024px and wider) | Depth, quietly | `scroll(root)` | Static |
| Every page | **Header glass**: on the page's white at the top, glass once scrolled, solid white while a panel is open; its tone follows the section under its bottom edge | Where you are | Scroll position | No fade |

Skeletons (the quote figures, the currency pills) breathe slowly (1.4 s); they stop with reduced
motion. Hover styles everywhere are gated behind `@media (hover: hover)`, so a tap never leaves a
hover state stuck on a touch screen.

## Images

Every photograph sits in a box with its aspect ratio reserved and a coloured surface behind it
(`--mkt-media-placeholder`, or the scene's own colour), so a photo that has not loaded yet is a
coloured box, never a blank one, including in a full-page capture. The hero's still is eager and
preloaded where it is beside the headline; everything below the fold is `loading="lazy"`. The
story's Midnight plate sits behind a clip-path until the wipe, where the browser's lazy loader
never fetches it, so `phone-plate.tsx` switches it to eager once the stage comes within a quarter
of a screen.

## Video rules (WCAG 2.2.2)

`ambient-video.tsx` implements them; the decision is a pure function, `shouldPlay` in
`motion.ts`, with unit tests.

- Both videos run longer than five seconds, so each has a visible pause and play button with
  an accessible name that says which video it controls.
- Muted, `playsInline`, `loop`, `preload="metadata"`, a poster, and the still rendered
  underneath (so the still is what paints first and what shows without JavaScript).
- Pauses when off screen (IntersectionObserver) and when the tab is hidden.
- With reduced motion or Save-Data it does not autoplay; a play from the person is honoured.
  A pause from the person holds until they press play again.
- Sources: WebM (VP9) first, then MP4 (H.264), at 1080p and 720p; the player picks the size
  from the screen width and pixel density. The hero video is not loaded below 700px, where the
  portrait still is shown instead.

## Phone screens

The phones are photographs with a transparent screen. The live screen (`phone-screens/`) is
drawn at 360 by 780 CSS px and fitted to the four corners of the glass with a `matrix3d`
homography (`homography.ts`, unit tested), recomputed by a ResizeObserver. Before that runs,
or without JavaScript, a quad-shaped backdrop with the R fills the glass. The plate is held
back (opacity 0) until its photograph has loaded, so a screen never floats without its phone.

## Performance

- The hero's panel still is preloaded with `fetchpriority="high"` from 900px, where it sits
  beside the headline. On a phone the portrait still comes after the quote card. Every lower
  image is `loading="lazy"`.
- The LCP is the hero's own content: the panel still on large screens, the headline or the
  quote card on a phone. The e2e test checks that the LCP element is inside the hero and that it
  paints within 2.5 s.
- The intro is a fixed layer with `pointer-events: none`: it never shifts layout or captures
  input. The quote card's figures reserve their space while the quote loads. Lato is loaded with `next/font/local` from
  the same @fontsource files, which preloads it and adds a metric-matched fallback, so the large
  display type does not re-wrap when the font arrives. Measured CLS on the landing page is 0 at
  1440 and 390.

## Contrast over moving pictures

Hero text was measured against every half second of the video at 1920, 1440, 1280, 1024 and
768px wide, and on the portrait still at 390 and 360px: text hidden, scrims and glass kept,
95th percentile brightness behind each line. Worst cases with the shipped scrims: headline
3.87:1 on the portrait still at 360px and 4.25:1 over the video at 1920px (large text, 3:1
needed), lead 7.46:1, chip text 7.48:1, header links 6.17:1.
Re-run the check whenever the hero footage or the scrims change.

## Reduced motion, in short

With `prefers-reduced-motion: reduce`: no intro, no autoplay (posters with play controls), no
pinned story (a stacked list), no reveals, parallax, drifts or band movement, no smooth scroll,
no transitions on buttons and the header, no panel drop or height change, a header that never
hides, carousels that jump rather than glide. Everything is still there and usable.

## Dependencies

Motion (`motion`) through the root layout's `MotionProvider` (LazyMotion, features loaded after
first paint; decision 16), used with the small `m` components from `motion/react-m`. Everything
else is CSS, IntersectionObserver, ResizeObserver and small hooks (`use-motion.ts`).
