import Image from "next/image";
import Link from "next/link";
import { cx } from "@/utils/all";
import { urlForImage } from "@/lib/sanity/image";
import { parseISO, format } from "date-fns";
import { PhotoIcon } from "@heroicons/react/24/outline";
import CategoryLabel from "@/components/blog/category";
import AuthorAvatar from "@/components/author-avatar";

export default function PostAlt({
  post,
  aspect = "landscape",
  preloadImage,
  featured = false
}) {
  const imageProps = post?.mainImage
    ? urlForImage(post.mainImage)
    : null;
  const postDate = post?.publishedAt || post?._createdAt;
  const postSlug = post?.slug?.current;
  const postHref = postSlug ? `/post/${postSlug}` : "#";
  const authorSlug = post?.author?.slug?.current;

  return (
    <article
      className={cx(
        "group grid gap-6 content-start",
        featured && "lg:grid-cols-2 lg:gap-10 items-center"
      )}>
      <div
        className={cx(
          "relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800 transition-all",
          aspect === "landscape" ? "aspect-video" : "aspect-square"
        )}>
        <Link href={postHref} className="relative block h-full w-full">
          {imageProps ? (
            <Image
              src={imageProps.src}
              {...(post.mainImage?.blurDataURL && {
                placeholder: "blur",
                blurDataURL: post.mainImage.blurDataURL
              })}
              alt={post.mainImage?.alt || post.title || ""}
              priority={preloadImage ? true : false}
              className="object-cover transition-all duration-300 group-hover:scale-105"
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 45vw"
            />
          ) : (
            <span className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 text-gray-200">
              <PhotoIcon />
            </span>
          )}
        </Link>
      </div>

      <div
        className={cx(
          "flex flex-col justify-center",
          !featured && "lg:mt-4"
        )}>
        {post.categories && post.categories.length > 0 && (
          <div className="mb-2">
            <CategoryLabel
              categories={post.categories}
              nomargin={true}
            />
          </div>
        )}

        <h2
          className={cx(
            "font-semibold tracking-tight leading-snug line-clamp-2 text-brand-primary dark:text-white",
            featured ? "text-xl lg:text-2xl" : "text-lg lg:text-xl"
          )}>
          <Link href={postHref}>
            <span
              className="bg-gradient-to-r from-green-200 to-green-100 bg-[length:0px_10px] bg-left-bottom
      bg-no-repeat
      transition-[background-size]
      duration-500
      hover:bg-[length:100%_3px]
      group-hover:bg-[length:100%_10px]
      dark:from-purple-800 dark:to-purple-900">
              {post.title}
            </span>
          </Link>
        </h2>

        {post.excerpt && (
          <p className="mt-3 line-clamp-2 lg:line-clamp-3 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
            <Link href={postHref}>
              {post.excerpt}
            </Link>
          </p>
        )}

        <div className="mt-4 flex items-center space-x-3 text-[13px] text-gray-500 dark:text-gray-400">
          {post.author &&
            (authorSlug ? (
              <Link
                href={`/author/${authorSlug}`}
                className="inline-flex items-center gap-2 hover:text-gray-800 dark:hover:text-gray-200">
                <div className="relative h-6 w-6 flex-shrink-0">
                  <AuthorAvatar size={24} />
                </div>
                <span className="truncate font-medium">
                  {post.author.name}
                </span>
              </Link>
            ) : (
              <div className="inline-flex items-center gap-2">
                <div className="relative h-6 w-6 flex-shrink-0">
                  <AuthorAvatar size={24} />
                </div>
                <span className="truncate font-medium">
                  {post.author.name}
                </span>
              </div>
            ))}

          {post.author && postDate && (
            <span className="text-xs text-gray-300 dark:text-gray-600">
              &bull;
            </span>
          )}

          {postDate && (
            <time
              className="truncate"
              dateTime={postDate}>
              {format(parseISO(postDate), "MMMM d, yyyy")}
            </time>
          )}
        </div>
      </div>
    </article>
  );
}
