import { notFound } from "next/navigation";
import Container from "@/components/container";
import PostList from "@/components/postlist";
import {
  getAllCategories,
  getCategoryBySlug,
  getPostsByCategory,
  getSettings
} from "@/lib/sanity/client";
import { resolveOgImage, ogImages, twitterCard } from "@/lib/ogImage";

export const revalidate = 60;

export async function generateStaticParams() {
  const categories = await getAllCategories();
  return categories.map(c => ({ slug: c.category }));
}

export async function generateMetadata(props) {
  const params = await props.params;
  const [category, settings] = await Promise.all([
    getCategoryBySlug(params.slug),
    getSettings()
  ]);
  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Blog";
  if (!category) {
    return {
      title: "Category not found",
      robots: { index: false, follow: false }
    };
  }
  const title = category.title;
  const description =
    category?.description ||
    `Posts in ${category?.title || params.slug} on ${siteTitle}.`;
  const url = `${baseUrl}/category/${params.slug}`;
  const og = resolveOgImage(settings, baseUrl);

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
      type: "website",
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

export default async function CategoryPage(props) {
  const params = await props.params;
  const [category, posts, settings] = await Promise.all([
    getCategoryBySlug(params.slug),
    getPostsByCategory(params.slug),
    getSettings()
  ]);

  if (!category) {
    notFound();
  }

  const title = category.title;
  const baseUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Blog";
  const categoryUrl = `${baseUrl}/category/${params.slug}`;
  const count = posts?.length || 0;

  const categorySchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${categoryUrl}/#collection`,
        url: categoryUrl,
        name: title,
        description:
          category?.description || `Posts in ${title} on ${siteTitle}.`,
        isPartOf: {
          "@id": `${baseUrl}/#website`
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
            name: title,
            item: categoryUrl
          }
        ]
      }
    ]
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(categorySchema) }}
      />
      <Container>
        <div className="flex flex-col items-center justify-center text-center">
          <h1 className="text-3xl font-semibold capitalize tracking-tight text-brand-primary dark:text-white lg:text-5xl lg:leading-tight">
            {title}
          </h1>
          {category?.description && (
            <p className="mx-auto mt-3 max-w-xl text-base text-gray-600 dark:text-gray-400">
              {category.description}
            </p>
          )}
          <p className="mt-2 text-sm font-medium text-blue-600 dark:text-blue-400">
            {count === 1 ? "1 article" : `${count} articles`}
          </p>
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
