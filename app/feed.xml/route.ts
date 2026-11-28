import { getRssFeedData, getSettings } from "@/lib/sanity/client";

export const revalidate = 3600;

function escapeXml(unsafe: string = ""): string {
  return unsafe.replace(/[<>&'"]/g, c => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}

export async function GET() {
  const [settings, posts] = await Promise.all([
    getSettings(),
    getRssFeedData()
  ]);

  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Blog";
  const siteDescription = settings?.description || "";

  const rssItems = posts
    .filter((post: any) => Boolean(post?.slug))
    .map((post: any) => {
      const pubDate = new Date(
        post.publishedAt || post._createdAt || Date.now()
      ).toUTCString();
      const link = `${baseUrl}/post/${post.slug}`;
      const escapedLink = escapeXml(link);
      const categoriesXml = (post.categories || [])
        .filter((c: any) => Boolean(c?.title))
        .map((c: any) => `<category>${escapeXml(c.title)}</category>`)
        .join("");

      return `
    <item>
      <title>${escapeXml(post.title || "Untitled")}</title>
      <link>${escapedLink}</link>
      <guid isPermaLink="true">${escapedLink}</guid>
      <description>${escapeXml(post.excerpt || "")}</description>
      <pubDate>${pubDate}</pubDate>
      ${post.author?.name ? `<dc:creator>${escapeXml(post.author.name)}</dc:creator>` : ""}
      ${categoriesXml}
    </item>`;
    })
    .join("");

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(siteTitle)}</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>${escapeXml(siteDescription)}</description>
    <atom:link href="${escapeXml(baseUrl)}/feed.xml" rel="self" type="application/rss+xml"/>
    ${rssItems}
  </channel>
</rss>`;

  return new Response(rss.trim(), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400"
    }
  });
}
