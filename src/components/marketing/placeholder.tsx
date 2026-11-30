import { mt } from "@/messages/marketing.en";

/**
 * Visible marker for content the client must supply or approve: one component everywhere, on
 * light and dark grounds. A hatched band on the 50 degree angle across its top, the label with
 * a pending mark (the brand's circle-dash status shape), and the brief for the missing text.
 * It is meant to be seen and is never mistaken for finished content. "quiet" is the same marker
 * inside a designed slot (an "Important information" card), in the slot's neutral colours.
 * Every use is listed in docs/CONTENT-TODO.md. Remove the block when the real text arrives.
 */
export function Placeholder({ text, tone = "pending" }: { text: string | string[]; tone?: "pending" | "quiet" }) {
  const lines = Array.isArray(text) ? text : [text];
  return (
    <div className="mkt-placeholder" data-tone={tone === "quiet" ? "quiet" : undefined} role="note">
      <p className="mkt-placeholder__label">
        <svg className="mkt-placeholder__mark" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" strokeDasharray="3.1 2.4" strokeLinecap="round" />
        </svg>
        {mt("placeholder.label")}
      </p>
      {lines.map((line) => <p key={line} className="mkt-placeholder__text">{line}</p>)}
    </div>
  );
}
