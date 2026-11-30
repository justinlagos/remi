/* eslint-disable @next/next/no-img-element -- static SVG artwork from public/brand, shown at exact sizes */
import { brandEn, fill } from "@/messages/brand.en";
import { contrastRatio, formatRatio } from "./contrast";
import {
  BRAND_ANGLE, COLOURS, EDGES, LOCKUP_FACTS, LOGO_GEOMETRY as G, X_UNIT, guideLine, guideXAt, lockupSrc, symbolImageWidth, symbolSrc, type ColourId,
} from "./data";
import { Figure, ItemTitle, Verdict, type ItemTag } from "./parts";
import { TableWrap } from "./table-wrap";

const copy = brandEn.logo;
const rad = (deg: number) => (deg * Math.PI) / 180;

/**
 * An arc marking the brand angle at (x, y), from direction `from` to `to` (degrees,
 * counter-clockwise from pointing right, y up), with its label outside the arc.
 */
function AngleArc({ x, y, r, from, to, label, className }: { x: number; y: number; r: number; from: number; to: number; label: string; className: string }) {
  const at = (deg: number, radius: number) => [x + radius * Math.cos(rad(deg)), y - radius * Math.sin(rad(deg))] as const;
  const [sx, sy] = at(from, r);
  const [ex, ey] = at(to, r);
  const [lx, ly] = at((from + to) / 2, r + 24);
  return (
    <g className={className}>
      <path d={`M${sx} ${sy} A${r} ${r} 0 0 ${to > from ? 0 : 1} ${ex} ${ey}`} fill="none" />
      <text x={lx} y={ly} dominantBaseline="middle" textAnchor="middle">{label}</text>
    </g>
  );
}

/**
 * The symbol with construction lines drawn over the real artwork file. Coordinates are the
 * lockup's own units; the symbol file is placed so its path lands on them exactly.
 */
export function SymbolConstruction({ tone }: { tone: "hero" | "plate" }) {
  const hero = tone === "hero";
  const { x0, y0, x1, y1 } = G.symbol;
  const lower = EDGES.find((edge) => edge.id === "lowerOuter")!;
  const top = EDGES.find((edge) => edge.id === "topCut")!;
  const viewBox = hero ? "-110 -70 510 400" : "-120 -40 570 370";
  const hLines = [
    { y: y0, label: copy.labels.top },
    { y: G.counterTop, label: copy.labels.counterTop },
    { y: G.counterBottom, label: copy.labels.counterBottom },
    { y: y1, label: copy.labels.baseline },
  ];
  return (
    <svg className={`bs-construction bs-construction--${tone}`} viewBox={viewBox} role="img" aria-label={hero ? brandEn.hero.figure : copy.constructionFigure}>
      <image href={symbolSrc("lilac")} x={-G.symbolFile.offsetX} y={-G.symbolFile.offsetY} width={G.symbolFile.size} height={G.symbolFile.size} />
      <g className="bs-guide bs-guide--h">
        {hLines.map((line) => <line key={line.y} x1={hero ? -110 : -120} x2={hero ? 400 : 450} y1={line.y} y2={line.y} />)}
        <line x1={x0} x2={x0} y1={hero ? -70 : -40} y2={hero ? 330 : 330} />
        <line x1={x1} x2={x1} y1={hero ? -70 : -40} y2={hero ? 330 : 330} />
      </g>
      {!hero && (
        <g className="bs-guide__label">
          {hLines.map((line, index) => <text key={line.y} x={376} y={line.y + (index % 2 ? 14 : -6)}>{line.label}</text>)}
        </g>
      )}
      <g className="bs-guide bs-guide--angle">
        {EDGES.filter((edge) => edge.guide).map((edge) => {
          const [ax, ay, bx, by] = guideLine(edge);
          return <line key={edge.id} x1={ax} y1={ay} x2={bx} y2={by} />;
        })}
      </g>
      {/* Both angles are marked outside the artwork: below the baseline and in the notch left of the top cut. */}
      <AngleArc x={guideXAt(lower, y1)} y={y1} r={hero ? 52 : 44} from={180} to={180 + BRAND_ANGLE} label={brandEn.hero.angle} className="bs-guide bs-guide--arc" />
      <AngleArc x={guideXAt(top, G.counterTop)} y={G.counterTop} r={hero ? 52 : 44} from={180} to={180 - BRAND_ANGLE} label={brandEn.hero.angle} className="bs-guide bs-guide--arc" />
    </svg>
  );
}

/** The primary lockup to scale inside its clear space, with X squares. */
export function ClearSpace() {
  const { width: W, height: H } = G.lockup;
  const X = X_UNIT;
  const m = 28;
  const stack = [0, 1, 2, 3].map((k) => G.symbol.y0 + k * X);
  const squares = [
    ...stack.map((y) => ({ x: -X, y })),
    { x: 0, y: -X }, { x: W - X, y: -X }, { x: W, y: 0 }, { x: 0, y: H },
  ];
  return (
    <svg className="bs-clearspace" viewBox={`${-X - m} ${-X - m} ${W + 2 * X + 2 * m} ${H + 2 * X + 2 * m}`} role="img" aria-label={copy.clearFigure}>
      <rect className="bs-clearspace__zone" x={-X} y={-X} width={W + 2 * X} height={H + 2 * X} />
      {squares.map((square) => (
        <g key={`${square.x}-${square.y}`} className="bs-clearspace__x">
          <rect x={square.x} y={square.y} width={X} height={X} />
          <text x={square.x + X / 2} y={square.y + X / 2} textAnchor="middle" dominantBaseline="central">{copy.labels.x}</text>
        </g>
      ))}
      <image href={lockupSrc("primary")} x={0} y={0} width={W} height={H} />
    </svg>
  );
}

/** Alignment of symbol, wordmark and dot, and the fixed gap. */
export function LockupProportions() {
  const { width: W } = G.lockup;
  const gapFrom = G.symbol.x1;
  const gapTo = G.wordmark.x0;
  const lines = [G.symbol.y0, G.wordmark.capTop, G.wordmark.baseline, G.symbol.y1];
  return (
    <svg className="bs-proportions" viewBox={`-20 -40 ${W + 40} 360`} role="img" aria-label={copy.lockupFacts.join(" ")}>
      <image href={lockupSrc("primary")} x={0} y={0} width={W} height={G.lockup.height} />
      <g className="bs-guide bs-guide--h">
        {lines.map((y) => <line key={y} x1={-20} x2={W + 20} y1={y} y2={y} />)}
      </g>
      <g className="bs-guide bs-guide--measure">
        <line x1={gapFrom} x2={gapTo} y1={300} y2={300} />
        <line x1={gapFrom} x2={gapFrom} y1={284} y2={316} />
        <line x1={gapTo} x2={gapTo} y1={284} y2={316} />
      </g>
      <text className="bs-guide__label bs-guide__label--large" x={(gapFrom + gapTo) / 2} y={-14} textAnchor="middle">
        {`${LOCKUP_FACTS.gapInX.toFixed(2)} X`}
      </text>
      <line className="bs-guide bs-guide--measure" x1={(gapFrom + gapTo) / 2} x2={(gapFrom + gapTo) / 2} y1={-6} y2={284} />
    </svg>
  );
}

type Colourway = "primary" | "reversed" | "mono" | "white";
type Surface = "canvas" | "softLilac" | "midnight" | "violet" | "lime";

const ARTWORK: Record<Colourway, ColourId[]> = {
  primary: ["violet", "midnight"],
  reversed: ["lilac", "white"],
  mono: ["midnight"],
  white: ["white"],
};
const SURFACE_HEX: Record<Surface, string> = {
  canvas: COLOURS.canvas.hex, softLilac: COLOURS.softLilac.hex, midnight: COLOURS.midnight.hex, violet: COLOURS.violet.hex, lime: COLOURS.lime.hex,
};

export function lowestContrast(colourway: Colourway, surface: Surface): number {
  return Math.min(...ARTWORK[colourway].map((id) => contrastRatio(COLOURS[id].hex, SURFACE_HEX[surface])));
}

export function LogoOn({ surface, colourway, className }: { surface: Surface; colourway: Colourway; className?: string }) {
  return (
    <div className={["bs-logo-on", `bs-surface--${surface}`, className].filter(Boolean).join(" ")}>
      <img src={lockupSrc(colourway)} alt={`${copy.colourways[colourway]}: Remi`} width={1149} height={261} draggable={false} />
    </div>
  );
}

const COLOURWAY_ROWS: { surface: Surface | "image"; ways: Colourway[] }[] = [
  { surface: "canvas", ways: ["primary"] },
  { surface: "softLilac", ways: ["primary", "mono"] },
  { surface: "midnight", ways: ["reversed"] },
  { surface: "violet", ways: ["white"] },
];

export function ColourwayTable() {
  const head = copy.colourwayHead;
  return (
    <TableWrap label={copy.colourwaysTitle}>
      <table className="bs-table bs-table--colourways">
        <thead>
          <tr><th scope="col">{head.background}</th><th scope="col">{head.colourway}</th><th scope="col">{head.example}</th><th scope="col">{head.contrast}</th></tr>
        </thead>
        <tbody>
          {COLOURWAY_ROWS.flatMap(({ surface, ways }) => ways.map((way, index) => (
            <tr key={`${surface}-${way}`}>
              {index === 0 && <th scope="row" rowSpan={ways.length}>{copy.backgrounds[surface as Surface]}</th>}
              <td>{copy.colourways[way]}</td>
              <td><LogoOn surface={surface as Surface} colourway={way} className="bs-logo-on--row" /></td>
              <td className="num">{formatRatio(lowestContrast(way, surface as Surface))}</td>
            </tr>
          )))}
          <tr>
            <th scope="row">{copy.backgrounds.lime}</th>
            <td colSpan={3}>{copy.limeRule}</td>
          </tr>
          <tr>
            <th scope="row">{copy.backgrounds.image}</th>
            <td colSpan={3}>{copy.imageRule}</td>
          </tr>
        </tbody>
      </table>
    </TableWrap>
  );
}

/** The four supplied colourways on their own backgrounds, as in version 02. */
export function Colourways({ as }: { as?: ItemTag }) {
  const ways: { way: Colourway; surface: Surface }[] = [
    { way: "primary", surface: "canvas" }, { way: "reversed", surface: "midnight" },
    { way: "mono", surface: "softLilac" }, { way: "white", surface: "violet" },
  ];
  return (
    <div className="bs-grid bs-grid--2">
      {ways.map(({ way, surface }) => (
        <div key={way} className="bs-colourway">
          <LogoOn surface={surface} colourway={way} />
          <ItemTitle as={as}>{copy.colourways[way]}</ItemTitle>
        </div>
      ))}
    </div>
  );
}

export function ColourwayFailures() {
  const cases: { way: Colourway; surface: Surface }[] = [
    { way: "primary", surface: "midnight" }, { way: "reversed", surface: "canvas" }, { way: "primary", surface: "violet" },
  ];
  return (
    <ul className="bs-grid bs-grid--3 bs-fails">
      {cases.map(({ way, surface }, index) => (
        <li key={`${way}-${surface}`} className="bs-fail">
          <LogoOn surface={surface} colourway={way} className="bs-logo-on--small" />
          <Verdict ok={false} label={copy.avoid[index]!.label} />
          <p className="bs-caption">{copy.avoid[index]!.why}</p>
        </li>
      ))}
    </ul>
  );
}

export function MinimumSizes({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-grid bs-grid--2">
      <div className="bs-item">
        <ItemTitle as={as}>{copy.digitalTitle}</ItemTitle>
        <p className="bs-item__body">{copy.digitalBody}</p>
        <div className="bs-actual">
          <img className="bs-actual__lockup" src={lockupSrc("primary")} alt={copy.lockupMinAlt} width={100} height={23} />
          <img className="bs-actual__symbol" src={symbolSrc("violet")} alt={copy.symbolMinAlt} width={symbolImageWidth(24)} height={symbolImageWidth(24)} />
        </div>
      </div>
      <div className="bs-item">
        <ItemTitle as={as}>{copy.printTitle}</ItemTitle>
        <p className="bs-item__body">{copy.printBody}</p>
        <div className="bs-actual">
          <img className="bs-actual__lockup-mm" src={lockupSrc("primary")} alt={copy.lockupMinAlt} width={113} height={26} />
          <img className="bs-actual__symbol-mm" src={symbolSrc("violet")} alt={copy.symbolMinAlt} width={symbolImageWidth(26)} height={symbolImageWidth(26)} />
        </div>
      </div>
      <p className="bs-caption bs-grid__full">{copy.actualNote}</p>
    </div>
  );
}

/** Version 02's six misuse rules, each shown by altering the real artwork. */
export function Misuse({ as }: { as?: ItemTag }) {
  const visuals = [
    <img key="distort" className="bs-misuse__art bs-misuse__art--distort" src={lockupSrc("primary")} alt="" />,
    <img key="decorate" className="bs-misuse__art bs-misuse__art--decorate" src={lockupSrc("primary")} alt="" />,
    <span key="rebuild" className="bs-misuse__rebuild" aria-hidden="true">
      <img src={symbolSrc("violet")} alt="" /><span>{copy.misuseTyped}</span>
    </span>,
    <span key="crowd" className="bs-misuse__crowd" aria-hidden="true">
      <img src={lockupSrc("primary")} alt="" /><span>{copy.misuseCrowd}</span>
    </span>,
    <img key="recolour" className="bs-misuse__art bs-misuse__art--recolour" src={lockupSrc("primary")} alt="" />,
    <span key="obscure" className="bs-misuse__obscure" aria-hidden="true"><img src={lockupSrc("mono")} alt="" /></span>,
  ];
  return (
    <ol className="bs-grid bs-grid--3 bs-misuse">
      {copy.misuse.map((rule, index) => (
        <li key={rule.title} className="bs-misuse__item">
          <div className="bs-misuse__stage">{visuals[index]}</div>
          <Verdict ok={false} label={copy.misuseMarker} />
          <ItemTitle as={as}>{rule.title}</ItemTitle>
          <p className="bs-item__body">{rule.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function MeasuredTable() {
  const head = copy.measuredHead;
  return (
    <TableWrap label={copy.measuredTitle}>
      <table className="bs-table">
        <thead><tr><th scope="col">{head.edge}</th><th scope="col">{head.measured}</th><th scope="col">{head.standard}</th></tr></thead>
        <tbody>
          {EDGES.map((edge) => (
            <tr key={edge.id}>
              <th scope="row">{copy.edges[edge.id]}</th>
              <td className="num">{`${edge.measured.toFixed(1)}°`}</td>
              <td className="num">{`${BRAND_ANGLE}°`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableWrap>
  );
}

/* ---- symbol and icons ---- */

export function SymbolPlacements({ as }: { as?: ItemTag }) {
  const items = brandEn.symbol.items;
  return (
    <div className="bs-grid bs-grid--4 bs-placements">
      <div className="bs-placement">
        <img className="bs-placement__art" src="/brand/remi-app-icon.svg" alt="" width={120} height={120} />
        <ItemTitle as={as}>{items.appIcon.title}</ItemTitle>
        <p className="bs-item__body">{items.appIcon.body}</p>
      </div>
      <div className="bs-placement">
        <img className="bs-placement__art" src="/brand/remi-social-avatar.svg" alt="" width={96} height={96} />
        <ItemTitle as={as}>{items.avatar.title}</ItemTitle>
        <p className="bs-item__body">{items.avatar.body}</p>
      </div>
      <div className="bs-placement">
        <img className="bs-placement__art bs-placement__art--favicon" src="/brand/remi-favicon.svg" alt="" width={64} height={64} />
        <ItemTitle as={as}>{items.favicon.title}</ItemTitle>
        <p className="bs-item__body">{items.favicon.body}</p>
      </div>
      <div className="bs-placement">
        <span className="bs-placement__compact"><img src={symbolSrc("violet")} alt="" width={56} height={56} /></span>
        <ItemTitle as={as}>{items.compact.title}</ItemTitle>
        <p className="bs-item__body">{items.compact.body}</p>
      </div>
    </div>
  );
}

export function SmallSizeTest() {
  const symbolSizes = [64, 48, 32, 24];
  const faviconSizes = [32, 16];
  return (
    <ul className="bs-smalltest">
      {symbolSizes.map((size) => (
        <li key={`s${size}`}>
          <img src={symbolSrc("violet")} alt="" width={symbolImageWidth(size)} height={symbolImageWidth(size)} style={{ width: `calc(${symbolImageWidth(size)}px / var(--bs-zoom, 1))` }} />
          <span className="bs-caption num">{fill(brandEn.symbol.sizeLabel, { size })}</span>
        </li>
      ))}
      {faviconSizes.map((size) => (
        <li key={`f${size}`}>
          <img src="/brand/remi-favicon.svg" alt="" width={size} height={size} style={{ width: `calc(${size}px / var(--bs-zoom, 1))` }} />
          <span className="bs-caption num">{`${brandEn.symbol.items.favicon.title}, ${fill(brandEn.symbol.sizeLabel, { size })}`}</span>
        </li>
      ))}
    </ul>
  );
}

export function PrimaryLockup() {
  return (
    <Figure caption={copy.primaryBody} className="bs-figure--primary">
      <div className="bs-plate bs-plate--lilac bs-plate--logo">
        <img src={lockupSrc("primary")} alt={copy.primaryAlt} width={1149} height={261} />
      </div>
    </Figure>
  );
}
