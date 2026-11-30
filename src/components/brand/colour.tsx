import type { CSSProperties } from "react";
import { brandEn } from "@/messages/brand.en";
import { contrastRatio, formatRatio, rate, rgbText } from "./contrast";
import {
  COLOURS, CORE_PALETTE, MATRIX_BACKGROUNDS, MATRIX_FOREGROUNDS, ON_SWATCH, SEMANTIC_PALETTE, STATUS_ICON_PATHS,
  TOKEN_HEX, excludedByRule, type ColourId, type StatusTone,
} from "./data";
import { ItemTitle, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.colour;
const swatchVar = (id: ColourId) => ({ "--bs-swatch": `var(${COLOURS[id].token})` }) as CSSProperties;

export function PaletteBlocks() {
  return (
    <div className="bs-palette">
      {CORE_PALETTE.map((id) => (
        <div key={id} className={`bs-palette__block bs-palette__block--${id} bs-on-${ON_SWATCH[id] ?? "dark"}`} style={swatchVar(id)}>
          <span className="bs-palette__name">{copy.names[id]}</span>
          <span className="bs-palette__hex">{COLOURS[id].hex}</span>
        </div>
      ))}
    </div>
  );
}

export function PaletteTable({ ids, caption, hideCaption }: { ids: ColourId[]; caption: string; hideCaption?: boolean }) {
  const head = copy.tableHead;
  return (
    <TableWrap label={caption}>
      <table className="bs-table bs-table--palette">
        <caption className={hideCaption ? "sr-only" : "bs-table__caption"}>{caption}</caption>
        <thead>
          <tr><th scope="col">{head.colour}</th><th scope="col">{head.hex}</th><th scope="col">{head.rgb}</th><th scope="col">{head.token}</th><th scope="col">{head.role}</th></tr>
        </thead>
        <tbody>
          {ids.map((id) => (
            <tr key={id}>
              <th scope="row"><span className="bs-chip" style={swatchVar(id)} aria-hidden="true" />{copy.names[id]}</th>
              <td className="num">{COLOURS[id].hex}</td>
              <td className="num">{rgbText(COLOURS[id].hex)}</td>
              <td><code className="bs-code">{COLOURS[id].token}</code></td>
              <td>{copy.roles[id as keyof typeof copy.roles]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function Proportion() {
  return (
    <div className="bs-proportion">
      <div className="bs-proportion__bar" aria-hidden="true">
        {copy.proportion.map((part) => (
          <span key={part.id} className={`bs-proportion__part bs-surface--${part.id}`} style={{ flexGrow: part.share }} />
        ))}
      </div>
      <ul className="bs-proportion__legend">
        {copy.proportion.map((part) => (
          <li key={part.id}><span className={`bs-chip bs-surface--${part.id}`} aria-hidden="true" />{part.label}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Text colour (rows) on background (columns). The sample is drawn as SVG so that the
 * deliberately failing pairs are shown, not read: the ratio and verdict carry the meaning.
 */
export function ContrastMatrix() {
  return (
    <TableWrap label={copy.contrastCaption}>
      <table className="bs-table bs-matrix">
        <caption className="bs-table__caption">{copy.contrastCaption}</caption>
        <thead>
          <tr>
            <td />
            {MATRIX_BACKGROUNDS.map((bg) => <th key={bg} scope="col">{copy.names[bg]}</th>)}
          </tr>
        </thead>
        <tbody>
          {MATRIX_FOREGROUNDS.map((fg) => (
            <tr key={fg}>
              <th scope="row"><span className="bs-chip" style={swatchVar(fg)} aria-hidden="true" />{copy.names[fg]}</th>
              {MATRIX_BACKGROUNDS.map((bg) => {
                const ratio = contrastRatio(COLOURS[fg].hex, COLOURS[bg].hex);
                const verdict = excludedByRule(fg, bg) ? "excluded" : rate(ratio);
                return (
                  <td key={bg} className={`bs-matrix__cell bs-matrix__cell--${verdict}`}>
                    <svg className="bs-matrix__sample" viewBox="0 0 64 40" aria-hidden="true" focusable="false">
                      <rect width="64" height="40" rx="6" style={{ fill: `var(${COLOURS[bg].token})` }} />
                      <text x="32" y="27" textAnchor="middle" style={{ fill: `var(${COLOURS[fg].token})` }}>{copy.sample}</text>
                    </svg>
                    <span className="bs-matrix__ratio num">{formatRatio(ratio)}</span>
                    <span className="bs-matrix__verdict">{copy.rating[verdict]}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function ContrastLegend() {
  return (
    <ul className="bs-legend">
      {copy.legend.map((entry) => <li key={entry.key} className={`bs-legend__item bs-matrix__cell--${entry.key}`}><span className="bs-matrix__verdict">{copy.rating[entry.key]}</span> {entry.text}</li>)}
    </ul>
  );
}

export function PairsTable() {
  const head = copy.pairsHead;
  return (
    <TableWrap label={copy.pairsTitle}>
      <table className="bs-table bs-table--pairs">
        <thead>
          <tr><th scope="col">{head.pair}</th><th scope="col">{head.tokens}</th><th scope="col">{head.ratio}</th><th scope="col">{head.need}</th><th scope="col">{head.result}</th></tr>
        </thead>
        <tbody>
          {copy.pairs.map((pair) => {
            const ratio = contrastRatio(TOKEN_HEX[pair.fg]!, TOKEN_HEX[pair.bg]!);
            const threshold = pair.need === "text" ? 4.5 : pair.need === "graphic" ? 3 : 0;
            const pass = ratio >= threshold;
            return (
              <tr key={pair.label}>
                <th scope="row">
                  <span className="bs-pair" aria-hidden="true" style={{ "--bs-pair-fg": `var(${pair.fg})`, "--bs-pair-bg": `var(${pair.bg})` } as CSSProperties} />
                  {pair.label}
                </th>
                <td><code className="bs-code">{pair.fg}</code> <code className="bs-code">{pair.bg}</code></td>
                <td className="num">{formatRatio(ratio)}</td>
                <td className="num">{copy.needs[pair.need]}</td>
                <td className={pair.need === "decorative" ? "bs-neutraltext" : pass ? "bs-pass" : "bs-failtext"}>{pair.need === "decorative" ? copy.needs.decorative : pass ? copy.rating[rate(ratio)] : copy.rating.fail}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function SemanticSwatches() {
  return (
    <ul className="bs-semantic">
      {SEMANTIC_PALETTE.map((id) => (
        <li key={id} className="bs-semantic__item">
          <span className={`bs-semantic__swatch bs-on-${ON_SWATCH[id] ?? "dark"}`} style={swatchVar(id)}>
            <span className="bs-semantic__name">{copy.names[id]}</span>
            <span className="bs-semantic__hex">{COLOURS[id].hex}</span>
          </span>
          <span className="bs-semantic__role">{copy.roles[id as keyof typeof copy.roles]}</span>
          <code className="bs-code">{COLOURS[id].token}</code>
        </li>
      ))}
    </ul>
  );
}

export function StatusIcon({ tone, size = 24 }: { tone: StatusTone; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={STATUS_ICON_PATHS[tone]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Status colour, icon shape and label together, using the product's notice classes. */
export function StatusPairing({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-status-pairing">
      <ItemTitle as={as}>{copy.pairingTitle}</ItemTitle>
      <p className="bs-item__body">{copy.pairingBody}</p>
      <ul className="bs-grid bs-grid--4">
        {copy.statuses.map((status) => (
          <li key={status.tone} className={`notice notice--${status.tone} bs-status`}>
            <span className="notice__icon"><StatusIcon tone={status.tone} /></span>
            <span className="notice__body">
              <span className="bs-status__label">{status.label}</span>
              <span className="bs-caption">{status.shape}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
