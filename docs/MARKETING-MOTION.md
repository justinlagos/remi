# Marketing site: motion system

How the public site (`src/app/(marketing)`) moves, why, and what happens when it should not.
The brand rule is "Movement, not noise": every animation here either answers something the
person did, or tells one part of the story once. Nothing loops for attention except the two
silent background videos, and both have a pause control.

## Principles

- **Content first.** Every page reads and works with JavaScript off and with
  `prefers-reduced-motion: reduce`. Motion is layered on top.
- **One idea per scene.** One orchestrated moment per section at most: the intro, the chips,
  the product story, the photo reveals, the bands. No fade-up on every block.
- **The 50 degree diagonal.** The R is drawn on a 50 degree diagonal (`--brand-angle`). Things
  that enter travel up and to the right along it, and every wipe is a 50 degree edge.
  `--mkt-slant` is `1 / tan(50deg)`, the horizontal run of that edge per unit of height.
- **Cheap to render.** Animations use `transform`, `translate`, `scale` and `opacity`. The
  only other animated property is `clip-path`, for the diagonal wipes. No layout properties
  are animated, nothing reads layout in a scroll handler, and the only scroll listener (the
  header) is passive and throttled to one animation frame.
- **Scroll-driven where the browser supports it.** Photo reveals, parallax, the symbol drift
  and the bands use CSS scroll-driven animations (`animation-timeline: view()` and
  `scroll()`). Where they are not supported, the photo reveal falls back to an
  IntersectionObserver (`reveal.tsx`); the decorative drifts are simply static.

## Timings and easing

All values come from the brand motion tokens in `src/styles/tokens.css`.

| Token | Value | Used for |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances: chips, screens, the lockup settling |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Wipes: the plate change, the intro exit, the IO reveal fallback |
| `--duration-fast` | 160 ms | Hover colour changes, skipping the intro |
| `--duration-base` | 240 ms | Header glass appearing, step links, FAQ chevron |
| `--duration-slow` | 480 ms | Chip entrance, screen cross-fade, video fade-in, plate fade-in |
| `--duration-scene` | 900 ms | The violet to midnight plate wipe |
| `--mkt-intro-duration` | 1200 ms | The whole intro, start to finish |
| `--mkt-stagger` | 90 ms | Delay between chips |
| `--mkt-travel` | 28 px | How far a chip travels along the diagonal |

## The animations

| Where | What moves | What it says | Trigger | Reduced motion |
| --- | --- | --- | --- | --- |
| Landing, first visit | **Intro curtain** (`intro.tsx`, `intro-script.ts`). Midnight field; the R wipes in along the diagonal (0 to 330 ms), travels and scales onto the R of the lockup while the wordmark arrives beside it (330 to 820 ms), then the curtain's 50 degree edge sweeps off to the right and reveals the page (800 to 1200 ms) | This is Remi; the page arrives in the brand's direction | An inline script before first paint, once per browser session (sessionStorage in try/catch; if storage is blocked it does not run) | Never runs |
| Landing hero | **Video** behind the headline: a 7 second seamless loop with a slow push-in; fades in over its still once it is actually playing | Morning, a person, a phone: observed, not staged | Autoplay, muted, inline, looping, when on screen and the tab is visible | Does not autoplay. The still shows with a play control |
| Landing hero | **Quote chips**: four glass chips rise along the diagonal one after another, from "You send" up to "Recipient gets" | The money moves from you to them, and you see each number on the way | When the example quote arrives. Held at their start while the intro plays | Appear without moving |
| Landing | **Product story** (`product-story.tsx`): the phone stays pinned; its live screen cross-fades (480 ms, a 14 px drift along the diagonal) to the step whose caption crosses the middle of the viewport; for steps 3 and 4 the midnight plate wipes over the violet one on a 50 degree edge (900 ms) | How sending works, one step at a time, on the real screens | Scroll (IntersectionObserver on the captions), or the step links | Not pinned: each step is its own block with its own phone, nothing moves |
| Landing calculator | **Oversized R** drifts in along the diagonal | The symbol as a graphic device (brand standards page 12) | Scroll-driven, as it enters | Static |
| Landing people, products | **Photo reveal**: each photo opens along a 50 degree edge as it enters; on screens 1024px and wider the photo drifts 5% inside its frame (parallax) | The people, revealed in the direction money moves | Scroll-driven (`view()`); IntersectionObserver fallback for the reveal | Shown at once, no parallax |
| Landing people | **Veranda video**: 8 second loop, same rules as the hero video, with its own pause control | The recipient's side of the story | As the hero video | As the hero video |
| Landing close | **Directional bands**: four bars on the diagonal, light to deep, slide in along it, each a little further than the last | Movement, the brand's rhythm, at the end of the page | Scroll-driven | Static |
| Inner pages | **Header photo drift**: the photo moves down 12% and scales to 104% as the page scrolls away (1024px and wider) | Depth, quietly | Scroll-driven (`scroll(root)`) | Static |
| Every page | **Header glass**: transparent over the opening scene; blurred glass with a hairline once scrolled; the lockup and text switch to suit the section underneath (reversed on Midnight, white on violet, primary on light) | Where you are on the page | Scroll position and the tone of the section under the bar | The glass appears without a fade |

Skeletons while the example quote loads breathe slowly (1.4 s); they stop with reduced motion.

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

- The hero still is preloaded with `fetchpriority="high"` for each crop (landscape from 700px,
  portrait below), and nothing else on the page is eager. Every lower image is `loading="lazy"`.
- Chrome leaves an image that fills the whole viewport out of LCP (it treats it as a
  background), so on the landing page the LCP entry is the headline painted over the still at
  the same moment (about 0.4 s on the mock build). Shrinking the image to make it count would
  not change what people see, so the e2e test accepts either and checks the time instead.
- The intro is a fixed layer with `pointer-events: none`: it never shifts layout or captures
  input. The chips have skeletons of the same size. Lato is loaded with `next/font/local` from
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
no transitions on buttons and the header. Everything is still there and usable.

## Dependencies

None added. Everything is CSS, IntersectionObserver, ResizeObserver and small hooks
(`use-motion.ts`).
