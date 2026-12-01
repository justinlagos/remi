import Link from "next/link";
import type { ReactNode } from "react";
import { AUTH_ROUTES } from "@/lib/marketing-site";
import { BrandIcon } from "./important-info";

/**
 * primary: Remi Violet, on light grounds. light: white, on photography and dark grounds.
 * glass: outlined, on photography and dark grounds. neutral: quiet, on light grounds.
 * lime: Signal Lime, only ever on Midnight.
 */
export type CtaVariant = "primary" | "light" | "glass" | "neutral" | "lime";

/** Two pill sizes: 48 px (md) and 56 px (lg). */
type Props = { href: string; children: ReactNode; variant?: CtaVariant; size?: "md" | "lg"; arrow?: boolean; className?: string };

const AUTH_HREFS: string[] = Object.values(AUTH_ROUTES);

/** The arrow after a label; it nudges forward on hover and holds still with reduced motion. */
export function LinkArrow() {
  return <span className="mkt-arrow"><BrandIcon name="arrow" /></span>;
}

/**
 * A link styled as a pill button (marketing button system in marketing.css): it scales down a
 * touch while pressed, and an arrow, when it has one, nudges forward on hover.
 * Links to the auth screens do not prefetch, because those routes are built on another branch.
 */
export function CtaLink({ href, children, variant = "primary", size = "md", arrow = false, className }: Props) {
  const classes = ["mkt-btn", `mkt-btn--${variant}`, size === "lg" && "mkt-btn--lg", className].filter(Boolean).join(" ");
  return (
    <Link href={href} className={classes} prefetch={AUTH_HREFS.includes(href) ? false : undefined}>
      {children}{arrow && <LinkArrow />}
    </Link>
  );
}

/**
 * A text label with the arrow held to its last word, so a label that wraps never leaves the
 * arrow alone on the next line.
 */
function ArrowLabel({ children }: { children: ReactNode }) {
  if (typeof children !== "string") return <>{children}<LinkArrow /></>;
  const split = children.trimEnd().lastIndexOf(" ");
  const head = split > 0 ? children.slice(0, split + 1) : "";
  const tail = split > 0 ? children.slice(split + 1).trimEnd() : children.trimEnd();
  return <>{head}<span className="mkt-link__tail">{tail}<LinkArrow /></span></>;
}

/** A plain text link, optionally with the arrow. Same prefetch rule as CtaLink. */
export function TextLink({ href, children, className = "mkt-link", arrow = false }: { href: string; children: ReactNode; className?: string; arrow?: boolean }) {
  return (
    <Link href={href} className={arrow ? `${className} mkt-link--arrow` : className} prefetch={AUTH_HREFS.includes(href) ? false : undefined}>
      {arrow ? <ArrowLabel>{children}</ArrowLabel> : children}
    </Link>
  );
}
