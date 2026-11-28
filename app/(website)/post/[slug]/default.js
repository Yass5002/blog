import Image from "next/image";
import Link from "next/link";
import Container from "@/components/container";
import { notFound } from "next/navigation";
import { PortableText } from "@/lib/sanity/plugins/portabletext";
import { urlForImage } from "@/lib/sanity/image";
import { parseISO, format } from "date-fns";

import CategoryLabel from "@/components/blog/category";
import AuthorCard from "@/components/blog/authorCard";
import AuthorAvatar from "@/components/author-avatar";
import PostList from "@/components/postlist";
import TableOfContents from "@/components/blog/table-of-contents";
import { extractHeadings } from "@/lib/extractHeadings";

export default function Post(props) {
  const { loading, post, settings } = props;

  const slug = post?.slug;

  if (!loading && !slug) {
    notFound();
  }

  const { headings } = extractHeadings(post?.body);
  const h2Headings = headings.filter(h => h.level === 2);
  const tocHeadings = h2Headings.length >= 2 ? h2Headings : headings;
  const hasToc = tocHeadings.length >= 2;

  const imageProps = post?.mainImage
    ? urlForImage(post?.mainImage)
    : null;

  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Blog";
  const logoUrl = urlForImage(settings?.logo)?.src;
  const articleUrl = `${baseUrl}/post/${post?.slug?.current || ""}`;

  // Categories are used as tags, not a hierarchy, so the breadcrumb is Home > Post.
  const breadcrumbElements = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: baseUrl
    },
    {
      "@type": "ListItem",
      position: 2,
      name: post?.title || "Post",
      item: articleUrl
    }
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${articleUrl}/#article`,
        headline: post?.title || "",
        description: post?.excerpt || "",
        ...(imageProps?.src ? { image: [imageProps.src] } : {}),
        datePublished: post?.publishedAt || post?._createdAt,
        dateModified: post?._updatedAt || post?.publishedAt || post?._createdAt,
        author: {
          "@type": "Person",
          name: post?.author?.name || siteTitle,
          url: post?.author?.slug?.current
            ? `${baseUrl}/author/${post.author.slug.current}`
            : `${baseUrl}/about`
        },
        publisher: {
          "@type": "Organization",
          name: siteTitle,
          url: baseUrl,
          ...(logoUrl
            ? {
                logo: {
                  "@type": "ImageObject",
                  url: logoUrl
                }
              }
            : {})
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": articleUrl
        }
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbElements
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Container className="pt-6 pb-8 lg:pt-8 lg:pb-12">
        <div
          className={
            hasToc
              ? "lg:grid lg:grid-cols-[minmax(0,48rem)_15rem] lg:justify-between lg:gap-10"
              : "mx-auto max-w-3xl"
          }>
          <article className="min-w-0 max-w-3xl">
            <header>
              <CategoryLabel categories={post.categories} nomargin />

              <h1 className="mt-3 text-pretty text-[1.75rem] font-bold leading-[1.18] tracking-tight text-gray-900 dark:text-white sm:text-[2rem] sm:leading-[1.15] lg:text-4xl lg:leading-[1.12]">
                {post.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] text-gray-500 dark:text-gray-400">
                {post.author && (
                  <div className="flex items-center gap-2">
                    <div className="relative h-7 w-7 shrink-0">
                      {post.author?.slug?.current ? (
                        <Link
                          href={`/author/${post.author.slug.current}`}
                          className="relative block h-full w-full"
                          aria-hidden="true"
                          tabIndex={-1}>
                          <AuthorAvatar size={28} />
                        </Link>
                      ) : (
                        <AuthorAvatar size={28} />
                      )}
                    </div>
                    {post.author?.slug?.current ? (
                      <Link
                        href={`/author/${post.author.slug.current}`}
                        className="font-medium text-gray-800 hover:text-blue-600 dark:text-gray-200 dark:hover:text-blue-400">
                        {post.author?.name}
                      </Link>
                    ) : (
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        {post.author?.name}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex basis-full items-center gap-x-2.5 sm:basis-auto">
                  {post.author && (
                    <span className="hidden sm:inline" aria-hidden="true">
                      ·
                    </span>
                  )}

                  {(post?.publishedAt || post?._createdAt) && (
                    <time dateTime={post?.publishedAt || post._createdAt}>
                      {format(
                        parseISO(post?.publishedAt || post._createdAt),
                        "MMMM d, yyyy"
                      )}
                    </time>
                  )}

                  {(post?.publishedAt || post?._createdAt) && (
                    <span aria-hidden="true">·</span>
                  )}

                  <span>
                    {typeof post.estReadingTime === "number"
                      ? Math.max(1, post.estReadingTime)
                      : 5}{" "}
                    min read
                  </span>
                </div>
              </div>
            </header>

            {imageProps?.src && (
              <figure className="my-6 lg:my-8">
                <div className="relative z-0 aspect-video overflow-hidden rounded-lg">
                  <Image
                    src={imageProps.src}
                    alt={post.mainImage?.alt || post.title || ""}
                    priority
                    fill
                    sizes="(max-width: 1024px) 100vw, 768px"
                    className="object-cover"
                  />
                </div>
                {post.mainImage?.caption && (
                  <figcaption className="mt-3 text-center text-sm italic text-gray-500 dark:text-gray-400">
                    {post.mainImage.caption}
                  </figcaption>
                )}
              </figure>
            )}

            <TableOfContents
              headings={tocHeadings}
              variant="mobile"
              breakpoint="lg"
            />
            <div className="prose max-w-none my-3 dark:prose-invert prose-a:text-blue-600">
              {post.body && <PortableText value={post.body} />}
            </div>
            <div className="mb-7 mt-7 flex justify-center">
              <Link
                href="/"
                className="bg-brand-secondary/20 rounded-full px-5 py-2 text-sm text-blue-600 dark:text-blue-500 ">
                ← View all posts
              </Link>
            </div>
            {post.author && <AuthorCard author={post.author} />}

            {post.related && post.related.length > 0 && (
              <div className="mt-14 border-t border-gray-100 pt-10 dark:border-gray-800">
                <h2 className="text-lg font-semibold tracking-tight text-gray-900 dark:text-white">
                  Related posts
                </h2>
                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {post.related.map(rel => (
                    <PostList
                      key={rel._id || rel.slug?.current || rel.slug}
                      post={rel}
                      aspect="square"
                    />
                  ))}
                </div>
              </div>
            )}
          </article>
          {hasToc && (
            <aside className="hidden lg:block">
              <TableOfContents
                headings={tocHeadings}
                variant="desktop"
                breakpoint="lg"
              />
            </aside>
          )}
        </div>
      </Container>
    </>
  );
}
