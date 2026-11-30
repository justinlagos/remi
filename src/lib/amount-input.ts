/**
 * Text helpers for the amount field. They only change how a figure is written: they never round,
 * convert or calculate (the backend does that, decision 6).
 */

const PLAIN_AMOUNT = /^\d*\.?\d{0,2}$/;

/**
 * Adds thousands separators to the whole-number part of an amount, such as "198500.00" to
 * "198,500.00" or "1500" to "1,500". The decimals are left exactly as given. Text that is not an
 * amount (for example a half-typed "1,0") comes back unchanged.
 */
export function groupAmount(text: string): string {
  const match = /^(\d+)(\.\d*)?$/.exec(text.replace(/,/g, ""));
  if (!match) return text;
  const [, whole, fraction = ""] = match;
  return whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + fraction;
}

/**
 * Reads what someone typed or pasted into a plain amount with at most two decimals, or null if it
 * is not one (the keystroke is then refused).
 *
 * - With a point, commas are thousands separators: "1,250.50" is 1250.50.
 * - A single comma followed by up to two digits is a decimal comma: "12,5" is 12.5.
 * - Otherwise commas are thousands separators wherever they are, so a grouped figure can be
 *   edited as it reads ("1,500" with a 0 added is "1,5000", which is 15000).
 */
export function parseAmountInput(text: string): string | null {
  let value = text.replace(/\s/g, "");
  if (/^\d*,\d{0,2}$/.test(value)) value = value.replace(",", ".");
  else value = value.replace(/,/g, "");
  return PLAIN_AMOUNT.test(value) ? value : null;
}
