import { Chevron, Icon } from "@/components/ui";
import { brandEn } from "@/messages/brand.en";
import { StatusIcon } from "./colour";
import { ERROR_MARK_PATH, PRODUCT_ICON_NAMES, SEND_ICON_PATH, STATUS_ICON_PATHS, type StatusTone } from "./data";
import { Figure } from "./parts";

const copy = brandEn.icons;

export function IconSet() {
  const tones = Object.keys(STATUS_ICON_PATHS) as StatusTone[];
  return (
    <ul className="bs-iconset">
      {PRODUCT_ICON_NAMES.map((name) => (
        <li key={name}><span className="bs-iconset__glyph"><Icon name={name} /></span><span className="bs-caption">{copy.names[name]}</span></li>
      ))}
      <li><span className="bs-iconset__glyph"><Chevron /></span><span className="bs-caption">{copy.names.chevron}</span></li>
      {tones.map((tone) => (
        <li key={tone}><span className={`bs-iconset__glyph bs-tone--${tone}`}><StatusIcon tone={tone} /></span><span className="bs-caption">{copy.names[tone]}</span></li>
      ))}
      <li>
        <span className="bs-iconset__glyph bs-tone--negative">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <circle cx="8" cy="8" r="7" fill="currentColor" />
            <path d={ERROR_MARK_PATH} fill="none" stroke="var(--color-content-on-accent)" strokeWidth="1.75" strokeLinecap="round" />
          </svg>
        </span>
        <span className="bs-caption">{copy.names.error}</span>
      </li>
    </ul>
  );
}

/** One icon enlarged over its 24 px grid, margin and live area. */
export function IconKeyline() {
  const cells = Array.from({ length: 24 }, (_, index) => index);
  return (
    <Figure caption={copy.keylineCaption} className="bs-keyline">
      <svg viewBox="-1 -1 26 26" className="bs-keyline__art" aria-hidden="true" focusable="false">
        <rect className="bs-keyline__margin" x="0" y="0" width="24" height="24" />
        <rect className="bs-keyline__live" x="2" y="2" width="20" height="20" />
        <g className="bs-keyline__grid">
          {cells.map((n) => <line key={`v${n}`} x1={n} x2={n} y1="0" y2="24" />)}
          {cells.map((n) => <line key={`h${n}`} y1={n} y2={n} x1="0" x2="24" />)}
        </g>
        <path className="bs-keyline__icon" d={SEND_ICON_PATH} fill="none" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Figure>
  );
}
