import { formatMoney } from "@/lib/format";
import { brandEn } from "@/messages/brand.en";
import { TYPE_SCALE } from "./data";
import { ItemTitle, Rules, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.type;

export function TypeSpecimen() {
  const s = copy.samples;
  return (
    <div className="bs-typespec">
      <div className="bs-typespec__face">
        <span className="bs-typespec__aa" aria-hidden="true">{brandEn.colour.sample}</span>
        <p className="bs-typespec__family">{copy.family}</p>
        <p className="bs-typespec__weights">{copy.weights}</p>
        <ul className="bs-typespec__weightlist" aria-hidden="true">
          <li className="bs-w400">{copy.family}</li>
          <li className="bs-w700">{copy.family}</li>
          <li className="bs-w900">{copy.family}</li>
        </ul>
      </div>
      <div className="bs-typespec__samples">
        <p className="bs-type-display">{s.display}</p>
        <p className="bs-type-h1">{s.h1}</p>
        <p className="bs-type-h2">{s.h2}</p>
        <p className="bs-type-body">{s.body}</p>
        <p className="bs-type-caption">{s.caption}</p>
        <p className="bs-type-figures num">{s.figures}</p>
      </div>
    </div>
  );
}

export function TypeScaleTable() {
  const head = copy.scaleHead;
  return (
    <TableWrap label={copy.scaleTitle}>
      <table className="bs-table bs-table--scale">
        <thead>
          <tr><th scope="col">{head.style}</th><th scope="col">{head.size}</th><th scope="col">{head.weight}</th><th scope="col">{head.token}</th><th scope="col">{head.sample}</th></tr>
        </thead>
        <tbody>
          {TYPE_SCALE.map((row) => (
            <tr key={row.style}>
              <th scope="row">{copy.styles[row.style]}</th>
              <td className="num">{`${row.size} / ${row.line} px`}</td>
              <td className="num">{row.weight}</td>
              <td><code className="bs-code">{row.token}</code></td>
              <td><span className={`bs-type-${row.style}`}>{copy.scaleSample}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

const NUMERAL_AMOUNTS = [
  { amount: 120, sign: "OUT" as const },
  { amount: 350, sign: "IN" as const },
  { amount: 24.5, sign: "OUT" as const },
  { amount: 1250, sign: "OUT" as const },
];

export function Numerals({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-numerals">
      <ItemTitle as={as}>{copy.numeralsTitle}</ItemTitle>
      <p className="bs-item__body">{copy.numeralsBody}</p>
      <table className="bs-table bs-table--numerals">
        <caption className="bs-table__caption">{copy.numeralsCaption}</caption>
        <tbody>
          {copy.numeralRows.map((label, index) => {
            const row = NUMERAL_AMOUNTS[index]!;
            return (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td className={`num bs-amount${row.sign === "IN" ? " text-positive" : ""}`}>{formatMoney({ amount: row.amount, currency: "GBP" }, { sign: row.sign })}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Rules items={copy.moneyRules} />
    </div>
  );
}

export function MeasureAndCasing({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-grid bs-grid--2">
      <div className="bs-item">
        <ItemTitle as={as}>{copy.measureTitle}</ItemTitle>
        <Rules items={copy.measure} />
        <p className="bs-measure-demo">{copy.measureDemo}</p>
      </div>
      <div className="bs-item">
        <ItemTitle as={as}>{copy.casingTitle}</ItemTitle>
        <Rules items={copy.casing} />
      </div>
    </div>
  );
}
