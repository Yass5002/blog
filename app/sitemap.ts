import { MetadataRoute } from "next";
import { getSettings, getSitemapData } from "@/lib/sanity/client";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, { posts, categories, authors }] = await Promise.all([
    getSettings(),
    getSitemapData()
  ]);

  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8
    }
  ];

  const postRoutes: MetadataRoute.Sitemap = posts
    .filter((p: any) => Boolean(p?.slug))
    .map((p: any) => ({
      url: `${baseUrl}/post/${p.slug}`,
      lastModified: p.lastModified ? new Date(p.lastModified) : new Date(),
      changeFrequency: "weekly",
      priority: 0.9
    }));

  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c: any) => Boolean(c?.slug))
    .map((c: any) => ({
      url: `${baseUrl}/category/${c.slug}`,
      lastModified: c.lastModified ? new Date(c.lastModified) : new Date(),
      changeFrequency: "weekly",
      priority: 0.7
    }));

  const authorRoutes: MetadataRoute.Sitemap = authors
    .filter((a: any) => Boolean(a?.slug))
    .map((a: any) => ({
      url: `${baseUrl}/author/${a.slug}`,
      lastModified: a.lastModified ? new Date(a.lastModified) : new Date(),
      changeFrequency: "monthly",
      priority: 0.6
    }));

  return [...staticRoutes, ...postRoutes, ...categoryRoutes, ...authorRoutes];
}
