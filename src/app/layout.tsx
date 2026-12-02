import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/primitives/motion";
import { ToastProvider } from "@/components/primitives/toast";
import { TooltipProvider } from "@/components/primitives/tooltip";
import { SessionProvider } from "@/components/session";
import { SiteAnalytics } from "@/components/site-analytics";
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

// Visits are counted on the live site only: previews, local runs and tests are not visits.
// Vercel sets VERCEL_ENV when it builds a deployment.
const countVisits = process.env.VERCEL_ENV === "production";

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
        {countVisits && <SiteAnalytics />}
      </body>
    </html>
  );
}
