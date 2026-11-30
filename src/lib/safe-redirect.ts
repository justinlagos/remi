/**
 * Where to send someone after sign-in. The `next` value comes from the URL, so anyone
 * can put anything in it. Only a path on this site is accepted; everything else is
 * dropped and the caller falls back to the default page.
 */
export const DEFAULT_AFTER_LOGIN = "/home";

const AUTH_PATHS = ["/login", "/register"];
const PLACEHOLDER_ORIGIN = "http://remi.invalid";

/** Returns a same-site relative path (with query and hash) or null if `next` is not safe. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  // Must be a relative path: one leading slash, not "//" or "/\" (both mean another host).
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  // Browsers treat "\" as "/" and strip tabs and line breaks, so reject them anywhere.
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return null;
  let url: URL;
  try {
    url = new URL(next, PLACEHOLDER_ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== PLACEHOLDER_ORIGIN) return null;
  // Going back to an auth screen after signing in would loop.
  if (AUTH_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(path + "/"))) return null;
  // Dot segments can collapse into a leading "//" ("/.//host"), so check the result too.
  const path = url.pathname + url.search + url.hash;
  return path.startsWith("//") ? null : path;
}

/** The page to open after sign-in for a given `next` value. */
export function afterLoginPath(next: string | null | undefined): string {
  return safeNextPath(next) ?? DEFAULT_AFTER_LOGIN;
}

/** The login URL that returns to `path` afterwards. */
export function loginPath(path?: string | null): string {
  const next = safeNextPath(path);
  return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
}
