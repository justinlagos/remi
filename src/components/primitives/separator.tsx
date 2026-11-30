import { Separator as SeparatorPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cx } from "./use-open-state";

/** A divider. Decorative by default, so screen readers skip it. */
export function Separator({ className, decorative = true, orientation = "horizontal", ...props }: ComponentProps<typeof SeparatorPrimitive.Root>) {
  return <SeparatorPrimitive.Root data-slot="separator" decorative={decorative} orientation={orientation} className={cx("separator", className)} {...props} />;
}
