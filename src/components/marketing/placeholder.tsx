import { mt } from "@/messages/marketing.en";

/**
 * Visible marker for content the client must supply or approve.
 * Every use is listed in docs/CONTENT-TODO.md. Remove the block when the real text arrives.
 */
export function Placeholder({ text }: { text: string | string[] }) {
  const lines = Array.isArray(text) ? text : [text];
  return (
    <div className="mkt-placeholder" role="note">
      <p className="mkt-placeholder__label">{mt("placeholder.label")}</p>
      {lines.map((line) => <p key={line}>{line}</p>)}
    </div>
  );
}
