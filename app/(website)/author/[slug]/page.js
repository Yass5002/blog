import { notFound } from "next/navigation";
import Container from "@/components/container";
import PostList from "@/components/postlist";
import Image from "next/image";
import { urlForImage } from "@/lib/sanity/image";
import { resolveOgImage, ogImages, twitterCard } from "@/lib/ogImage";
import { PortableText } from "@/lib/sanity/plugins/portabletext";
import {
  getAllAuthorsSlugs,
  getAuthorBySlug,
  getAuthorPostsBySlug,
  getSettings
} from "@/lib/sanity/client";

export const revalidate = 60;

export async function generateStaticParams() {
  const authors = await getAllAuthorsSlugs();
  return authors.map(a => ({ slug: a.author }));
}

export async function generateMetadata(props) {
  const params = await props.params;
  const [author, settings] = await Promise.all([
    getAuthorBySlug(params.slug),
    getSettings()
  ]);
  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Blog";
  if (!author) {
    return {
      title: "Author not found",
      robots: { index: false, follow: false }
    };
  }
  const title = author.name;
  const bioText = typeof author?.bio === "string" ? author.bio : "";
  const description =
    bioText || `Articles by ${author?.name || params.slug} on ${siteTitle}.`;
  const url = `${baseUrl}/author/${params.slug}`;
  const og = resolveOgImage(settings, baseUrl, author?.image);

  return {
    title,
    description,
    alternates: {
      canonical: url
    },
    openGraph: {
      title: `${title} | ${siteTitle}`,
      description,
      url,
      siteName: siteTitle,
      type: "profile",
      images: ogImages(og, `${title} | ${siteTitle}`)
    },
    twitter: {
      card: twitterCard(og),
      title: `${title} | ${siteTitle}`,
      description,
      images: [og.url]
    }
  };
}

export default async function AuthorPage(props) {
  const params = await props.params;
  const [author, posts, settings] = await Promise.all([
    getAuthorBySlug(params.slug),
    getAuthorPostsBySlug(params.slug),
    getSettings()
  ]);

  if (!author) {
    notFound();
  }

  const authorImageProps = author?.image ? urlForImage(author.image) : null;
  const name = author.name;
  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Blog";
  const authorUrl = `${baseUrl}/author/${params.slug}`;

  const authorSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${authorUrl}/#profile`,
        url: authorUrl,
        name: `${name} | ${siteTitle}`,
        mainEntity: {
          "@type": "Person",
          "@id": `${authorUrl}/#person`,
          name: name,
          ...(author?.focus ? { jobTitle: author.focus } : {}),
          description:
            typeof author?.bio === "string"
              ? author.bio
              : `Author profile for ${name}.`,
          ...(authorImageProps?.src ? { image: authorImageProps.src } : {}),
          worksFor: {
            "@type": "Organization",
            name: siteTitle,
            url: baseUrl
          },
          sameAs: [authorUrl]
        }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: baseUrl
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Authors",
            item: `${baseUrl}/about`
          },
          {
            "@type": "ListItem",
            position: 3,
            name: name,
            item: authorUrl
          }
        ]
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(authorSchema) }}
      />
      <Container>
        <div className="flex flex-col items-center justify-center">
          {authorImageProps && (
            <div className="relative h-20 w-20 overflow-hidden rounded-full">
              <Image
                src={authorImageProps.src}
                alt={name}
                fill
                sizes="80px"
                className="object-cover"
              />
            </div>
          )}
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-brand-primary dark:text-white lg:text-3xl lg:leading-tight">
            {name}
          </h1>
          {(author?.focus || author?.location) && (
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              {author?.focus && (
                <span className="font-medium text-blue-600 dark:text-blue-400">
                  {author.focus}
                </span>
              )}
              {author?.focus && author?.location && <span>&bull;</span>}
              {author?.location && <span>{author.location}</span>}
            </div>
          )}
          {author?.bio && (
            <div className="mx-auto mt-2 flex max-w-xl flex-col px-5 text-center text-gray-500">
              {Array.isArray(author.bio) ? (
                <PortableText value={author.bio} />
              ) : (
                <p>{author.bio}</p>
              )}
            </div>
          )}
        </div>

        <div className="mt-16 grid gap-10 md:grid-cols-2 lg:gap-10 xl:grid-cols-3">
          {posts?.map(post => (
            <PostList key={post._id} post={post} aspect="square" />
          ))}
        </div>
      </Container>
    </>
  );
}
