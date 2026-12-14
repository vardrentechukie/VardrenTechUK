import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.VARDREN_MARKETING_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return ["", "/platform", "/security", "/contact"].map((path) => ({ url: base + path, changeFrequency: "monthly", priority: path === "" ? 1 : 0.7 }));
}
