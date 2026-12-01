import { redirect } from "next/navigation";

/**
 * Remi, the conversational agent, is home now (docs/BOOST.md). /home stays as a redirect so
 * old links and bookmarks still land somewhere useful.
 */
export default function HomePage(): never {
  redirect("/remi");
}
