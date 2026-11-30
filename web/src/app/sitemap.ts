import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://auto-bookmark.vercel.app", changeFrequency: "monthly", priority: 1 },
    { url: "https://auto-bookmark.vercel.app/privacy", changeFrequency: "yearly", priority: 0.3 },
    { url: "https://auto-bookmark.vercel.app/terms", changeFrequency: "yearly", priority: 0.3 },
  ];
}
