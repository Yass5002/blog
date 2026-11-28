import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { draftMode } from "next/headers";
import { PortableText } from "@/lib/sanity/plugins/portabletext";
import { urlForImage } from "@/lib/sanity/image";
import { parseISO, format } from "date-fns";
import CategoryLabel from "@/components/blog/category";
import AuthorCard from "@/components/blog/authorCard";
import Sidebar from "@/components/sidebar";
import {
  getAllPostsSlugs,
  getPostBySlug,
  getTopCategories
} from "@/lib/sanity/client";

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

export default async function PostSidebarPage(props) {
  const params = await props.params;
  const isDraft = (await draftMode()).isEnabled;
  const [post, categories] = await Promise.all([
    getPostBySlug(params.slug, isDraft),
    getTopCategories()
  ]);

  if (!post || !post.slug) {
    notFound();
  }

  const imageProps = post?.mainImage ? urlForImage(post.mainImage) : null;
  const AuthorimageProps = post?.author?.image
    ? urlForImage(post.author.image)
    : null;

  return (
    <>
      <div className="relative z-0 flex min-h-[calc(100vh-30vh)] items-center">
        <div className="absolute -z-10 h-full w-full before:absolute before:z-10 before:h-full before:w-full before:bg-black/30">
          {imageProps?.src && (
            <Image
              src={imageProps.src}
              alt={post.mainImage?.alt || post.title || ""}
              fill
              priority
              className="object-cover"
              sizes="100vw"
            />
          )}
        </div>
        <div className="mx-auto max-w-screen-lg px-5 py-20 text-center">
          <div className="flex justify-center">
            <CategoryLabel categories={post.categories} />
          </div>

          <h1 className="text-brand-primary mb-3 mt-2 text-3xl font-semibold tracking-tight text-white lg:text-5xl lg:leading-tight">
            {post.title}
          </h1>

          <div className="mt-8 flex justify-center space-x-3 text-gray-500">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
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
                <p className="text-gray-100">
                  <Link href={`/author/${post.author?.slug?.current || ""}`}>
                    {post?.author?.name}
                  </Link>
                  <span className="hidden pl-2 md:inline">·</span>
                </p>
              </div>
              <div>
                <div className="flex space-x-2 text-sm md:flex-row md:items-center">
                  {(post?.publishedAt || post?._createdAt) && (
                    <time
                      className="text-gray-100"
                      dateTime={post?.publishedAt || post._createdAt}>
                      {format(
                        parseISO(post?.publishedAt || post._createdAt),
                        "MMMM d, yyyy"
                      )}
                    </time>
                  )}
                  <span className="text-gray-100">
                    · {post.estReadingTime || "5"} min read
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-14 flex max-w-screen-xl flex-col gap-5 px-5 md:flex-row">
        <article className="flex-1">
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

        <aside className="sticky top-0 w-full self-start md:w-96">
          <Sidebar
            related={post.related}
            categories={categories}
            pathPrefix="sidebar"
          />
        </aside>
      </div>
    </>
  );
}
