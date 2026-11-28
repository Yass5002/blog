import { groq } from "next-sanity";

// Get all posts
export const postquery = groq`
*[_type == "post"] | order(publishedAt desc, _createdAt desc) {
  _id,
  _createdAt,
  publishedAt,
  mainImage {
    ...,
    "blurDataURL":asset->metadata.lqip,
    "ImageColor": asset->metadata.palette.dominant.background,
  },
  featured,
  excerpt,
  slug,
  title,
  author-> {
    _id,
    image,
    slug,
    name
  },
  categories[]->,
}
`;
// Get all posts with 0..limit
export const limitquery = groq`
*[_type == "post"] | order(publishedAt desc, _createdAt desc) [0..$limit] {
  ...,
  author->,
  categories[]->
}
`;
// [(($pageIndex - 1) * 10)...$pageIndex * 10]{
// Get subsequent paginated posts
export const paginatedquery = groq`
*[_type == "post"] | order(publishedAt desc, _createdAt desc) [$pageIndex...$limit] {
  ...,
  author->,
  categories[]->
}
`;

// Get Site Config with Spotlight Pinned Posts
export const configQuery = groq`
*[_type == "settings"][0] {
  ...,
  pinnedPost1-> {
    _id,
    _createdAt,
    publishedAt,
    mainImage {
      ...,
      "blurDataURL": asset->metadata.lqip,
      "ImageColor": asset->metadata.palette.dominant.background,
    },
    featured,
    excerpt,
    slug,
    title,
    author-> {
      _id,
      image,
      slug,
      name
    },
    categories[]->,
  },
  pinnedPost2-> {
    _id,
    _createdAt,
    publishedAt,
    mainImage {
      ...,
      "blurDataURL": asset->metadata.lqip,
      "ImageColor": asset->metadata.palette.dominant.background,
    },
    featured,
    excerpt,
    slug,
    title,
    author-> {
      _id,
      image,
      slug,
      name
    },
    categories[]->,
  }
}
`;

// Get Top 2 Latest Posts (Fallback for hero slots)
export const latestPostsQuery = groq`
*[_type == "post" && defined(slug.current)] | order(publishedAt desc, _createdAt desc) [0...2] {
  _id,
  _createdAt,
  publishedAt,
  mainImage {
    ...,
    "blurDataURL": asset->metadata.lqip,
    "ImageColor": asset->metadata.palette.dominant.background,
  },
  featured,
  excerpt,
  slug,
  title,
  author-> {
    _id,
    image,
    slug,
    name
  },
  categories[]->,
}
`;

// Zero-duplicate river query: excludes hero IDs
export const homeRiverQuery = groq`
*[_type == "post" && defined(slug.current) && !(_id in $excludeIds)] | order(publishedAt desc, _createdAt desc) [$offset...$limit] {
  _id,
  _createdAt,
  publishedAt,
  mainImage {
    ...,
    "blurDataURL": asset->metadata.lqip,
    "ImageColor": asset->metadata.palette.dominant.background,
  },
  featured,
  excerpt,
  slug,
  title,
  author-> {
    _id,
    image,
    slug,
    name
  },
  categories[]->,
}
`;

// Total published posts count
export const totalPostsCountQuery = groq`
count(*[_type == "post" && defined(slug.current)])
`;

// Single Post
export const singlequery = groq`
*[_type == "post" && slug.current == $slug][0] {
  ...,
  body[]{
    ...,
    _type == "video" => {
      ...,
      "videoUrl": asset->url,
      "mimeType": asset->mimeType
    },
    markDefs[]{
      ...,
      _type == "internalLink" => {
        "slug": @.reference->slug
      }
    }
  },
  author->,
  categories[]->,
  "estReadingTime": round(length(pt::text(body)) / 5 / 180 ),
  "related": *[_type == "post" && defined(slug.current) && _id != ^._id && count(categories[@._ref in ^.^.categories[]._ref]) > 0 ] | order(publishedAt desc, _createdAt desc) [0...3] {
    _id,
    title,
    slug,
    publishedAt,
    _createdAt,
    mainImage {
      ...,
      "blurDataURL": asset->metadata.lqip,
      "ImageColor": asset->metadata.palette.dominant.background,
    },
    author->,
    categories[]->,
    excerpt
  },
}
`;

// Fallback related posts when category-specific posts are fewer than 3
export const fallbackRelatedPostsQuery = groq`
*[_type == "post" && defined(slug.current) && !(_id in $excludeIds)] | order(publishedAt desc, _createdAt desc) [0...$limit] {
  _id,
  title,
  slug,
  publishedAt,
  _createdAt,
  mainImage {
    ...,
    "blurDataURL": asset->metadata.lqip,
    "ImageColor": asset->metadata.palette.dominant.background,
  },
  author->,
  categories[]->,
  excerpt
}
`;

// Paths for generateStaticParams
export const pathquery = groq`
*[_type == "post" && defined(slug.current)][].slug.current
`;
export const catpathquery = groq`
*[_type == "category" && defined(slug.current)][].slug.current
`;
export const authorsquery = groq`
*[_type == "author" && defined(slug.current)][].slug.current
`;

// Get Posts by Authors
export const postsbyauthorquery = groq`
*[_type == "post" && defined(slug.current) && author->slug.current == $slug] | order(publishedAt desc, _createdAt desc) {
  ...,
  author->,
  categories[]->,
}
`;

// Get Posts by Category
export const postsbycatquery = groq`
*[_type == "post" && defined(slug.current) && $slug in categories[]->slug.current] | order(publishedAt desc, _createdAt desc) {
  ...,
  author->,
  categories[]->,
}
`;

// Get top categories
export const catquery = groq`*[_type == "category"] {
  ...,
  "count": count(*[_type == "post" && references(^._id)])
} | order(count desc, title asc) [0...10]`;

export const searchquery = groq`*[_type == "post" && _score > 0]
| score(title match $searchTerm || excerpt match $searchTerm || pt::text(body) match $searchTerm)
| order(_score desc)
{
  _score,
  _id,
  _createdAt,
  mainImage,
  author->,
  categories[]->,
   title,
   slug
}`;

// Get all Authors
export const allauthorsquery = groq`
*[_type == "author"] {
 ...,
 'slug': slug.current,
}
`;

// Get single Author by slug
export const singleauthorquery = groq`
*[_type == "author" && slug.current == $slug][0] {
  ...,
  'slug': slug.current,
}
`;

// Get single Category by slug
export const singlecatquery = groq`
*[_type == "category" && slug.current == $slug][0] {
  ...,
  'slug': slug.current,
}
`;

// get everything from sanity
// to test connection
export const getAll = groq`*[]`;

// Dynamic Sitemap Queries
export const sitemapPostsQuery = groq`
*[_type == "post" && defined(slug.current)] {
  "slug": slug.current,
  "lastModified": coalesce(_updatedAt, publishedAt, _createdAt)
}
`;

export const sitemapCategoriesQuery = groq`
*[_type == "category" && defined(slug.current)] {
  "slug": slug.current,
  "lastModified": coalesce(_updatedAt, _createdAt)
}
`;

export const sitemapAuthorsQuery = groq`
*[_type == "author" && defined(slug.current)] {
  "slug": slug.current,
  "lastModified": coalesce(_updatedAt, _createdAt)
}
`;

// RSS Feed Query
export const rssFeedQuery = groq`
*[_type == "post" && defined(slug.current)] | order(publishedAt desc, _createdAt desc) [0...30] {
  title,
  "slug": slug.current,
  excerpt,
  publishedAt,
  _createdAt,
  author-> {
    name
  },
  categories[]-> {
    title
  }
}
`;
