import { Logo, LogoSymbol } from "@/components/logo";
import { INTRO_ELEMENT_ID, introScript, smoothScrollScript } from "./intro-script";

/**
 * The intro curtain: on the first landing-page visit of a session, the R symbol wipes in along
 * the 50 degree diagonal, the lockup settles, and the page is revealed by a diagonal mask.
 * About 1.2 seconds, never blocks input (pointer-events: none), skipped by any key, click,
 * touch, wheel or scroll, and never shown with reduced motion.
 *
 * Hidden by default in CSS. The inline script (intro-script.ts) runs before first paint and
 * sets data-state="play" when it should run, so there is no flash on later visits and nothing
 * depends on the JavaScript bundle. The hero still loads and paints underneath, so the intro
 * does not delay LCP, and the curtain is fixed, so it causes no layout shift.
 */
export function IntroCurtain() {
  return (
    <>
      {/* The script sets data-state on this element before hydration. */}
      <div id={INTRO_ELEMENT_ID} className="mkt-intro" aria-hidden="true" suppressHydrationWarning>
        <div className="mkt-intro__mark">
          <LogoSymbol decorative colour="lilac" size={120} className="mkt-intro__symbol" />
          <Logo colourway="reversed" height={48} className="mkt-intro__lockup" />
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: introScript() }} />
      {/* Every marketing page: smooth scrolling for in-page links, switched on after the first load. */}
      <script dangerouslySetInnerHTML={{ __html: smoothScrollScript() }} />
    </>
  );
}
