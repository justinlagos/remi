import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/marketing-site";

/** Public marketing pages only. The signed-in app is not listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries();
}
