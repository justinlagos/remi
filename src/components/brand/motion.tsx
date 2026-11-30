import type { CSSProperties } from "react";
import { brandEn } from "@/messages/brand.en";
import { DURATIONS, EASINGS, bezierPoints } from "./data";
import { PauseDemos } from "./motion-controls";
import { ItemTitle, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.motion;
/** Length of the travel path in the demo, in SVG units. */
const TRAVEL = 120;

export function MotionPrinciples({ as }: { as?: ItemTag }) {
  return (
    <ul className="bs-grid bs-grid--3 bs-principles">
      {copy.principles.map((principle) => (
        <li key={principle.title} className="bs-item">
          <ItemTitle as={as}>{principle.title}</ItemTitle>
          <p className="bs-item__body">{principle.body}</p>
        </li>
      ))}
    </ul>
  );
}

function EasingCurve({ value }: { value: string }) {
  const [x1, y1, x2, y2] = bezierPoints(value);
  const p = (x: number, y: number) => `${x * 100} ${100 - y * 100}`;
  return (
    <svg className="bs-curve" viewBox="-8 -24 116 140" aria-hidden="true" focusable="false">
      <rect className="bs-curve__box" x="0" y="0" width="100" height="100" />
      <path className="bs-curve__handle" d={`M${p(0, 0)} L${p(x1, y1)} M${p(1, 1)} L${p(x2, y2)}`} />
      <path className="bs-curve__line" d={`M${p(0, 0)} C${p(x1, y1)} ${p(x2, y2)} ${p(1, 1)}`} />
    </svg>
  );
}

export function MotionTokens() {
  const head = copy.durationHead;
  return (
    <div className="bs-grid bs-grid--2">
      <TableWrap label={copy.tokensTitle}>
        <table className="bs-table">
          <thead><tr><th scope="col">{head.token}</th><th scope="col">{head.value}</th><th scope="col">{head.use}</th></tr></thead>
          <tbody>
            {copy.durations.map((row) => (
              <tr key={row.token}>
                <th scope="row"><code className="bs-code">{row.token}</code></th>
                <td className="num">{DURATIONS[row.token]}</td>
                <td>{row.use}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <ul className="bs-easings">
        {copy.easings.map((row) => (
          <li key={row.token}>
            <EasingCurve value={EASINGS[row.token]!} />
            <span>
              <code className="bs-code">{row.token}</code>
              <span className="bs-caption num">{EASINGS[row.token]}</span>
              <span className="bs-item__body">{row.use}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The 50 degree path the travel demo and storyboards use, from bottom left. */
function TravelStage({ t, animated }: { t?: number; animated?: boolean }) {
  const style = t === undefined ? undefined : ({ "--bs-t": t } as CSSProperties);
  return (
    <svg className="bs-travel" viewBox="0 0 200 150" aria-hidden="true" focusable="false">
      <g className="bs-travel__rhythm">
        <path d="M18 150 L44 150 L170 0 L144 0 Z" />
      </g>
      <line className="bs-travel__path" x1="48" y1="124" x2={48 + TRAVEL * Math.cos((50 * Math.PI) / 180)} y2={124 - TRAVEL * Math.sin((50 * Math.PI) / 180)} />
      <circle className="bs-travel__start" cx="48" cy="124" r="4" />
      <g className={animated ? "bs-travel__token bs-travel__token--animated" : "bs-travel__token"} style={style}>
        <rect x="36" y="112" width="24" height="24" rx="6" />
      </g>
    </svg>
  );
}

function QuoteStage({ frame }: { frame?: "from" | "to" }) {
  return (
    <div className={`bs-quote${frame ? ` bs-quote--${frame}` : ""}`} aria-hidden="true">
      <span className="bs-quote__label">{copy.quoteLabel}</span>
      <span className="bs-quote__value num">
        <span className="bs-quote__from">{copy.quoteFrom}</span>
        <span className="bs-quote__to">{copy.quoteTo}</span>
      </span>
    </div>
  );
}

function ConfirmStage({ drawn }: { drawn?: number }) {
  const style = drawn === undefined ? undefined : ({ "--bs-drawn": drawn } as CSSProperties);
  return (
    <div className="bs-confirm" aria-hidden="true" style={style}>
      <svg viewBox="0 0 48 48" focusable="false">
        <circle className="bs-confirm__disc" cx="24" cy="24" r="22" />
        <path className="bs-confirm__tick" pathLength={1} d="M14 25l7 7 13-15" />
      </svg>
      <span className="bs-confirm__label">{copy.confirmLabel}</span>
    </div>
  );
}

/** Live demos: CSS animations from the motion tokens, stopped by reduced motion or the pause button. */
export function MotionDemos({ as }: { as?: ItemTag }) {
  const demos = copy.demos;
  return (
    <div className="bs-motion" data-motion-root data-paused="false">
      <div className="bs-motion__bar">
        <PauseDemos />
        <p className="bs-motion__reduced">{copy.reducedNote}</p>
      </div>
      <ul className="bs-grid bs-grid--3 bs-demos">
        <li className="bs-demo">
          <div className="bs-demo__stage bs-demo__stage--dark" data-motion-demo="travel"><TravelStage animated /></div>
          <ItemTitle as={as}>{demos.travel.title}</ItemTitle>
          <p className="bs-item__body">{demos.travel.body}</p>
        </li>
        <li className="bs-demo">
          <div className="bs-demo__stage" data-motion-demo="quote"><QuoteStage /></div>
          <ItemTitle as={as}>{demos.quote.title}</ItemTitle>
          <p className="bs-item__body">{demos.quote.body}</p>
        </li>
        <li className="bs-demo">
          <div className="bs-demo__stage" data-motion-demo="confirm"><ConfirmStage /></div>
          <ItemTitle as={as}>{demos.confirm.title}</ItemTitle>
          <p className="bs-item__body">{demos.confirm.body}</p>
        </li>
        <li className="bs-demo">
          <div className="bs-demo__stage" data-motion-demo="easing">
            <ul className="bs-ease-tracks" aria-hidden="true">
              {Object.keys(EASINGS).map((token) => (
                <li key={token} className="bs-ease-track">
                  <code className="bs-code">{token}</code>
                  <span className="bs-ease-track__rail"><span className="bs-ease-track__dot" style={{ "--bs-ease": `var(${token})` } as CSSProperties} /></span>
                </li>
              ))}
            </ul>
          </div>
          <ItemTitle as={as}>{demos.easing.title}</ItemTitle>
          <p className="bs-item__body">{demos.easing.body}</p>
        </li>
        <li className="bs-demo">
          <div className="bs-demo__stage" data-motion-demo="loading">
            <div className="bs-loading" role="status" aria-label={brandEn.product.skeletonLabel}>
              <div className="skeleton bs-loading__line" />
              <div className="skeleton bs-loading__line bs-loading__line--short" />
              <div className="skeleton bs-loading__block" />
            </div>
          </div>
          <ItemTitle as={as}>{demos.loading.title}</ItemTitle>
          <p className="bs-item__body">{demos.loading.body}</p>
        </li>
      </ul>
    </div>
  );
}

/** Still frames of the demos, for print. */
export function MotionStoryboards() {
  const frames = copy.frames;
  const labels = [frames.start, frames.middle, frames.end];
  return (
    <div className="bs-storyboards">
      <div className="bs-storyboard">
        <p className="bs-item__title">{copy.demos.travel.title}</p>
        <ol className="bs-storyboard__frames">
          {[0, 0.5, 1].map((t, index) => (
            <li key={t}><div className="bs-demo__stage bs-demo__stage--dark bs-demo__stage--still"><TravelStage t={t} /></div><span className="bs-caption">{labels[index]}</span></li>
          ))}
        </ol>
      </div>
      <div className="bs-storyboard">
        <p className="bs-item__title">{copy.demos.quote.title}</p>
        <ol className="bs-storyboard__frames bs-storyboard__frames--two">
          <li><div className="bs-demo__stage bs-demo__stage--still"><QuoteStage frame="from" /></div><span className="bs-caption">{frames.start}</span></li>
          <li><div className="bs-demo__stage bs-demo__stage--still"><QuoteStage frame="to" /></div><span className="bs-caption">{frames.end}</span></li>
        </ol>
      </div>
      <div className="bs-storyboard">
        <p className="bs-item__title">{copy.demos.confirm.title}</p>
        <ol className="bs-storyboard__frames">
          {[0, 0.5, 1].map((drawn, index) => (
            <li key={drawn}><div className="bs-demo__stage bs-demo__stage--still"><ConfirmStage drawn={drawn} /></div><span className="bs-caption">{labels[index]}</span></li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function MovesTable() {
  const head = copy.movesHead;
  return (
    <div className="bs-grid bs-grid--2 bs-moves">
      <div className="bs-item">
        <p className="bs-item__title">{head.moves}</p>
        <ul className="bs-rules bs-rules--do">{copy.moves.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
      <div className="bs-item">
        <p className="bs-item__title">{head.still}</p>
        <ul className="bs-rules bs-rules--avoid">{copy.still.map((item) => <li key={item}>{item}</li>)}</ul>
      </div>
    </div>
  );
}
