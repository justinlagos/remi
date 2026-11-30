import Link from "next/link";
import type { ReactNode } from "react";
import { AUTH_ROUTES } from "@/lib/marketing-site";

/**
 * primary: Remi Violet, on light grounds. light: white, on photography and dark grounds.
 * glass: outlined, on photography and dark grounds. neutral: quiet, on light grounds.
 * lime: Signal Lime, only ever on Midnight.
 */
export type CtaVariant = "primary" | "light" | "glass" | "neutral" | "lime";

type Props = { href: string; children: ReactNode; variant?: CtaVariant; size?: "sm" | "md" | "lg"; className?: string };

const AUTH_HREFS: string[] = Object.values(AUTH_ROUTES);

/**
 * A link styled as a pill button (marketing button system in marketing.css).
 * Links to the auth screens do not prefetch, because those routes are built on another branch.
 */
export function CtaLink({ href, children, variant = "primary", size = "md", className }: Props) {
  const classes = ["mkt-btn", `mkt-btn--${variant}`, size !== "md" && `mkt-btn--${size}`, className].filter(Boolean).join(" ");
  return <Link href={href} className={classes} prefetch={AUTH_HREFS.includes(href) ? false : undefined}>{children}</Link>;
}

/** A plain text link. Same prefetch rule as CtaLink. */
export function TextLink({ href, children, className = "mkt-link" }: { href: string; children: ReactNode; className?: string }) {
  return <Link href={href} className={className} prefetch={AUTH_HREFS.includes(href) ? false : undefined}>{children}</Link>;
}
