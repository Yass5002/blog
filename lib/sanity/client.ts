import { apiVersion, dataset, projectId, useCdn } from "./config";
import {
  postquery,
  limitquery,
  paginatedquery,
  configQuery,
  singlequery,
  pathquery,
  allauthorsquery,
  authorsquery,
  postsbyauthorquery,
  postsbycatquery,
  catpathquery,
  catquery,
  getAll,
  searchquery,
  singleauthorquery,
  singlecatquery,
  homeRiverQuery,
  latestPostsQuery,
  totalPostsCountQuery,
  sitemapPostsQuery,
  sitemapCategoriesQuery,
  sitemapAuthorsQuery,
  rssFeedQuery,
  fallbackRelatedPostsQuery
} from "./groq";
import { createClient } from "next-sanity";

if (!projectId) {
  console.error(
    "The Sanity Project ID is not set. Check your environment variables."
  );
}

/**
 * Checks if it's safe to create a client instance, as `@sanity/client` will throw an error if `projectId` is false
 */
export const client = projectId
  ? createClient({ projectId, dataset, apiVersion, useCdn })
  : null;

const readToken = process.env.SANITY_API_READ_TOKEN;

const allowPreviewDraftsEnv = process.env.ALLOW_PREVIEW_DRAFTS === "true";

export const getClient = (preview = false) => {
  if (!projectId) return null;
  if ((preview || allowPreviewDraftsEnv) && readToken) {
    return createClient({
      projectId,
      dataset,
      apiVersion,
      useCdn: false,
      token: readToken,
      perspective: "previewDrafts"
    });
  }
  return client;
};

export const getLiveClient = () => {
  return client ? client.withConfig({ useCdn: false }) : null;
};

export const fetcher = async ([query, params]) => {
  return client ? client.fetch(query, params) : [];
};

export async function getAllPosts() {
  if (client) {
    return (await client.fetch(postquery)) || [];
  }
  return [];
}

export async function getSettings() {
  if (client) {
    return (await client.fetch(configQuery)) || {};
  }
  return {};
}

export async function getPostBySlug(slug: string, preview = false) {
  const c = getClient(preview);
  if (c) {
    const post = (await c.fetch(singlequery, { slug })) || {};
    if (post && post._id) {
      const related = Array.isArray(post.related) ? post.related : [];
      if (related.length < 3) {
        try {
          const existingIds = [
            post._id,
            ...related.map((r: any) => r?._id).filter(Boolean)
          ];
          const needed = 3 - related.length;
          const fallback = await c.fetch(fallbackRelatedPostsQuery, {
            excludeIds: existingIds,
            limit: needed
          });
          if (Array.isArray(fallback) && fallback.length > 0) {
            post.related = [...related, ...fallback];
          }
        } catch (err) {
          console.error("Error fetching fallback related posts:", err);
        }
      }
    }
    return post;
  }
  return {};
}

export async function getAllPostsSlugs() {
  if (client) {
    const slugs = (await client.fetch(pathquery)) || [];
    return slugs.map(slug => ({ slug }));
  }
  return [];
}
// Author
export async function getAllAuthorsSlugs() {
  if (client) {
    const slugs = (await client.fetch(authorsquery)) || [];
    return slugs.map(slug => ({ author: slug }));
  }
  return [];
}

export async function getAuthorPostsBySlug(slug) {
  if (client) {
    return (await client.fetch(postsbyauthorquery, { slug })) || [];
  }
  return [];
}

export async function getAuthorBySlug(slug) {
  if (client) {
    return (await client.fetch(singleauthorquery, { slug })) || null;
  }
  return null;
}

export async function getAllAuthors() {
  if (client) {
    return (await client.fetch(allauthorsquery)) || [];
  }
  return [];
}

// Category

export async function getAllCategories() {
  if (client) {
    const slugs = (await client.fetch(catpathquery)) || [];
    return slugs.map(slug => ({ category: slug }));
  }
  return [];
}

export async function getPostsByCategory(slug) {
  if (client) {
    return (await client.fetch(postsbycatquery, { slug })) || [];
  }
  return [];
}

export async function getCategoryBySlug(slug) {
  if (client) {
    return (await client.fetch(singlecatquery, { slug })) || null;
  }
  return null;
}

export async function searchPosts(query) {
  if (client && query) {
    return (await client.fetch(searchquery, { searchTerm: `*${query}*` })) || [];
  }
  return [];
}

export async function getTopCategories() {
  if (client) {
    return (await client.fetch(catquery)) || [];
  }
  return [];
}

export async function getPaginatedPosts({ limit, pageIndex = 0 }) {
  if (client) {
    return (
      (await client.fetch(paginatedquery, {
        pageIndex: pageIndex,
        limit: limit
      })) || []
    );
  }
  return [];
}

export interface HomeFeedResult {
  heroes: any[];
  riverPosts: any[];
  currentPage: number;
  totalPages: number;
  totalPosts: number;
  isFirstPage: boolean;
  isLastPage: boolean;
}

export async function getPaginatedHomeFeed({
  page = 1,
  pageSize = 12
}: {
  page?: number;
  pageSize?: number;
} = {}): Promise<HomeFeedResult> {
  if (!client) {
    return {
      heroes: [],
      riverPosts: [],
      currentPage: 1,
      totalPages: 1,
      totalPosts: 0,
      isFirstPage: true,
      isLastPage: true
    };
  }

  // 1. Fetch settings (pinned spotlight posts) and total post count in parallel
  const [settings, totalCount] = await Promise.all([
    client.fetch(configQuery),
    client.fetch(totalPostsCountQuery)
  ]);

  const totalPosts = typeof totalCount === "number" ? totalCount : 0;

  // 2. Resolve hero slots (Hero 1 & Hero 2)
  let hero1 = settings?.pinnedPost1 || null;
  let hero2 = settings?.pinnedPost2 || null;

  // If hero slots are not explicitly pinned or are identical, fetch latest posts as fallback
  if (!hero1 || !hero2 || (hero1 && hero2 && hero1._id === hero2._id)) {
    const latest = (await client.fetch(latestPostsQuery)) || [];
    if (!hero1 && latest.length > 0) {
      hero1 = latest[0];
    }
    if (!hero2 && latest.length > 1) {
      hero2 = latest.find((p: any) => p._id !== hero1?._id) || latest[1];
    }
  }

  const heroes = [hero1, hero2].filter(Boolean);
  const heroIds = heroes.map((h: any) => h._id);

  // 3. Deterministic pagination calculation
  // Page 1 renders: 2 heroes + 10 river posts = 12 total
  // Subsequent pages render: 12 river posts per page
  const totalRiverPosts = Math.max(0, totalPosts - heroes.length);
  let totalPages = 1;
  if (totalRiverPosts > 10) {
    totalPages = 1 + Math.ceil((totalRiverPosts - 10) / pageSize);
  }

  const parsedPage = Number(page);
  const safePage = isNaN(parsedPage) || parsedPage < 1 ? 1 : Math.min(parsedPage, Math.max(1, totalPages));

  // 4. Calculate offset and limit for river query
  let offset = 0;
  let limit = 10;

  if (safePage === 1) {
    offset = 0;
    limit = 10;
  } else {
    // For page >= 2: starts at 10, jumps by pageSize (12)
    offset = 10 + (safePage - 2) * pageSize;
    limit = offset + pageSize;
  }

  const riverPosts =
    (await client.fetch(homeRiverQuery, {
      excludeIds: heroIds,
      offset,
      limit
    })) || [];

  return {
    heroes: safePage === 1 ? heroes : [],
    riverPosts,
    currentPage: safePage,
    totalPages,
    totalPosts,
    isFirstPage: safePage === 1,
    isLastPage: safePage >= totalPages
  };
}

export async function getSitemapData() {
  const live = getLiveClient();
  if (!live) return { posts: [], categories: [], authors: [] };

  try {
    const [posts, categories, authors] = await Promise.all([
      live.fetch(sitemapPostsQuery),
      live.fetch(sitemapCategoriesQuery),
      live.fetch(sitemapAuthorsQuery)
    ]);
    return {
      posts: posts || [],
      categories: categories || [],
      authors: authors || []
    };
  } catch (err) {
    console.error("Error fetching sitemap data from Sanity:", err);
    return { posts: [], categories: [], authors: [] };
  }
}

export async function getRssFeedData() {
  const live = getLiveClient();
  if (!live) return [];

  try {
    const posts = await live.fetch(rssFeedQuery);
    return posts || [];
  } catch (err) {
    console.error("Error fetching RSS feed data from Sanity:", err);
    return [];
  }
}

