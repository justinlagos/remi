"use client";

import type { Variants } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { apiMode, type Quote } from "@/lib/api";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import { useExampleQuote } from "./example-quote";
import { PLATES } from "./media";
import { alongDiagonal, EASE_OUT, pickActiveStep, plateForStep, type Plate } from "./motion";
import { PhonePlate } from "./phone-plate";
import { ChatScreen, PinScreen, ReviewScreen, TransferScreen } from "./phone-screens/screens";
import { useMediaQuery } from "./use-motion";

type Step = { title: MarketingKey; body: MarketingKey; screen: MarketingKey; render: (quote: Quote | null) => ReactNode };

const STEPS: Step[] = [
  { title: "home.steps.1.title", body: "home.steps.1.body", screen: "home.steps.1.screen", render: (quote) => <ChatScreen quote={quote} /> },
  { title: "home.steps.2.title", body: "home.steps.2.body", screen: "home.steps.2.screen", render: (quote) => <ReviewScreen quote={quote} /> },
  { title: "home.steps.3.title", body: "home.steps.3.body", screen: "home.steps.3.screen", render: (quote) => <PinScreen quote={quote} /> },
  { title: "home.steps.4.title", body: "home.steps.4.body", screen: "home.steps.4.screen", render: (quote) => <TransferScreen quote={quote} /> },
];

const COUNT = STEPS.length;
const noop = () => () => {};
const stepsOn = (plate: Plate) => STEPS.map((_, index) => index).filter((index) => plateForStep(index, COUNT) === plate);
const stepId = (index: number) => `story-step-${index + 1}`;

/** Must match the pinned layout's media query in marketing.css. */
const PINNED = "(min-width: 900px) and (prefers-reduced-motion: no-preference)";
/** Below this width the steps are a swipeable row (marketing.css, "small screens"). */
const SWIPE = "(max-width: 899.98px)";

/**
 * The phone's screen follows the step, in the direction of travel: going forward, the old screen
 * leaves up and to the right and the new one arrives from down and to the left, along the 50
 * degree diagonal; going back, the reverse. A cross-fade of 480 ms with a 14 px drift.
 */
const screenVariants: Variants = {
  current: { opacity: 1, x: 0, y: 0, transition: { duration: 0.48, ease: EASE_OUT } },
  past: { opacity: 0, ...alongDiagonal(-14), transition: { duration: 0.32, ease: EASE_OUT } },
  next: { opacity: 0, ...alongDiagonal(14), transition: { duration: 0.32, ease: EASE_OUT } },
};

/**
 * "How sending works" as a pinned scene: a phone plate on a colour field while the captions
 * scroll past; the screen inside the phone follows the step whose caption crosses the middle of
 * the viewport, and the plate changes from violet to midnight with a 50 degree diagonal wipe.
 *
 * Small screens and reduced motion get a stacked layout instead (CSS): each step is its own
 * block with its own phone. The step links let keyboard users jump straight to any step.
 */
export function ProductStory() {
  const { quote } = useExampleQuote();
  // True once hydrated: the captions only fade when JavaScript is there to bring them back.
  const live = useSyncExternalStore(noop, () => true, () => false);
  const swipeable = useMediaQuery(SWIPE, false);
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const overlaps = new Map<number, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          overlaps.set(Number((entry.target as HTMLElement).dataset.index), entry.isIntersecting ? entry.intersectionRect.height : 0);
        }
        setActive((current) => pickActiveStep(current, overlaps));
      },
      // A band across the middle 30% of the viewport; thresholds give updates as a step moves through it.
      { rootMargin: "-35% 0px -35% 0px", threshold: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4] },
    );
    for (const item of items.current) if (item) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  // Pinned, the step links stay on screen, so focus stays on the link and Tab reaches the next
  // step. Stacked (or without JavaScript) they are plain in-page links that move to the step.
  const goTo = (event: MouseEvent<HTMLAnchorElement>, index: number) => {
    if (!window.matchMedia(PINNED).matches) return;
    event.preventDefault();
    items.current[index]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const plate = plateForStep(active, COUNT);
  const note = mt(apiMode === "mock" ? "home.steps.note.mock" : "home.steps.note.live");

  const stagePlate = (which: Plate) => {
    const indexes = stepsOn(which);
    const shown = Math.min(Math.max(active, indexes[0]!), indexes[indexes.length - 1]!);
    return (
      <div className="mkt-story__act" data-act={which}>
        <PhonePlate plate={PLATES[which]} label={mt(STEPS[shown]!.screen)} className="mkt-story__plate">
          {indexes.map((index) => (
            <m.div key={index} className="mkt-story__screen" data-active={index === shown} initial={false}
              animate={index === shown ? "current" : index < shown ? "past" : "next"} variants={screenVariants}>
              {STEPS[index]!.render(quote)}
            </m.div>
          ))}
        </PhonePlate>
      </div>
    );
  };

  return (
    <section id="how-sending" className="mkt-story" data-live={live || undefined} aria-labelledby="story-title" data-tone={plate === "violet" ? "violet" : "dark"} data-plate={plate} data-active-step={active + 1}>
      <div className="mkt-story__track">
        <div className="mkt-story__stage">
          {stagePlate("violet")}
          {stagePlate("midnight")}
          <div className="mkt-story__rail">
            <h2 id="story-title" className="mkt-story__title">{mt("home.steps.title")}</h2>
            <nav aria-label={mt("home.steps.nav")} className="mkt-story__nav">
              <ol>
                {STEPS.map((step, index) => (
                  <li key={step.title}>
                    <a href={`#${stepId(index)}`} className="mkt-story__link" aria-current={index === active ? "step" : undefined}
                      onClick={(event) => goTo(event, index)}>
                      <span className="mkt-story__link-num">{index + 1}</span>{" "}
                      <span className="mkt-story__link-text">{mt(step.title)}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <p className="mkt-story__note">{note}</p>
            {/* Scroll-linked progress through the four steps (CSS view timeline; the step links say where you are). */}
            <span className="mkt-story__progress" aria-hidden="true"><span className="mkt-story__progress-bar" /></span>
            {/* Pinned, the caption is shown here and follows the step in the direction of travel. The
                list below keeps the real headings for assistive technology and the step anchors. */}
            <div className="mkt-story__live" aria-hidden="true">
              {STEPS.map((step, index) => (
                <m.div key={step.title} className="mkt-story__live-step" initial={false}
                  animate={index === active ? "current" : index < active ? "past" : "next"} variants={screenVariants}>
                  <p className="mkt-story__num">{index + 1}</p>
                  <p className="mkt-story__heading">{mt(step.title)}</p>
                  <p className="mkt-story__body">{mt(step.body)}</p>
                </m.div>
              ))}
            </div>
          </div>
        </div>
        {/* On a phone this list is a swipeable row; focusable there so it can be scrolled from the keyboard. */}
        <ol className="mkt-story__steps" aria-label={mt("home.steps.nav")} tabIndex={swipeable ? 0 : undefined}>
          {STEPS.map((step, index) => (
            <li key={step.title} id={stepId(index)} tabIndex={-1} data-index={index} data-plate={plateForStep(index, COUNT)}
              data-tone={plateForStep(index, COUNT) === "midnight" ? "dark" : undefined}
              data-active={index === active} className="mkt-story__step" ref={(node) => { items.current[index] = node; }}>
              <div className="mkt-story__caption">
                <p className="mkt-story__num" aria-hidden="true">{index + 1}</p>
                <h3 className="mkt-story__heading"><span className="sr-only">{mt("home.steps.number", { number: index + 1 })}: </span>{mt(step.title)}</h3>
                <p className="mkt-story__body">{mt(step.body)}</p>
              </div>
              <div className="mkt-story__figure">
                <PhonePlate plate={PLATES[plateForStep(index, COUNT)]} label={mt(step.screen)} className="mkt-story__plate">
                  <div className="mkt-story__screen" data-active="true">{step.render(quote)}</div>
                </PhonePlate>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
