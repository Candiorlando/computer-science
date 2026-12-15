import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/about", "/features", "/request-demo", "/login", "/directory", "/training", "/training/assessments", "/contact", "/accessibility", "/privacy", "/mission"];
  return pages.map((path) => ({
    url: `https://www.pathwayspro.app${path || "/"}`,
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.6,
  }));
}
