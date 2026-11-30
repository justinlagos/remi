/**
 * The boot script for the intro curtain (intro.tsx). It runs inline, before the page paints and
 * before React loads, so the curtain never flashes on a repeat visit and needs nothing from the
 * bundle to finish. The curtain itself is CSS: this script only sets its data-state.
 *
 * - Plays on the landing page only, once per browser session (sessionStorage, in try/catch: if
 *   storage is blocked the intro does not play, because we could not stop it repeating).
 * - Never with prefers-reduced-motion: reduce.
 * - Any key, click, touch, wheel or scroll skips it. It never captures input: the curtain has
 *   pointer-events: none, so the click that skips it also lands on the page.
 * - Ends by itself after the intro duration even if nothing else on the page runs.
 */

export const INTRO_ELEMENT_ID = "mkt-intro";
export const INTRO_STORAGE_KEY = "remi.mkt.intro";
/** Matches --mkt-intro-duration plus one frame of slack. */
export const INTRO_DURATION_MS = 1200;
export const INTRO_SKIP_MS = 200;
export const INTRO_SKIP_EVENTS = ["keydown", "pointerdown", "wheel", "touchstart", "scroll"] as const;

export function introScript(): string {
  const config = JSON.stringify({
    id: INTRO_ELEMENT_ID, key: INTRO_STORAGE_KEY, end: INTRO_DURATION_MS + 60, skip: INTRO_SKIP_MS, events: INTRO_SKIP_EVENTS,
  });
  // Plain ES5 on purpose: it is not compiled and must parse anywhere.
  return `(function(c){
var el=document.getElementById(c.id);if(!el)return;
if(window.location.pathname!=="/")return;
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
try{if(window.sessionStorage.getItem(c.key))return;window.sessionStorage.setItem(c.key,"1");}catch(e){return;}
el.setAttribute("data-state","play");
var timer=0;
function off(){for(var i=0;i<c.events.length;i++)window.removeEventListener(c.events[i],skip,true);}
function done(){off();el.setAttribute("data-state","done");}
function skip(){if(el.getAttribute("data-state")!=="play")return;off();window.clearTimeout(timer);el.setAttribute("data-state","skip");window.setTimeout(done,c.skip);}
for(var i=0;i<c.events.length;i++)window.addEventListener(c.events[i],skip,{capture:true,passive:true});
timer=window.setTimeout(done,c.end);
})(${config});`;
}

/**
 * Smooth scrolling for in-page links only. Set on <html> once the page has loaded, so a direct
 * load of an address with a hash (a shared link to /help#topic-sending) lands at once instead of
 * gliding there, and every later anchor jump glides. marketing.css reads the attribute, and only
 * when motion is welcome.
 */
export const SMOOTH_ATTRIBUTE = "data-mkt-smooth";

export function smoothScrollScript(): string {
  // Plain ES5 on purpose, as above.
  return `(function(a){
var d=document.documentElement;
function on(){window.setTimeout(function(){d.setAttribute(a,"");},0);}
if(document.readyState==="complete")on();else window.addEventListener("load",on,{once:true});
})(${JSON.stringify(SMOOTH_ATTRIBUTE)});`;
}
