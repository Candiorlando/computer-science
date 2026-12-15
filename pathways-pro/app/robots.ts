import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/case", "/dashboard", "/caseload", "/ipe", "/api", "/portal"],
    },
    sitemap: "https://www.pathwayspro.app/sitemap.xml",
  };
}
