import { LogoSymbol } from "@/components/logo";

/** Remi's mark beside its messages: the brand R on a Soft Lilac disc. Decorative; the speaker is named in text. */
export function RemiMark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`remi-mark remi-mark--${size}`} aria-hidden="true">
      <LogoSymbol size={size === "lg" ? 32 : 24} decorative />
    </span>
  );
}
