import type { AppNotification } from "@/lib/api";
import { t } from "@/messages/en";
import { Icon } from "@/components/ui";

/** Line icons drawn for these screens, in the same 24 px grid and stroke as `Icon`. */
const PATHS = {
  identity: "M3.5 6.5A1.5 1.5 0 015 5h14a1.5 1.5 0 011.5 1.5v11A1.5 1.5 0 0119 19H5a1.5 1.5 0 01-1.5-1.5zM9 12a2 2 0 100-4 2 2 0 000 4zM6 16a3 3 0 016 0M14 10h4M14 14h3",
  verified: "M12 3a9 9 0 100 18 9 9 0 000-18zM8 12.5l2.75 2.75L16 9.5",
  print: "M7 9V4h10v5M7 17H5.5A1.5 1.5 0 014 15.5v-5A1.5 1.5 0 015.5 9h13a1.5 1.5 0 011.5 1.5v5a1.5 1.5 0 01-1.5 1.5H17M7 14h10v6H7z",
  share: "M12 15V4M8 8l4-4 4 4M5 13v6.5A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5V13",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  bell: "M6 16.5V11a6 6 0 0112 0v5.5l1.5 2H4.5zM10 20.5a2 2 0 004 0",
} as const;

export function AccountIcon({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Each kind has its own shape: an arrow for a transfer, a lock for security, a card for identity. */
export function KindMark({ kind }: { kind: AppNotification["kind"] }) {
  return (
    <span className="acct-kind" data-kind={kind}>
      {kind === "TRANSFER" ? <Icon name="out" /> : kind === "SECURITY" ? <Icon name="lock" /> : <AccountIcon name="identity" />}
      <span className="sr-only">{t(`account.notifications.kind.${kind}`)}</span>
    </span>
  );
}

/** The name on the account was checked and matched: a tick in a circle with its words. */
export function VerifiedMark({ compact }: { compact?: boolean }) {
  return (
    <span className={compact ? "acct-verified acct-verified--compact" : "acct-verified"}>
      <AccountIcon name="verified" size={16} />
      <span className={compact ? "sr-only" : undefined}>{t("account.recipients.verified")}</span>
    </span>
  );
}
