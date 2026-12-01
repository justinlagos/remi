"use client";

import { Icon } from "@/components/ui";
import { t } from "@/messages/en";
import { useThread } from "../thread-state";

/**
 * A question with tappable answers. Tapping sends the option's value, with its label as what
 * the thread shows. Once the user has answered (an option or their own words), the chips stay
 * as a record: inactive, with the chosen one marked.
 */
export function ClarifyCard({ question, options, answer }: {
  question: string; options: { label: string; value: string }[]; answer: string | null;
}) {
  const { send, busy } = useThread();
  const answered = answer !== null;
  return (
    <div className="remi-chips" role="group" aria-label={question}>
      {options.map((option) => {
        const chosen = answered && option.label.trim().toLowerCase() === answer.trim().toLowerCase();
        const inactive = answered || busy;
        return (
          <button key={option.value} type="button" className="remi-chip" data-chosen={chosen || undefined}
            aria-disabled={inactive || undefined}
            onClick={() => { if (!inactive) void send(option.label, option.value); }}>
            {chosen && <Icon name="check" size={16} />}
            {option.label}
            {chosen && <span className="sr-only"> ({t("remi.clarify.chosen")})</span>}
          </button>
        );
      })}
    </div>
  );
}
