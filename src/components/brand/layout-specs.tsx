import type { CSSProperties } from "react";
import { Icon } from "@/components/ui";
import { brandEn } from "@/messages/brand.en";
import { SPACING } from "./data";
import { Figure, ItemTitle, Rules, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.layout;

export function SpacingScale() {
  const head = copy.spacingHead;
  return (
    <TableWrap label={copy.spacingTitle}>
      <table className="bs-table bs-table--spacing">
        <thead><tr><th scope="col">{head.token}</th><th scope="col">{head.value}</th><th scope="col">{head.sample}</th><th scope="col">{head.use}</th></tr></thead>
        <tbody>
          {SPACING.map((step) => (
            <tr key={step}>
              <th scope="row"><code className="bs-code">{`--space-${step}`}</code></th>
              <td className="num">{`${step} px`}</td>
              <td><span className="bs-space-bar" style={{ "--bs-space": `var(--space-${step})` } as CSSProperties} aria-hidden="true" /></td>
              <td>{copy.spacingUse[String(step) as keyof typeof copy.spacingUse]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

export function GridAndWidths({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-grid bs-grid--2">
      <div className="bs-item">
        <ul className="bs-widths">
          {copy.widths.map((width) => (
            <li key={width.token}>
              <span>{width.label}</span>
              <span className="num bs-widths__value">{width.value}</span>
              <code className="bs-code">{width.token}</code>
            </li>
          ))}
        </ul>
        <ItemTitle as={as}>{copy.breakpointsTitle}</ItemTitle>
        <Rules items={copy.breakpoints} />
      </div>
      <Figure caption={copy.columnsCaption}>
        <div className="bs-columns" aria-hidden="true">
          <div className="bs-columns__desktop">{Array.from({ length: 12 }, (_, index) => <span key={index} />)}</div>
          <div className="bs-columns__mobile">{Array.from({ length: 4 }, (_, index) => <span key={index} />)}</div>
        </div>
      </Figure>
    </div>
  );
}

export function Radii() {
  return (
    <ul className="bs-radii">
      {copy.radii.map((radius) => (
        <li key={radius.token}>
          <span className="bs-radius" style={{ "--bs-radius": `var(${radius.token})` } as CSSProperties} aria-hidden="true" />
          <code className="bs-code">{radius.token}</code>
          <span className="num bs-strong">{radius.value}</span>
          <span className="bs-caption">{radius.use}</span>
        </li>
      ))}
    </ul>
  );
}

export function TouchTargets() {
  return (
    <div className="bs-touch">
      <Figure caption={copy.touchCaption}>
        <div className="bs-touch__demo" aria-hidden="true">
          <span className="bs-touch__target"><Icon name="close" /></span>
        </div>
      </Figure>
      <ul className="bs-touch__heights">
        {copy.controlHeights.map((height) => (
          <li key={height.token}>
            <span className="bs-touch__bar" style={{ "--bs-height": `var(${height.token})` } as CSSProperties} aria-hidden="true" />
            <code className="bs-code">{height.token}</code>
            <span className="num">{height.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Elevation({ as }: { as?: ItemTag }) {
  return (
    <ul className="bs-grid bs-grid--3 bs-elevation">
      <li className="bs-elevation__card bs-elevation__card--flat">
        <ItemTitle as={as}>{copy.noShadow.title}</ItemTitle>
        <p className="bs-item__body">{copy.noShadow.use}</p>
        <code className="bs-code">{copy.noShadow.token}</code>
      </li>
      {copy.elevation.map((level) => (
        <li key={level.token} className="bs-elevation__card" style={{ "--bs-shadow": `var(${level.token})` } as CSSProperties}>
          <ItemTitle as={as}>{level.title}</ItemTitle>
          <p className="bs-item__body">{level.use}</p>
          <code className="bs-code">{level.token}</code>
        </li>
      ))}
    </ul>
  );
}
