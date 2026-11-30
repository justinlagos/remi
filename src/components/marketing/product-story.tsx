"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { apiMode, type Quote } from "@/lib/api";
import { mt, type MarketingKey } from "@/messages/marketing.en";
import { useExampleQuote } from "./example-quote";
import { PLATES } from "./media";
import { pickActiveStep, plateForStep, type Plate } from "./motion";
import { PhonePlate } from "./phone-plate";
import { AmountScreen, RecipientScreen, ReviewScreen, TransferScreen } from "./phone-screens/screens";

type Step = { title: MarketingKey; body: MarketingKey; screen: MarketingKey; render: (quote: Quote | null) => ReactNode };

const STEPS: Step[] = [
  { title: "home.steps.1.title", body: "home.steps.1.body", screen: "home.steps.1.screen", render: () => <RecipientScreen /> },
  { title: "home.steps.2.title", body: "home.steps.2.body", screen: "home.steps.2.screen", render: (quote) => <AmountScreen quote={quote} /> },
  { title: "home.steps.3.title", body: "home.steps.3.body", screen: "home.steps.3.screen", render: (quote) => <ReviewScreen quote={quote} /> },
  { title: "home.steps.4.title", body: "home.steps.4.body", screen: "home.steps.4.screen", render: (quote) => <TransferScreen quote={quote} /> },
];

const COUNT = STEPS.length;
const stepsOn = (plate: Plate) => STEPS.map((_, index) => index).filter((index) => plateForStep(index, COUNT) === plate);
const stepId = (index: number) => `story-step-${index + 1}`;

/** Must match the pinned layout's media query in marketing.css. */
const PINNED = "(min-width: 900px) and (prefers-reduced-motion: no-preference)";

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
            <div key={index} className="mkt-story__screen" data-active={index === shown}>{STEPS[index]!.render(quote)}</div>
          ))}
        </PhonePlate>
      </div>
    );
  };

  return (
    <section className="mkt-story" aria-labelledby="story-title" data-tone={plate === "violet" ? "violet" : "dark"} data-plate={plate} data-active-step={active + 1}>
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
          </div>
        </div>
        <ol className="mkt-story__steps">
          {STEPS.map((step, index) => (
            <li key={step.title} id={stepId(index)} tabIndex={-1} data-index={index} data-plate={plateForStep(index, COUNT)}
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
