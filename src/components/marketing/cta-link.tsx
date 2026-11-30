import Link from "next/link";
import type { ReactNode } from "react";
import { AUTH_ROUTES } from "@/lib/marketing-site";

type Props = { href: string; children: ReactNode; variant?: "primary" | "secondary" | "neutral"; size?: "sm" | "md"; className?: string };

const AUTH_HREFS: string[] = Object.values(AUTH_ROUTES);

/**
 * A link styled as a button, using the app's existing button classes.
 * Links to the auth screens do not prefetch, because those routes are built on another branch.
 */
export function CtaLink({ href, children, variant = "primary", size = "md", className }: Props) {
  const classes = ["btn", `btn--${variant}`, size === "sm" && "btn--sm", className].filter(Boolean).join(" ");
  return <Link href={href} className={classes} prefetch={AUTH_HREFS.includes(href) ? false : undefined}>{children}</Link>;
}

/** A plain text link. Same prefetch rule as CtaLink. */
export function TextLink({ href, children, className = "mkt-link" }: { href: string; children: ReactNode; className?: string }) {
  return <Link href={href} className={className} prefetch={AUTH_HREFS.includes(href) ? false : undefined}>{children}</Link>;
}
