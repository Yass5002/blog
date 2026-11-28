import { MetadataRoute } from "next";
import { getSettings } from "@/lib/sanity/client";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const isPreview = process.env.VERCEL_ENV === "preview";

  if (isPreview) {
    return {
      rules: [
        {
          userAgent: "*",
          disallow: "/"
        }
      ]
    };
  }

  const settings = await getSettings();
  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/studio",
          "/studio/",
          "/api/",
          "/search",
          "/home/",
          "/post/minimal/",
          "/post/lifestyle/",
          "/post/sidebar/"
        ]
      }
    ],
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
