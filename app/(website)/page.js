import HomePage from "./home";
import HomeMinimal from "./home-minimal";
import HomeAlt from "./home/alt/page";
import HomeLifestyle from "./home/lifestyle/page";
import HomeTwoCol from "./home/2-col/page";
import { getPaginatedHomeFeed, getSettings, getAllPosts } from "@/lib/sanity/client";
import { resolveOgImage, ogImages, twitterCard } from "@/lib/ogImage";

export const revalidate = 60;

export async function generateMetadata(props) {
  const searchParams = await props.searchParams;
  const pageParam = searchParams?.page;
  const page = parseInt(pageParam || "1", 10);
  const settings = await getSettings();
  const siteTitle = settings?.title || "Yassine El Ouazzani";
  const siteUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const description = settings?.description || "";
  const og = resolveOgImage(settings, siteUrl);

  if (page > 1) {
    const pagePaginationTitle = `Page ${page} | ${siteTitle}`;
    const pagePaginationDesc = `Page ${page} of ${siteTitle}.`;
    const pageCanonicalUrl = `${siteUrl}?page=${page}`;

    return {
      title: `Page ${page}`,
      description: pagePaginationDesc,
      alternates: {
        canonical: pageCanonicalUrl
      },
      openGraph: {
        title: pagePaginationTitle,
        description: pagePaginationDesc,
        url: pageCanonicalUrl,
        siteName: siteTitle,
        type: "website",
        images: ogImages(og, siteTitle)
      },
      twitter: {
        card: twitterCard(og),
        title: pagePaginationTitle,
        description: pagePaginationDesc,
        images: [og.url]
      }
    };
  }

  return {
    title: {
      absolute: `${siteTitle} | Blog`
    },
    description,
    alternates: {
      canonical: siteUrl
    },
    openGraph: {
      title: siteTitle,
      description,
      url: siteUrl,
      siteName: siteTitle,
      type: "website",
      images: ogImages(og, siteTitle)
    },
    twitter: {
      card: twitterCard(og),
      title: siteTitle,
      description,
      images: [og.url]
    }
  };
}

export default async function IndexPage(props) {
  const searchParams = await props.searchParams;
  const pageParam = searchParams?.page;
  const page = parseInt(pageParam || "1", 10);

  const settings = await getSettings();

  const layout =
    settings?.homepageLayout ||
    process.env.HOMEPAGE_LAYOUT ||
    "minimal";

  switch (layout) {
    case "alt":
      return <HomeAlt />;
    case "lifestyle":
      return <HomeLifestyle />;
    case "2-col":
      return <HomeTwoCol />;
    case "default": {
      const feed = await getPaginatedHomeFeed({ page });
      return (
        <HomePage
          title={settings?.title}
          heroes={feed.heroes}
          riverPosts={feed.riverPosts}
          currentPage={feed.currentPage}
          totalPages={feed.totalPages}
        />
      );
    }
    case "minimal":
    default: {
      const posts = await getAllPosts();
      return <HomeMinimal title={settings?.title} posts={posts} />;
    }
  }
}
