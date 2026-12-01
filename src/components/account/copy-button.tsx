"use client";

import { useEffect, useRef, useState } from "react";
import { WithTooltip } from "@/components/primitives/tooltip";
import { useToast } from "@/components/primitives/toast";
import { Icon } from "@/components/ui";
import { inSentence } from "@/lib/format";
import { t } from "@/messages/en";
import { copyText } from "./clipboard";

/**
 * A 44 px icon button that copies one value. Its name says what it copies ("Copy sort code"); the
 * result is confirmed in a toast, which is announced, and the icon turns into a tick for a moment.
 */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const name = t("account.copy.label", { label: inSentence(label) });

  async function copy() {
    const done = await copyText(value);
    if (timer.current) clearTimeout(timer.current);
    if (!done) {
      setCopied(false);
      toast({ title: t("account.copy.failed"), tone: "negative" });
      return;
    }
    setCopied(true);
    toast({ title: t("account.copy.done", { label }) });
    timer.current = setTimeout(() => setCopied(false), 2400);
  }

  return (
    <WithTooltip label={name}>
      <button type="button" className="icon-btn acct-copy" aria-label={name} data-copied={copied || undefined} onClick={() => void copy()}>
        <Icon name={copied ? "check" : "copy"} />
      </button>
    </WithTooltip>
  );
}
