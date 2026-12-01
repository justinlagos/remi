/**
 * Account area (Remi Boost): Activity, transfer detail and receipts, recipients and the
 * notification centre. Copy is in src/messages/account.en.ts, styles in src/styles/account.css.
 *
 * For the shell: `useUnreadNotificationCount()` gives the bell its count (null until known) and
 * `unreadLabel(count)` its accessible name.
 */
export { CorridorRates, MonthSummary } from "./activity-overview";
export { copyText } from "./clipboard";
export { ConfirmDialog } from "./confirm-dialog";
export { CopyButton } from "./copy-button";
export { AccountIcon, KindMark, VerifiedMark } from "./icons";
export { NameCheckOutcome, useNameCheck, type CheckState } from "./name-check";
export { RecipientTags, accountLine, payoutLabel } from "./recipient-parts";
export { TransferRow } from "./transfer-row";
export { countUnread, refreshUnreadNotifications, setUnreadNotificationCount, unreadLabel, unreadNotificationCount, useUnreadNotificationCount } from "./unread";
