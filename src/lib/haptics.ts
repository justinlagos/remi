/**
 * A light tap of the phone's vibration for the two moments that matter most in a payment: it went
 * through, or the PIN was wrong. Only where the browser supports it (Android), never with reduced
 * motion, and only ever after the person's own action (browsers ignore it otherwise).
 */
const PATTERNS: Record<"success" | "error", number | number[]> = { success: 14, error: [24, 48, 24] };

export function haptic(kind: keyof typeof PATTERNS): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { navigator.vibrate(PATTERNS[kind]); } catch { /* not allowed here: nothing to do */ }
}
