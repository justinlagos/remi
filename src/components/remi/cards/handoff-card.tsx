"use client";

import Link from "next/link";
import type { AgentCard } from "@/lib/api";
import { Icon, type IconName } from "@/components/ui";
import { t, type MessageKey } from "@/messages/en";

type Handoff = Extract<AgentCard, { kind: "HANDOFF" }>;

/** Where each handoff opens in the classic screens. */
export const HANDOFF_PATHS: Record<Handoff["action"], string> = {
  ADD_RECIPIENT: "/recipients/new",
  CLASSIC_SEND: "/send",
  KYC_UPGRADE: "/onboarding/kyc",
  SET_PIN: "/onboarding/pin",
  ENABLE_MFA: "/onboarding/mfa",
};

const ICONS: Record<Handoff["action"], IconName> = {
  ADD_RECIPIENT: "plus", CLASSIC_SEND: "out", KYC_UPGRADE: "people", SET_PIN: "card", ENABLE_MFA: "check",
};

export function handoffHref(card: Handoff): string {
  const query = new URLSearchParams(card.params).toString();
  return query ? `${HANDOFF_PATHS[card.action]}?${query}` : HANDOFF_PATHS[card.action];
}

/** A button to the classic screen that does what Remi cannot do in the conversation. */
export function HandoffCard({ card }: { card: Handoff }) {
  return (
    <div className="remi-handoff">
      <Link className="btn btn--secondary btn--sm remi-handoff__link" href={handoffHref(card)} prefetch={false}>
        <Icon name={ICONS[card.action]} />
        <span>{card.label}</span>
        <span className="sr-only">. {t(`remi.handoff.${card.action}` as MessageKey)}</span>
      </Link>
    </div>
  );
}
