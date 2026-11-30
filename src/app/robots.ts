import type { MetadataRoute } from "next";
import { robotsRules } from "@/lib/marketing-site";

export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
