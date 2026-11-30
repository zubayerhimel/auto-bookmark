import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://auto-bookmark.zh0.dev", changeFrequency: "monthly", priority: 1 },
    { url: "https://auto-bookmark.zh0.dev/privacy", changeFrequency: "yearly", priority: 0.3 },
    { url: "https://auto-bookmark.zh0.dev/terms", changeFrequency: "yearly", priority: 0.3 },
  ];
}
