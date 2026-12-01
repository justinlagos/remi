/**
 * Shared pay components (Remi Boost): the classic send flow and Remi's cards both use them.
 * Copy is in src/messages/pay.en.ts, styles in src/styles/pay.css.
 */
export { ConfirmSheet, type ConfirmSheetProps } from "./confirm-sheet";
export { PaymentMethodPicker } from "./payment-method-picker";
export { PaymentSlip, destinationText, rateText, type PaymentSlipProps } from "./payment-slip";
export { PinPad, pinAnnouncement, pinKey } from "./pin-pad";
export { SimulatedBadge } from "./simulated-badge";
export { TransferTimeline, type TransferTimelineProps } from "./transfer-timeline";
export { clock, useCountdown, useSeconds } from "./use-countdown";
