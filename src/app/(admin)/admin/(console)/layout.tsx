import type { ReactNode } from "react";
import { AdminGate } from "@/components/admin/session";
import { AdminShell } from "@/components/admin/shell";

export default function AdminConsoleLayout({ children }: { children: ReactNode }) {
  return <AdminGate><AdminShell>{children}</AdminShell></AdminGate>;
}
