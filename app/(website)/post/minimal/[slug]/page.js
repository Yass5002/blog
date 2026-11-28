import Image from "next/image";
import Link from "next/link";
import Container from "@/components/container";
import { notFound } from "next/navigation";
import { draftMode } from "next/headers";
import { PortableText } from "@/lib/sanity/plugins/portabletext";
import { urlForImage } from "@/lib/sanity/image";
import { parseISO, format } from "date-fns";
import AuthorCard from "@/components/blog/authorCard";
import TableOfContents from "@/components/blog/table-of-contents";
import { extractHeadings } from "@/lib/extractHeadings";
import { getAllPostsSlugs, getPostBySlug } from "@/lib/sanity/client";

export const revalidate = 60;

export async function generateStaticParams() {
  return await getAllPostsSlugs();
}

export async function generateMetadata(props) {
  const params = await props.params;
  const isDraft = (await draftMode()).isEnabled;
  const post = await getPostBySlug(params.slug, isDraft);
  return {
    title: post?.title,
    robots: {
      index: false,
      follow: true
    }
  };
}

export default async function PostMinimalPage(props) {
  const params = await props.params;
  const isDraft = (await draftMode()).isEnabled;
  const post = await getPostBySlug(params.slug, isDraft);

  if (!post || !post.slug) {
    notFound();
  }

  const { headings } = extractHeadings(post.body);
  const hasToc = headings.length >= 2;

  const AuthorimageProps = post?.author?.image
    ? urlForImage(post.author.image)
    : null;

  return (
    <>
      <Container className="!p-0">
        <div className="mx-auto mt-10 max-w-screen-md px-5">
          <h1 className="text-brand-primary mb-3 mt-2 text-3xl font-semibold tracking-tight dark:text-white lg:text-5xl lg:leading-tight">
            {post.title}
          </h1>

          <div className="mt-8 flex space-x-3 text-gray-500">
            <div className="flex items-center gap-3">
              <div className="relative h-5 w-5 shrink-0">
                {AuthorimageProps?.src && post.author?.slug?.current && (
                  <Link
                    href={`/author/${post.author.slug.current}`}
                    className="relative block h-full w-full"
                    aria-hidden="true"
                    tabIndex={-1}>
                    <Image
                      src={AuthorimageProps.src}
                      alt=""
                      className="rounded-full object-cover"
                      fill
                      sizes="20px"
                    />
                  </Link>
                )}
              </div>
              <span className="truncate text-sm">
                <Link href={`/author/${post.author?.slug?.current || ""}`}>
                  {post?.author?.name}
                </Link>
              </span>
              <span className="text-xs text-gray-300 dark:text-gray-600">
                •
              </span>
              {(post?.publishedAt || post?._createdAt) && (
                <time
                  className="truncate text-sm"
                  dateTime={post?.publishedAt || post._createdAt}>
                  {format(
                    parseISO(post?.publishedAt || post._createdAt),
                    "MMMM d, yyyy"
                  )}
                </time>
              )}
            </div>
          </div>
        </div>
      </Container>

      <Container large={hasToc}>
        <div
          className={
            hasToc
              ? "xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,48rem)_minmax(0,1fr)] xl:gap-8"
              : undefined
          }>
          {hasToc && <div className="hidden xl:block" aria-hidden="true" />}
          <article className="mx-auto w-full max-w-screen-md">
            <TableOfContents headings={headings} variant="mobile" />
            <div className="prose mx-auto my-3 dark:prose-invert prose-a:text-blue-600">
              {post.body && <PortableText value={post.body} />}
            </div>
            <div className="mb-7 mt-7 flex justify-center">
              <Link
                href="/"
                className="bg-brand-secondary/20 rounded-full px-5 py-2 text-sm text-blue-600 dark:text-blue-500">
                ← View all posts
              </Link>
            </div>
            {post.author && <AuthorCard author={post.author} />}
          </article>
          {hasToc && (
            <aside className="hidden xl:block">
              <TableOfContents headings={headings} variant="desktop" />
            </aside>
          )}
        </div>
      </Container>
    </>
  );
}
