import type { ReactNode } from "react";
import { SessionGate } from "@/components/session";

export default function FlowLayout({ children }: { children: ReactNode }) {
  return <SessionGate><div className="flow">{children}</div></SessionGate>;
}
