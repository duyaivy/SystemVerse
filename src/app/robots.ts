import type { MetadataRoute } from "next";
import { getSiteUrlOrigin } from "@/lib/siteConfig";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrlOrigin();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/signin", "/settings", "/shared/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
