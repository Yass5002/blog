import { getAllAuthors, getSettings } from "@/lib/sanity/client";
import { defaultProfile } from "@/config/profile";
import { urlForImage } from "@/lib/sanity/image";
import { resolveOgImage, ogImages, twitterCard } from "@/lib/ogImage";
import About from "./about";

export async function generateMetadata() {
  const settings = await getSettings();
  const siteUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || defaultProfile.name;
  const og = resolveOgImage(settings, siteUrl);
  const description = defaultProfile.story[0];

  return {
    title: "About",
    description,
    alternates: {
      canonical: `${siteUrl}/about`
    },
    openGraph: {
      title: `About | ${siteTitle}`,
      description,
      url: `${siteUrl}/about`,
      siteName: siteTitle,
      type: "profile",
      images: ogImages(og, siteTitle)
    },
    twitter: {
      card: twitterCard(og),
      title: `About | ${siteTitle}`,
      description,
      images: [og.url]
    }
  };
}

export default async function AboutPage() {
  const [authors, settings] = await Promise.all([
    getAllAuthors(),
    getSettings()
  ]);

  const author = authors?.[0] || null;

  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  const authorName = author?.name || defaultProfile.name;
  const authorRole = author?.focus || defaultProfile.role || "Software Engineer";
  const authorDescription = author?.bio?.[0]?.children?.[0]?.text || defaultProfile.story[0];
  const sanityAvatarUrl = author?.image ? urlForImage(author.image)?.src : null;
  const fallbackAvatarUrl = defaultProfile.avatar.startsWith("http")
    ? defaultProfile.avatar
    : `${baseUrl}${defaultProfile.avatar}`;
  const avatarUrl = sanityAvatarUrl || fallbackAvatarUrl;

  const sameAsLinks = Array.from(
    new Set([
      ...defaultProfile.connect
        .map(c => c.url)
        .filter(url => url.startsWith("http")),
      "https://bio.yssn.tech/"
    ])
  );

  const profileSchema = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: `About ${authorName}`,
    url: `${baseUrl}/about`,
    mainEntity: {
      "@type": "Person",
      "@id": "https://yssn.tech/#person",
      name: authorName,
      jobTitle: authorRole,
      description: authorDescription,
      image: avatarUrl,
      sameAs: sameAsLinks
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(profileSchema) }}
      />
      <About author={author} settings={settings} />
    </>
  );
}

export const revalidate = 60;
