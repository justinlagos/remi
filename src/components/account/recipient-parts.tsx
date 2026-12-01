import type { Recipient } from "@/lib/api";
import { t } from "@/messages/en";
import { VerifiedMark } from "./icons";

/** "Sample Bank ending 4821 · NGN": the bank or network, the masked account and the currency. */
export function accountLine(recipient: Pick<Recipient, "bankName" | "accountEnding" | "currency">): string {
  return `${recipient.bankName} ${t("recipients.ending", { ending: recipient.accountEnding })} · ${recipient.currency}`;
}

export const payoutLabel = (recipient: Pick<Recipient, "payoutType">) => t(`pay.payout.${recipient.payoutType}`);

/** The tags under a recipient's name: how they receive money, the nickname and the name check. */
export function RecipientTags({ recipient }: { recipient: Recipient }) {
  return (
    <span className="acct-tags">
      <span className="acct-tag" data-payout={recipient.payoutType}>{payoutLabel(recipient)}</span>
      {recipient.nickname && <span className="acct-tag acct-tag--nickname">{recipient.nickname}</span>}
      {recipient.verifiedName && <VerifiedMark />}
    </span>
  );
}
