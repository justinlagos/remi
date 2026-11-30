/* eslint-disable @next/next/no-img-element -- static SVG artwork from public/brand */
import { brandEn } from "@/messages/brand.en";
import { t } from "@/messages/en";
import { Applications } from "./applications";
import { ArtLists, ArtPillars, CompositionGuides } from "./art";
import { ChapterNav } from "./chapter-nav";
import { ContrastLegend, ContrastMatrix, PairsTable, PaletteBlocks, PaletteTable, Proportion, SemanticSwatches, StatusPairing } from "./colour";
import { CORE_PALETTE, PDF_PATH, SUPPORT_PALETTE, lockupSrc } from "./data";
import { RhythmExamples, SymbolCrops } from "./graphic";
import { Checklist, Downloads, GovernanceAreas, Guardrails } from "./guardrails";
import { IconKeyline, IconSet } from "./icons";
import { Elevation, GridAndWidths, Radii, SpacingScale, TouchTargets } from "./layout-specs";
import {
  ClearSpace, ColourwayFailures, ColourwayTable, Colourways, LockupProportions, MeasuredTable, Misuse, MinimumSizes, PrimaryLockup,
  SmallSizeTest, SymbolConstruction, SymbolPlacements,
} from "./logo";
import { MotionDemos, MotionPrinciples, MotionTokens, MovesTable } from "./motion";
import { Chapter, Item, Rules, Section } from "./parts";
import { ButtonStates, Dashboard, InputStates, LiveButtons, ProductPrinciples, StateNotes, StatusStates, TransferFlow } from "./product";
import { MeasureAndCasing, Numerals, TypeScaleTable, TypeSpecimen } from "./type";
import { BannedWords, Microcopy, VoicePairs, VoicePrinciples } from "./voice";
import { TableWrap } from "./table-wrap";

function Hero() {
  return (
    <header className="bs-hero">
      <div className="bs-hero__inner">
        <div className="bs-hero__text">
          <img className="bs-hero__logo" src={lockupSrc("reversed")} alt={t("app.name")} width={141} height={32} />
          <p className="bs-hero__line">{brandEn.brandLine}</p>
          <h1 className="bs-hero__title">{brandEn.status}</h1>
          <p className="bs-hero__lead">{brandEn.hero.lead}</p>
          <p className="bs-hero__source">{brandEn.source}</p>
          <p className="bs-hero__actions">
            <a className="btn btn--primary bs-hero__download" href={PDF_PATH} download>{brandEn.hero.download}</a>
            <span className="bs-hero__note">{brandEn.hero.downloadNote}</span>
          </p>
        </div>
        <div className="bs-hero__art">
          <SymbolConstruction tone="hero" />
        </div>
      </div>
    </header>
  );
}

export function BrandPage() {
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

  return (
    <div className="bs-page">
      <a className="skip-link" href="#content">{t("nav.skip")}</a>
      <Hero />
      <div className="bs-shell">
        <ChapterNav />
        <main id="content" className="bs-main" tabIndex={-1}>
          <Chapter id="foundation">
            <ul className="bs-grid bs-grid--3 bs-pillars">
              {f.pillars.map((pillar) => <li key={pillar.title}><Item title={pillar.title} body={pillar.body} as="h3" /></li>)}
            </ul>
            <div className="bs-brandline">
              <p className="bs-brandline__line">{brandEn.brandLine}</p>
              <p className="bs-brandline__note">{f.line.note}</p>
              <p className="bs-brandline__rule">{f.line.rule}</p>
            </div>
            <Section title={f.traitsTitle}>
              <TableWrap label={f.traitsTitle}>
                <table className="bs-table">
                  <thead><tr><th scope="col">{f.traitsHead.trait}</th><th scope="col">{f.traitsHead.means}</th><th scope="col">{f.traitsHead.not}</th></tr></thead>
                  <tbody>{f.traits.map((row) => <tr key={row.trait}><th scope="row">{row.trait}</th><td>{row.means}</td><td>{row.not}</td></tr>)}</tbody>
                </table>
              </TableWrap>
            </Section>
            <div className="bs-grid bs-grid--2">
              <Section title={f.versionTitle} lead={f.versionBody}><Rules items={f.additions} /></Section>
              <Section title={f.howTitle} lead={f.howBody} />
            </div>
          </Chapter>

          <Chapter id="logo">
            <Section title={l.primaryTitle}><PrimaryLockup /></Section>
            <Section title={l.constructionTitle} lead={l.constructionBody}>
              <div className="bs-split">
                <figure className="bs-figure">
                  <div className="bs-plate bs-plate--white"><SymbolConstruction tone="plate" /></div>
                  <figcaption className="bs-caption">{l.constructionFigure}</figcaption>
                </figure>
                <div className="bs-item">
                  <h4 className="bs-item__title">{l.measuredTitle}</h4>
                  <MeasuredTable />
                  <p className="bs-caption">{l.measuredNote}</p>
                </div>
              </div>
            </Section>
            <Section title={l.lockupTitle}>
              <figure className="bs-figure">
                <div className="bs-plate bs-plate--white"><LockupProportions /></div>
                <figcaption className="bs-caption"><Rules items={l.lockupFacts} /></figcaption>
              </figure>
            </Section>
            <Section title={l.clearTitle} lead={l.clearBody}>
              <figure className="bs-figure">
                <div className="bs-plate bs-plate--lilac"><ClearSpace /></div>
                <figcaption className="bs-caption">{l.clearFigure}</figcaption>
              </figure>
            </Section>
            <Section title={l.minimumTitle}><MinimumSizes /></Section>
            <Section title={l.colourwaysTitle} lead={l.colourwaysBody}>
              <Colourways />
              <ColourwayTable />
              <h4 className="bs-item__title">{l.avoidTitle}</h4>
              <ColourwayFailures />
            </Section>
            <Section title={l.placementTitle}><Rules items={l.placement} /></Section>
            <Section title={l.misuseTitle} lead={l.misuseBody}><Misuse /></Section>
          </Chapter>

          <Chapter id="symbol">
            <SymbolPlacements as="h3" />
            <Section title={brandEn.symbol.smallTitle} lead={brandEn.symbol.smallBody}><SmallSizeTest /></Section>
            <Rules items={brandEn.symbol.rules} />
          </Chapter>

          <Chapter id="colour">
            <PaletteBlocks />
            <Section title={c.coreTitle}><PaletteTable ids={CORE_PALETTE} caption={c.coreTitle} hideCaption /></Section>
            <Section title={c.supportTitle}><PaletteTable ids={SUPPORT_PALETTE} caption={c.supportTitle} hideCaption /></Section>
            <Section title={c.proportionTitle} lead={c.proportionBody}>
              <Proportion />
              <p className="bs-caption">{c.proportionNote}</p>
            </Section>
            <Section title={c.contrastTitle} lead={c.contrastBody} wide>
              <p className="bs-rule">{c.limeRule}</p>
              <ContrastMatrix />
              <ContrastLegend />
            </Section>
            <Section title={c.pairsTitle}><PairsTable /></Section>
            <Section title={c.semanticTitle} lead={c.semanticBody}>
              <SemanticSwatches />
              <StatusPairing />
            </Section>
          </Chapter>

          <Chapter id="typography">
            <TypeSpecimen />
            <p className="bs-caption">{ty.weightsNote}</p>
            <Section title={ty.scaleTitle} lead={ty.scaleBody} wide>
              <TypeScaleTable />
              <p className="bs-caption">{ty.scaleNote}</p>
            </Section>
            <Numerals as="h3" />
            <MeasureAndCasing as="h3" />
          </Chapter>

          <Chapter id="layout">
            <Section title={la.spacingTitle} lead={la.spacingBody}><SpacingScale /></Section>
            <Section title={la.gridTitle} lead={la.gridBody}><GridAndWidths /></Section>
            <Section title={la.radiusTitle} lead={la.radiusBody}><Radii /></Section>
            <Section title={la.touchTitle} lead={la.touchBody}><TouchTargets /></Section>
            <Section title={la.elevationTitle} lead={la.elevationBody}><Elevation /></Section>
          </Chapter>

          <Chapter id="motion">
            <Section title={m.principlesTitle}><MotionPrinciples /></Section>
            <Section title={m.demosTitle} lead={m.demosBody}><MotionDemos /></Section>
            <Section title={m.tokensTitle}><MotionTokens /></Section>
            <Section title={m.movesTitle}><MovesTable /></Section>
          </Chapter>

          <Chapter id="graphic-language">
            <Section title={g.symbolTitle} lead={g.symbolBody}>
              <SymbolCrops />
              <Rules items={g.symbolRules} />
            </Section>
            <Section title={g.rhythmTitle} lead={g.rhythmBody}>
              <RhythmExamples />
              <Rules items={g.rhythmRules} />
            </Section>
          </Chapter>

          <Chapter id="iconography">
            <div className="bs-split">
              <Section title={ic.rulesTitle}><Rules items={ic.rules} /></Section>
              <IconKeyline />
            </div>
            <Section title={ic.setTitle} lead={ic.setBody}>
              <IconSet />
              <p className="bs-rule">{ic.gap}</p>
            </Section>
            <Section title={ic.useTitle}><Rules items={ic.use} /></Section>
          </Chapter>

          <Chapter id="art-direction">
            <ArtPillars as="h3" />
            <ArtLists as="h3" />
            <Section title={ar.guidesTitle} lead={ar.guidesBody}><CompositionGuides /></Section>
          </Chapter>

          <Chapter id="voice">
            <Section title={v.v02Title}><VoicePairs /></Section>
            <Section title={v.principlesTitle}><VoicePrinciples /></Section>
            <Section title={v.wordsTitle} lead={v.wordsBody} wide><BannedWords /></Section>
            <Section title={v.microTitle} lead={v.microBody} wide><Microcopy /></Section>
          </Chapter>

          <Chapter id="product">
            <Section title={p.principlesTitle}><ProductPrinciples /></Section>
            <Section title={p.dashboardTitle}><Dashboard /></Section>
            <Section title={p.flowTitle}><TransferFlow /></Section>
            <Section title={p.statesTitle} lead={p.statesBody} wide>
              <ButtonStates />
              <StateNotes />
              <h4 className="bs-item__title">{p.liveTitle}</h4>
              <LiveButtons />
              <InputStates />
              <StatusStates />
            </Section>
          </Chapter>

          <Chapter id="applications">
            <Applications />
            <Rules items={brandEn.applications.rules} />
          </Chapter>

          <Chapter id="accessibility">
            <Guardrails as="h3" />
          </Chapter>

          <Chapter id="governance">
            <GovernanceAreas as="h3" />
            <Section title={gov.checklistTitle} lead={gov.approval} wide><Checklist /></Section>
          </Chapter>

          <Chapter id="downloads">
            <p className="bs-caption">{brandEn.downloads.note}</p>
            <Downloads />
          </Chapter>
        </main>
      </div>
      <footer className="bs-footer">
        <p>{brandEn.status}</p>
        <p>{brandEn.source}</p>
      </footer>
    </div>
  );
}
