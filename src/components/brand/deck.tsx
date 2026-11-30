/* eslint-disable @next/next/no-img-element -- static SVG artwork from public/brand */
import type { ReactNode } from "react";
import { brandEn, fill } from "@/messages/brand.en";
import { t } from "@/messages/en";
import { Applications } from "./applications";
import { ArtLists, ArtPillars, CompositionGuides } from "./art";
import { ContrastLegend, ContrastMatrix, PairsTable, PaletteBlocks, PaletteTable, Proportion, SemanticSwatches, StatusPairing } from "./colour";
import { CHAPTER_IDS, CORE_PALETTE, SUPPORT_PALETTE, chapterNumber, lockupSrc, type ChapterId } from "./data";
import { Rhythm, RhythmExamples, SymbolCrops } from "./graphic";
import { Checklist, Downloads, GovernanceAreas, Guardrails } from "./guardrails";
import { IconKeyline, IconSet } from "./icons";
import { Elevation, GridAndWidths, Radii, SpacingScale, TouchTargets } from "./layout-specs";
import {
  ClearSpace, ColourwayFailures, ColourwayTable, Colourways, LockupProportions, MeasuredTable, Misuse, MinimumSizes,
  SmallSizeTest, SymbolConstruction, SymbolPlacements,
} from "./logo";
import { MotionPrinciples, MotionStoryboards, MotionTokens, MovesTable } from "./motion";
import { Rules } from "./parts";
import { ButtonStates, Dashboard, InputStates, ProductPrinciples, StateNotes, StatusStates, TransferFlow } from "./product";
import { MeasureAndCasing, Numerals, TypeScaleTable, TypeSpecimen } from "./type";
import { BannedWords, Microcopy, VoicePairs, VoicePrinciples } from "./voice";
import { TableWrap } from "./table-wrap";

const d = brandEn.deck;

/** One content slide. The first slide of a chapter carries the chapter heading and its anchor. */
type SlideDef = { chapter: ChapterId; title?: string; lead?: string; body: ReactNode; layout?: string };

function SlideFrame({ page, chapter, tone = "light", children }: { page: number; chapter?: string; tone?: "light" | "dark" | "violet"; children: ReactNode }) {
  return (
    <div className="bs-slide__inner">
      <div className="bs-slide__header" aria-hidden="true">
        <span>{d.header}</span>
        {chapter && <span>{chapter}</span>}
      </div>
      {children}
      <div className={`bs-slide__footer bs-slide__footer--${tone}`}>
        <span>{d.footer}</span>
        <span className="num">{fill(d.page, { n: page })}</span>
      </div>
    </div>
  );
}

function ContentSlide({ def, page, first }: { def: SlideDef; page: number; first: boolean }) {
  const chapter = brandEn.chapters[def.chapter];
  return (
    <section className={`bs-slide${def.layout ? ` bs-slide--${def.layout}` : ""}`} id={first ? def.chapter : undefined} data-chapter={def.chapter}>
      <SlideFrame page={page} chapter={`${chapterNumber(def.chapter)} ${chapter.name}`}>
        <div className="bs-slide__head">
          {first
            ? (
              <h2 className="bs-slide__title">
                {/* The trailing space is kept (white-space: pre) so the PDF bookmark reads "2 Logo The signature." */}
                <span className="bs-slide__chapter bs-keep-space">{`${chapterNumber(def.chapter)} ${chapter.name}${d.separator}`}</span>
                <span className="bs-slide__headline">{chapter.title}</span>
              </h2>
            )
            : <h3 className="bs-slide__title">{def.title}</h3>}
          <p className="bs-slide__lead">{first ? chapter.lead : def.lead}</p>
        </div>
        <div className="bs-slide__body">{def.body}</div>
      </SlideFrame>
    </section>
  );
}

function slides(): SlideDef[] {
  const f = brandEn.foundation;
  const l = brandEn.logo;
  const c = brandEn.colour;
  const ty = brandEn.type;
  const la = brandEn.layout;
  const m = brandEn.motion;
  const g = brandEn.graphic;
  const ic = brandEn.icons;
  const ar = brandEn.art;
  const v = brandEn.voice;
  const p = brandEn.product;
  const gov = brandEn.governance;
  const as = "p" as const;
  return [
    { chapter: "foundation", layout: "foundation", body: (
      <>
        <ul className="bs-grid bs-grid--3 bs-pillars">
          {f.pillars.map((pillar) => <li key={pillar.title} className="bs-item"><p className="bs-item__title">{pillar.title}</p><p className="bs-item__body">{pillar.body}</p></li>)}
        </ul>
        <div className="bs-brandline">
          <p className="bs-brandline__line">{brandEn.brandLine}</p>
          <p className="bs-brandline__note">{f.line.note}</p>
          <p className="bs-brandline__rule">{f.line.rule}</p>
        </div>
      </>
    ) },
    { chapter: "foundation", title: f.traitsTitle, body: (
      <>
        <TableWrap label={f.traitsTitle}>
          <table className="bs-table">
            <thead><tr><th scope="col">{f.traitsHead.trait}</th><th scope="col">{f.traitsHead.means}</th><th scope="col">{f.traitsHead.not}</th></tr></thead>
            <tbody>{f.traits.map((row) => <tr key={row.trait}><th scope="row">{row.trait}</th><td>{row.means}</td><td>{row.not}</td></tr>)}</tbody>
          </table>
        </TableWrap>
        <div className="bs-rule bs-deck-howto"><p className="bs-item__title">{f.howTitle}</p><p>{f.howBody}</p></div>
      </>
    ) },
    { chapter: "foundation", title: f.versionTitle, lead: f.versionBody, body: <Rules items={f.additions} className="bs-rules--columns" /> },

    { chapter: "logo", layout: "logo-primary", body: (
      <div className="bs-plate bs-plate--lilac bs-plate--logo"><img src={lockupSrc("primary")} alt={l.primaryAlt} /></div>
    ) },
    { chapter: "logo", title: l.constructionTitle, lead: l.constructionBody, body: (
      <div className="bs-split">
        <div className="bs-plate bs-plate--white"><SymbolConstruction tone="plate" /></div>
        <div className="bs-item"><p className="bs-item__title">{l.measuredTitle}</p><MeasuredTable /><p className="bs-caption">{l.measuredNote}</p></div>
      </div>
    ) },
    { chapter: "logo", title: `${l.lockupTitle} / ${l.clearTitle}`, lead: l.clearBody, body: (
      <div className="bs-split bs-split--even">
        <div className="bs-item"><div className="bs-plate bs-plate--white"><LockupProportions /></div><Rules items={l.lockupFacts} /></div>
        <div className="bs-item"><div className="bs-plate bs-plate--lilac"><ClearSpace /></div><p className="bs-caption">{l.clearFigure}</p></div>
      </div>
    ) },
    { chapter: "logo", title: `${l.minimumTitle} / ${l.colourwaysTitle}`, lead: l.colourwaysBody, body: (
      <div className="bs-split bs-split--even">
        <MinimumSizes as={as} />
        <Colourways as={as} />
      </div>
    ) },
    { chapter: "logo", title: l.colourwaysTitle, layout: "colourways", body: (
      <div className="bs-split">
        <ColourwayTable />
        <div className="bs-item"><p className="bs-item__title">{l.avoidTitle}</p><ColourwayFailures /></div>
      </div>
    ) },
    { chapter: "logo", title: `${l.placementTitle} / ${l.misuseTitle}`, lead: l.misuseBody, layout: "misuse", body: (
      <div className="bs-split bs-split--narrow-first">
        <Rules items={l.placement} />
        <Misuse as={as} />
      </div>
    ) },

    { chapter: "symbol", body: (
      <>
        <SymbolPlacements as={as} />
        <div className="bs-split bs-split--even">
          <div className="bs-item"><p className="bs-item__title">{brandEn.symbol.smallTitle}</p><p className="bs-item__body">{brandEn.symbol.smallBody}</p><SmallSizeTest /></div>
          <Rules items={brandEn.symbol.rules} />
        </div>
      </>
    ) },

    { chapter: "colour", body: (
      <div className="bs-split">
        <PaletteBlocks />
        <div className="bs-item"><p className="bs-item__title">{c.proportionTitle}</p><p className="bs-item__body">{c.proportionBody}</p><Proportion /><p className="bs-caption">{c.proportionNote}</p></div>
      </div>
    ) },
    { chapter: "colour", title: `${c.coreTitle} / ${c.supportTitle}`, body: (
      <>
        <PaletteTable ids={CORE_PALETTE} caption={c.coreTitle} />
        <PaletteTable ids={SUPPORT_PALETTE} caption={c.supportTitle} />
      </>
    ) },
    { chapter: "colour", title: c.contrastTitle, lead: c.contrastBody, layout: "matrix", body: (
      <div className="bs-split bs-split--matrix">
        <ContrastMatrix />
        <div className="bs-item"><p className="bs-rule">{c.limeRule}</p><ContrastLegend /></div>
      </div>
    ) },
    { chapter: "colour", title: c.pairsTitle, layout: "dense", body: <PairsTable /> },
    { chapter: "colour", title: c.semanticTitle, lead: c.semanticBody, body: (
      <>
        <SemanticSwatches />
        <StatusPairing as={as} />
      </>
    ) },

    { chapter: "typography", body: (<><TypeSpecimen /><p className="bs-caption">{ty.weightsNote}</p></>) },
    { chapter: "typography", title: ty.scaleTitle, lead: ty.scaleBody, body: (<><TypeScaleTable /><p className="bs-caption">{ty.scaleNote}</p></>) },
    { chapter: "typography", title: `${ty.numeralsTitle} / ${ty.measureTitle} / ${ty.casingTitle}`, layout: "three", body: (
      <div className="bs-split bs-split--three">
        <Numerals as={as} />
        <MeasureAndCasing as={as} />
      </div>
    ) },

    { chapter: "layout", body: (
      <div className="bs-split bs-split--even">
        <div className="bs-item"><p className="bs-item__title">{la.spacingTitle}</p><SpacingScale /></div>
        <div className="bs-item"><p className="bs-item__title">{la.radiusTitle}</p><p className="bs-item__body">{la.radiusBody}</p><Radii /></div>
      </div>
    ) },
    { chapter: "layout", title: la.gridTitle, lead: la.gridBody, body: <GridAndWidths as={as} /> },
    { chapter: "layout", title: `${la.touchTitle} / ${la.elevationTitle}`, body: (
      <div className="bs-split bs-split--even">
        <div className="bs-item"><p className="bs-item__title">{la.touchTitle}</p><p className="bs-item__body">{la.touchBody}</p><TouchTargets /></div>
        <div className="bs-item"><p className="bs-item__title">{la.elevationTitle}</p><p className="bs-item__body">{la.elevationBody}</p><Elevation as={as} /></div>
      </div>
    ) },

    { chapter: "motion", body: <MotionPrinciples as={as} /> },
    { chapter: "motion", title: `${m.tokensTitle} / ${m.movesTitle}`, body: (<><MotionTokens /><MovesTable /></>) },
    { chapter: "motion", title: m.storyboardTitle, lead: m.demosBody, layout: "storyboards", body: <MotionStoryboards /> },

    { chapter: "graphic-language", title: g.symbolTitle, body: (
      <>
        <p className="bs-item__title">{g.symbolTitle}</p>
        <SymbolCrops />
        <Rules items={g.symbolRules} className="bs-rules--columns" />
      </>
    ) },
    { chapter: "graphic-language", title: g.rhythmTitle, lead: g.rhythmBody, body: (
      <>
        <RhythmExamples />
        <Rules items={g.rhythmRules} className="bs-rules--columns" />
      </>
    ) },

    { chapter: "iconography", body: (
      <div className="bs-split bs-split--three">
        <div className="bs-item"><p className="bs-item__title">{ic.rulesTitle}</p><Rules items={ic.rules} /><p className="bs-item__title">{ic.useTitle}</p><Rules items={ic.use} /></div>
        <IconKeyline />
        <div className="bs-item"><p className="bs-item__title">{ic.setTitle}</p><IconSet /><p className="bs-caption">{ic.gap}</p></div>
      </div>
    ) },

    { chapter: "art-direction", body: (
      <>
        <ArtPillars as={as} />
        <CompositionGuides />
        <p className="bs-caption">{ar.guidesBody}</p>
      </>
    ) },
    { chapter: "art-direction", title: `${ar.doTitle} / ${ar.avoidTitle}`, body: <ArtLists as={as} /> },

    { chapter: "voice", body: (
      <div className="bs-split bs-split--even">
        <div className="bs-item"><p className="bs-item__title">{v.v02Title}</p><VoicePairs /></div>
        <div className="bs-item"><p className="bs-item__title">{v.principlesTitle}</p><VoicePrinciples /></div>
      </div>
    ) },
    { chapter: "voice", title: v.wordsTitle, lead: v.wordsBody, layout: "dense", body: <BannedWords /> },
    { chapter: "voice", title: v.microTitle, lead: v.microBody, layout: "dense", body: <Microcopy groups={["errors", "empty"]} /> },
    { chapter: "voice", title: `${v.microTitle}, ${d.continued}`, lead: v.microBody, layout: "dense", body: <Microcopy groups={["confirmations", "money"]} /> },

    { chapter: "product", body: (
      <>
        <ProductPrinciples as={as} />
        <Dashboard />
      </>
    ) },
    { chapter: "product", title: p.flowTitle, body: <TransferFlow /> },
    { chapter: "product", title: p.statesTitle, lead: p.statesBody, body: (<><ButtonStates /><StateNotes /></>) },
    { chapter: "product", title: p.inputsTitle, body: (<><InputStates /><StatusStates /></>) },

    { chapter: "applications", body: (<><Applications /><Rules items={brandEn.applications.rules} className="bs-rules--columns" /></>) },

    { chapter: "accessibility", layout: "dense", body: <Guardrails as={as} /> },

    { chapter: "governance", lead: gov.approval, layout: "dense", body: (
      <>
        <GovernanceAreas as={as} />
        <Checklist statuses={["open"]} />
      </>
    ) },
    { chapter: "governance", title: `${gov.checklistTitle}, ${d.continued}`, lead: gov.approval, layout: "dense", body: <Checklist statuses={["decision", "interim", "done"]} /> },

    { chapter: "downloads", layout: "dense", body: (<><p className="bs-caption">{brandEn.downloads.note}</p><Downloads links={false} /></>) },
  ];
}

export function Deck() {
  const defs = slides();
  const seen = new Set<ChapterId>();
  const firstPage = new Map<ChapterId, number>();
  const pages = defs.map((def, index) => {
    const first = !seen.has(def.chapter);
    seen.add(def.chapter);
    const page = index + 3; // cover and contents come first
    if (first) firstPage.set(def.chapter, page);
    return { def, page, first };
  });
  const total = pages.length + 3;

  return (
    <div className="bs-deck">
      <section className="bs-slide bs-slide--cover" id="cover">
        <SlideFrame page={1} tone="dark">
          <div className="bs-cover">
            <div className="bs-cover__text">
              <img className="bs-cover__logo" src={lockupSrc("reversed")} alt={t("app.name")} width={176} height={40} />
              <p className="bs-cover__line">{brandEn.brandLine}</p>
              <h1 className="bs-cover__title">
                <span className="bs-cover__title-line bs-keep-space">{`${brandEn.statusParts[0]}${d.separator}`}</span>
                <span className="bs-cover__title-line">{brandEn.statusParts[1]}</span>
              </h1>
              <p className="bs-cover__source">{brandEn.source}</p>
            </div>
            <div className="bs-cover__art"><SymbolConstruction tone="hero" /></div>
          </div>
        </SlideFrame>
      </section>

      <section className="bs-slide bs-slide--contents" id="contents">
        <SlideFrame page={2}>
          <div className="bs-slide__head">
            <h2 className="bs-slide__title">{d.contents}</h2>
            <p className="bs-slide__lead">{d.contentsNote}</p>
          </div>
          <ol className="bs-contents">
            {CHAPTER_IDS.map((id) => (
              <li key={id}>
                <a className="bs-contents__link" href={`#${id}`}>
                  <span className="bs-contents__num num">{chapterNumber(id)}</span>
                  <span className="bs-contents__name">{brandEn.chapters[id].name}</span>
                  <span className="bs-contents__title">{brandEn.chapters[id].title}</span>
                  <span className="bs-contents__page num">{firstPage.get(id)}</span>
                </a>
              </li>
            ))}
          </ol>
        </SlideFrame>
      </section>

      {pages.map(({ def, page, first }) => <ContentSlide key={page} def={def} page={page} first={first} />)}

      <section className="bs-slide bs-slide--closing" id="closing">
        <SlideFrame page={total} tone="violet">
          <div className="bs-closing">
            <img src={lockupSrc("white")} alt={t("app.name")} width={176} height={40} />
            <p className="bs-closing__line">{d.closing[0]}<br />{d.closing[1]}</p>
            <Rhythm count={4} surface="violet" width={420} height={240} className="bs-closing__rhythm" />
            <p className="bs-closing__note">{d.closingNote}</p>
          </div>
        </SlideFrame>
      </section>
    </div>
  );
}
