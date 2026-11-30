import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SessionProvider } from "@/components/session";
import "@fontsource-variable/inter";
import "@/styles/tokens.css";
import "@/styles/base.css";

export const metadata: Metadata = { title: "Remi", description: "Remi web app" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body><SessionProvider>{children}</SessionProvider></body>
    </html>
  );
}
