import { describe, expect, it } from "vitest";
import { brandEn, fill } from "./brand.en";

/** Every string in the copy, with its path, for example "voice.micro.3.use". */
function strings(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => strings(item, `${path}.${index}`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => strings(item, path ? `${path}.${key}` : key));
  return [];
}

const all = strings(brandEn);

/**
 * Wording the compliance research rules out for customer-facing copy (docs/COMPLIANCE-UX.md).
 * The page names these words in its rules, so the check covers the copy it recommends
 * shipping (every `use` string) and the brand line, not the rules that quote them.
 */
const BANNED: RegExp[] = [
  /\bfree\b/i, /\bno fees?\b/i, /\bzero (cost|fee)/i, /\bfee-free\b/i, /\bcheapest\b/i,
  /\binstant(ly)?\b/i, /\bbest\b/i, /\bfastest\b/i, /\bmid-market\b/i, /\breal (exchange )?rate\b/i,
  /\bbank account\b/i, /\bbank-beating\b/i, /\b100%/, /\bsafe\b/i, /\bauthori[sz]ed\b/i, /\bFSCS\b/,
];

describe("brand copy", () => {
  it("uses no em dashes or en dashes", () => {
    expect(all.filter(([, text]) => /[–—]/.test(text)).map(([path]) => path)).toEqual([]);
  });

  it("recommends no banned claims", () => {
    const shipped = all.filter(([path]) => /\.use$/.test(path) || path === "brandLine" || path.startsWith("applications."));
    expect(shipped.length).toBeGreaterThan(20);
    const offenders = shipped.flatMap(([path, text]) => BANNED.filter((pattern) => pattern.test(text)).map((pattern) => `${path}: ${pattern}`));
    expect(offenders).toEqual([]);
  });

  it("only says guarantee to deny one, outside the examples of what to avoid", () => {
    const uses = all.filter(([path, text]) => /guarantee/i.test(text) && !/\.avoid$/.test(path) && !/\.word$/.test(path));
    expect(uses.length).toBeGreaterThan(0);
    for (const [path, text] of uses) expect(text, path).toMatch(/not a guarantee|say something is not a guarantee/);
  });

  it("keeps version 02's brand line and status label", () => {
    expect(brandEn.brandLine).toBe("Money in motion.");
    expect(brandEn.status).toBe("Brand standards, version 03 (elevated draft for approval)");
    expect(brandEn.source).toContain("version 02, November 2026");
    expect(brandEn.statusParts.join(" ")).toBe(brandEn.status);
  });

  it("uses sentence case for chapter names", () => {
    for (const { name } of Object.values(brandEn.chapters)) expect(name.slice(1), name).toBe(name.slice(1).toLowerCase());
  });
});

describe("fill", () => {
  it("replaces every placeholder", () => expect(fill("{a} and {a}, {b}", { a: 1, b: "x" })).toBe("1 and 1, x"));
});
