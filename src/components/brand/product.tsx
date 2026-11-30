/* eslint-disable @next/next/no-img-element -- static SVG artwork from public/brand */
import { formatMoney } from "@/lib/format";
import { brandEn } from "@/messages/brand.en";
import { t } from "@/messages/en";
import { StatusIcon } from "./colour";
import { ERROR_MARK_PATH, type StatusTone } from "./data";
import { Figure, ItemTitle, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.product;
const gbp = (amount: number, sign?: "IN" | "OUT") => formatMoney({ amount, currency: "GBP" }, { sign });

export function ProductPrinciples({ as }: { as?: ItemTag }) {
  return (
    <ul className="bs-grid bs-grid--4 bs-principles">
      {copy.principles.map((principle) => (
        <li key={principle.title} className="bs-item">
          <ItemTitle as={as}>{principle.title}</ItemTitle>
          <p className="bs-item__body">{principle.body}</p>
        </li>
      ))}
    </ul>
  );
}

/** Version 02's illustrative dashboard, built from the product's own classes. */
export function Dashboard() {
  const d = copy.dash;
  return (
    <Figure caption={copy.dashboardBody}>
      <div className="bs-dash">
        <div className="bs-dash__side">
          <img className="bs-dash__logo" src="/brand/remi-lockup-primary.svg" alt={t("app.name")} width={100} height={23} />
          <ul className="bs-dash__nav">
            {d.nav.map((item, index) => <li key={item}><span className="nav-link" data-current={index === 0 || undefined}>{item}</span></li>)}
          </ul>
        </div>
        <div className="bs-dash__main">
          <div className="card bs-dash__balance">
            <p className="title-section text-primary bold">{d.greeting}</p>
            <p className="small">{d.totalLabel}</p>
            <p className="display">{gbp(2450)}</p>
            <div className="cluster">
              <span className="btn btn--primary">{d.send}</span>
              <span className="btn btn--secondary">{d.add}</span>
            </div>
          </div>
          <div className="card bs-dash__activity">
            <p className="title-body text-primary bold">{d.recent}</p>
            <div className="rows">
              {d.rows.map((row) => (
                <div key={row.title} className="row">
                  <span className="text-primary">{row.title}</span>
                  <span className={`row__value num${row.sign === "IN" ? " text-positive" : ""}`}>{gbp(row.amount, row.sign as "IN" | "OUT")}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Figure>
  );
}

/** Version 02's illustrative mobile flow: send, review, submitted. */
export function TransferFlow() {
  const f = copy.flow;
  return (
    <Figure caption={copy.flowBody}>
      <ol className="bs-phones">
        <li className="bs-phone">
          <p className="bs-phone__title">{f.send.title}</p>
          <div className="bs-phone__body">
            <p className="small">{f.send.youSend}</p>
            <p className="bs-phone__amount num">{gbp(100)}</p>
            <hr className="bs-phone__rule" />
            <p className="small">{f.send.recipientGets}</p>
            <p className="bold text-primary">{f.send.recipientValue}</p>
          </div>
          <span className="btn btn--primary btn--block">{f.send.action}</span>
        </li>
        <li className="bs-phone">
          <p className="bs-phone__title">{f.review.title}</p>
          <dl className="bs-phone__body bs-phone__list">
            <dt>{f.review.recipient}</dt><dd>{f.review.name}</dd>
            <dt>{f.review.youSend}</dt><dd className="num">{gbp(100)}</dd>
            <dt>{f.review.fee}</dt><dd className="num">{gbp(1.2)}</dd>
            <dt>{f.review.delivery}</dt><dd>{f.review.deliveryValue}</dd>
          </dl>
          <span className="btn btn--primary btn--block">{f.review.action}</span>
        </li>
        <li className="bs-phone">
          <p className="bs-phone__title">{f.done.title}</p>
          <div className="bs-phone__body bs-phone__done">
            <span className="bs-phone__tick"><StatusIcon tone="positive" size={40} /></span>
            <p>{f.done.body}</p>
          </div>
          <span className="btn btn--primary btn--block">{f.done.action}</span>
        </li>
      </ol>
    </Figure>
  );
}

const BUTTON_STATES = ["default", "hover", "focus", "pressed", "disabled", "loading"] as const;
const VARIANTS = ["primary", "secondary", "neutral"] as const;

/**
 * Button states as specimens: the product's .btn classes, with brand.css forcing the
 * hover, focus and pressed looks from the same tokens the product uses.
 */
export function ButtonStates() {
  const s = copy.states;
  return (
    <TableWrap label={copy.buttonsCaption}>
      <table className="bs-table bs-states">
        <caption className="bs-table__caption">{copy.buttonsCaption}</caption>
        <thead>
          <tr><td />{BUTTON_STATES.map((state) => <th key={state} scope="col">{s[state]}</th>)}</tr>
        </thead>
        <tbody>
          {VARIANTS.map((variant) => (
            <tr key={variant}>
              <th scope="row">{copy.buttons[variant]}</th>
              {BUTTON_STATES.map((state) => (
                <td key={state}>
                  <span
                    className={`btn btn--${variant} btn--sm bs-state bs-state--${state}`}
                    aria-disabled={state === "disabled" || undefined}
                  >
                    {state === "loading" && <span className="bs-spinner" aria-hidden="true" />}
                    {state === "loading" ? copy.loadingLabel : copy.buttons[variant]}
                  </span>
                  {(state === "pressed" || state === "loading") && <span className="bs-proposed">{copy.proposed}</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function StateNotes() {
  return (
    <dl className="bs-notes">
      {copy.stateNotes.map((note) => (
        <div key={note.state}><dt>{note.state}</dt><dd>{note.note}</dd></div>
      ))}
    </dl>
  );
}

export function LiveButtons() {
  return (
    <div className="bs-live">
      <p className="bs-item__body">{copy.liveBody}</p>
      <div className="cluster">
        {VARIANTS.map((variant) => <button key={variant} type="button" className={`btn btn--${variant}`}>{copy.buttons[variant]}</button>)}
      </div>
    </div>
  );
}

function ErrorMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d={ERROR_MARK_PATH} fill="none" stroke="var(--color-content-on-accent)" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function InputStates() {
  const s = copy.states;
  return (
    <Figure caption={copy.inputsCaption}>
      <div className="bs-grid bs-grid--4 bs-inputs">
        <div className="field">
          <p className="bs-state-label">{s.default}</p>
          <label className="field__label" htmlFor="bs-in-default">{copy.referenceLabel}</label>
          <input id="bs-in-default" className="input" defaultValue={copy.referenceValue} />
        </div>
        <div className="field">
          <p className="bs-state-label">{s.focus}</p>
          <label className="field__label" htmlFor="bs-in-focus">{copy.referenceLabel}</label>
          <input id="bs-in-focus" className="input bs-state--focus" defaultValue={copy.referenceValue} />
        </div>
        <div className="field">
          <p className="bs-state-label">{s.error}</p>
          <label className="field__label" htmlFor="bs-in-error">{copy.amountLabel}</label>
          <div className="money">
            <input id="bs-in-error" className="money__amount" inputMode="decimal" defaultValue="" aria-invalid="true" aria-describedby="bs-in-error-msg" />
            <span className="money__currency bs-money-code">{copy.currency}</span>
          </div>
          <p className="field__error" id="bs-in-error-msg"><ErrorMark /><span><span className="sr-only">{copy.errorPrefix} </span>{copy.amountError}</span></p>
        </div>
        <div className="field">
          <p className="bs-state-label">{s.disabled}</p>
          <label className="field__label" htmlFor="bs-in-disabled">{copy.referenceLabel}</label>
          <input id="bs-in-disabled" className="input" defaultValue={copy.referenceDisabled} disabled />
        </div>
      </div>
    </Figure>
  );
}

const BADGES = [
  { className: "badge--COMPLETED", label: "completed" },
  { className: "badge--AWAITING_PAYMENT", label: "awaiting" },
  { className: "", label: "progress" },
  { className: "badge--CANCELLED", label: "cancelled" },
] as const;

export function StatusStates() {
  return (
    <Figure caption={copy.statusCaption}>
      <div className="bs-status-states">
        <ul className="cluster">
          {BADGES.map((badge) => <li key={badge.label}><span className={`badge ${badge.className}`}>{copy.statusBadges[badge.label]}</span></li>)}
        </ul>
        <ul className="bs-grid bs-grid--2">
          {copy.notices.map((notice) => (
            <li key={notice.tone} className={`notice notice--${notice.tone}`}>
              <span className="notice__icon"><StatusIcon tone={notice.tone as StatusTone} /></span>
              <span className="notice__body">
                <span className="notice__title bold text-primary">{notice.title}</span>
                <span>{notice.body}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Figure>
  );
}
