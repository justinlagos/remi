import { brandEn } from "@/messages/brand.en";
import { Figure, ItemTitle, Rules, type ItemTag } from "./parts";

const copy = brandEn.art;

export function ArtPillars({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-art">
      <ul className="bs-grid bs-grid--3">
        {copy.v02.map((pillar) => (
          <li key={pillar.title} className="bs-art__pillar">
            <ItemTitle as={as}>{pillar.title}</ItemTitle>
            <p className="bs-item__body">{pillar.body}</p>
          </li>
        ))}
      </ul>
      <p className="bs-art__avoid">{copy.v02Avoid}</p>
    </div>
  );
}

export function ArtLists({ as }: { as?: ItemTag }) {
  return (
    <div className="bs-grid bs-grid--2">
      <div className="bs-item">
        <ItemTitle as={as}>{copy.doTitle}</ItemTitle>
        <Rules items={copy.do} tone="do" />
      </div>
      <div className="bs-item">
        <ItemTitle as={as}>{copy.avoidTitle}</ItemTitle>
        <Rules items={copy.avoid} tone="avoid" />
      </div>
    </div>
  );
}

/** Composition guides drawn with shapes. No photographs, and no people. */
export function CompositionGuides() {
  const g = copy.guides;
  return (
    <ul className="bs-grid bs-grid--3 bs-guides">
      <li>
        <Figure caption={g.landscape}>
          <svg className="bs-compose" viewBox="0 0 320 180" aria-hidden="true" focusable="false">
            <rect className="bs-compose__frame" width="320" height="180" rx="12" />
            <rect className="bs-compose__subject" x="34" y="40" width="74" height="140" rx="37" />
            <rect className="bs-compose__copy" x="160" y="28" width="132" height="92" rx="8" />
            <path className="bs-compose__thirds" d="M106.7 0V180M213.3 0V180M0 60H320M0 120H320" />
            <line className="bs-compose__travel" x1="120" y1="168" x2="246" y2="18" />
          </svg>
        </Figure>
      </li>
      <li>
        <Figure caption={g.portrait}>
          <svg className="bs-compose" viewBox="0 0 320 180" aria-hidden="true" focusable="false">
            <rect className="bs-compose__frame" width="320" height="180" rx="12" />
            <rect className="bs-compose__copy" x="96" y="16" width="128" height="64" rx="8" />
            <rect className="bs-compose__subject" x="122" y="96" width="76" height="84" rx="38" />
            <path className="bs-compose__thirds" d="M106.7 0V180M213.3 0V180M0 60H320M0 120H320" />
          </svg>
        </Figure>
      </li>
      <li>
        <Figure caption={g.detail}>
          <svg className="bs-compose" viewBox="0 0 320 180" aria-hidden="true" focusable="false">
            <rect className="bs-compose__frame" width="320" height="180" rx="12" />
            <rect className="bs-compose__subject" x="70" y="62" width="64" height="118" rx="14" />
            <path className="bs-compose__crop" d="M0 180 L150 0 L320 0 L320 180 Z" />
            <rect className="bs-compose__copy" x="196" y="104" width="104" height="56" rx="8" />
            <line className="bs-compose__travel" x1="0" y1="180" x2="150" y2="0" />
          </svg>
        </Figure>
      </li>
    </ul>
  );
}
