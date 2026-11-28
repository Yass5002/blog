import PostPage from "./default";
import { draftMode } from "next/headers";

import { getAllPostsSlugs, getPostBySlug, getSettings } from "@/lib/sanity/client";
import { resolveOgImage, ogImages, twitterCard } from "@/lib/ogImage";

export async function generateStaticParams() {
  return await getAllPostsSlugs();
}

export async function generateMetadata(props) {
  const params = await props.params;
  const isDraft = (await draftMode()).isEnabled;
  const [post, settings] = await Promise.all([
    getPostBySlug(params.slug, isDraft),
    getSettings()
  ]);

  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Yassine El Ouazzani";

  if (!post || !post.title) {
    return {
      title: "Post not found",
      robots: { index: false, follow: false }
    };
  }

  const postUrl = `${baseUrl}/post/${post.slug?.current || params.slug}`;
  const og = resolveOgImage(settings, baseUrl, post.mainImage);
  const clamp = (s, max) =>
    s && s.length > max ? s.slice(0, max - 1).trimEnd() + "\u2026" : s;
  const desc = clamp(post.excerpt, 155) || "";

  return {
    title: post.title,
    description: desc,
    alternates: {
      canonical: postUrl
    },
    openGraph: {
      title: post.title,
      description: desc,
      url: postUrl,
      siteName: siteTitle,
      type: "article",
      publishedTime: post.publishedAt || post._createdAt,
      modifiedTime: post._updatedAt || post.publishedAt || post._createdAt,
      authors: post.author?.name ? [post.author.name] : [siteTitle],
      tags: (post.categories || []).map(c => c?.title).filter(Boolean),
      images: ogImages(og, post.mainImage?.alt || post.title)
    },
    twitter: {
      card: twitterCard(og),
      title: post.title,
      description: desc,
      images: [og.url]
    }
  };
}

export default async function PostDefault(props) {
  const params = await props.params;
  const isDraft = (await draftMode()).isEnabled;
  const [post, settings] = await Promise.all([
    getPostBySlug(params.slug, isDraft),
    getSettings()
  ]);
  return <PostPage post={post} settings={settings} isDraft={isDraft} />;
}

export const revalidate = 60;
