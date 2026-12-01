import type { ReactNode } from "react";
import { RemiScreen } from "@/components/remi/remi-screen";

/**
 * The Remi home for /remi, /remi/new and /remi/[threadId]. The screen lives in the layout so it
 * stays mounted while the user moves between conversations; the pages only name the route.
 */
export default function RemiLayout({ children }: { children: ReactNode }) {
  return <>{children}<RemiScreen /></>;
}
