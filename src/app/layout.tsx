import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/primitives/motion";
import { ToastProvider } from "@/components/primitives/toast";
import { TooltipProvider } from "@/components/primitives/tooltip";
import { SessionProvider } from "@/components/session";
import { appFont, appFontExtended } from "./fonts";
import "@/styles/tokens.css";
import "@/styles/primitives.css";
import "@/styles/base.css";
import "@/styles/pay.css";
import "@/styles/remi.css";
import "@/styles/onboarding.css";
import "@/styles/account.css";
import "@/styles/profile.css";
import "@/styles/admin.css";

// Phones must not turn names, emails or numbers into links: an account number is not a phone number.
export const metadata: Metadata = { title: "Remi", description: "Remi web app", formatDetection: { telephone: false, email: false, address: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${appFont.variable} ${appFontExtended.variable}`}>
      <body>
        <MotionProvider>
          <TooltipProvider>
            <ToastProvider>
              <SessionProvider>{children}</SessionProvider>
            </ToastProvider>
          </TooltipProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
