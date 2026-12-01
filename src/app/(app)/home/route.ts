/**
 * Remi, the conversational agent, is home now (docs/BOOST.md). /home stays as an HTTP redirect
 * (307, query kept) so old links and bookmarks still land somewhere useful, with or without
 * JavaScript, and client navigations follow it too.
 */
export function GET(request: Request): Response {
  const { search } = new URL(request.url);
  return new Response(null, { status: 307, headers: { Location: `/remi${search}`, "Cache-Control": "no-store" } });
}
