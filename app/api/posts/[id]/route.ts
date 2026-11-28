import { NextRequest, NextResponse } from "next/server";
import {
  getWriteClient,
  verifyApiSecret,
  uploadImageAssetFromUrl,
  resolveAuthor,
  resolveCategories,
  revalidatePostCache,
  ApiValidationError
} from "@/lib/sanity/writeClient";
import { client as publicClient } from "@/lib/sanity/client";
import {
  parseMarkdownToPortableText,
  slugify,
  extractExcerptFromMarkdown,
  randomKey
} from "@/lib/markdownToPortableText";

// GET /api/posts/[id] - fetch single post by Sanity ID or slug
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const id = params.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Missing post identifier." },
        { status: 400 }
      );
    }

    const isAuthorized = verifyApiSecret(req);
    const sanityClient = isAuthorized ? getWriteClient() : publicClient;
    if (!sanityClient) {
      return NextResponse.json(
        { success: false, error: "Sanity client is not configured." },
        { status: 503 }
      );
    }

    const post = await sanityClient.fetch(
      `*[_type == "post" && (_id == $id || slug.current == $id)][0] {
        _id,
        title,
        "slug": slug.current,
        excerpt,
        publishedAt,
        featured,
        mainImage {
          ...,
          "url": asset->url
        },
        author-> {
          _id,
          name,
          "slug": slug.current
        },
        categories[]-> {
          _id,
          title,
          "slug": slug.current
        },
        body
      }`,
      { id }
    );

    if (!post) {
      return NextResponse.json(
        { success: false, error: `Post not found for identifier/slug "${id}".` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      post
    });
  } catch (err: any) {
    console.error("Error fetching post:", err);
    return NextResponse.json(
      { success: false, error: "Server error." },
      { status: 500 }
    );
  }
}

// PATCH /api/posts/[id] - partial update of an existing post
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass a valid API key in the 'Authorization' or 'x-api-key' header."
        },
        { status: 401 }
      );
    }

    const id = params.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Missing post identifier." },
        { status: 400 }
      );
    }

    const client = getWriteClient();
    const existingPost = await client.fetch(
      `*[_type == "post" && (_id == $id || slug.current == $id)][0] {
        _id,
        title,
        "slug": slug.current,
        author-> { "slug": slug.current },
        categories[]-> { "slug": slug.current }
      }`,
      { id }
    );

    if (!existingPost) {
      return NextResponse.json(
        { success: false, error: `Post "${id}" not found.` },
        { status: 404 }
      );
    }

    let bodyData: any;
    try {
      bodyData = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid request body (JSON required)." },
        { status: 400 }
      );
    }

    const patch = client.patch(existingPost._id);
    const oldSlug = existingPost.slug;
    let newSlug = oldSlug;

    // Title & Slug update
    let slugRequested = false;
    if (bodyData.title && typeof bodyData.title === "string") {
      const cleanTitle = bodyData.title.trim();
      patch.set({ title: cleanTitle });

      // If title changed and no explicit slug provided, optionally update slug
      if (bodyData.updateSlugWithTitle) {
        newSlug = slugify(cleanTitle);
        slugRequested = true;
      }
    }

    if (bodyData.slug && typeof bodyData.slug === "string") {
      newSlug = slugify(bodyData.slug);
      slugRequested = true;
    }

    if (slugRequested) {
      if (!newSlug) {
        throw new ApiValidationError("Slug cannot be empty.");
      }
      const slugConflictId = await client.fetch(
        `*[_type == "post" && slug.current == $slug && _id != $currentId && _id != $draftId][0]._id`,
        {
          slug: newSlug,
          currentId: existingPost._id,
          draftId: existingPost._id.startsWith("drafts.")
            ? existingPost._id.slice(7)
            : `drafts.${existingPost._id}`
        }
      );
      if (slugConflictId) {
        return NextResponse.json(
          { success: false, error: `Slug "${newSlug}" is already in use.` },
          { status: 409 }
        );
      }
      patch.set({ slug: { _type: "slug", current: newSlug } });
    }

    // Excerpt update
    if (bodyData.excerpt && typeof bodyData.excerpt === "string") {
      patch.set({ excerpt: bodyData.excerpt.trim() });
    }

    // Featured update
    if (typeof bodyData.featured === "boolean") {
      patch.set({ featured: bodyData.featured });
    }

    // Published date update
    if (bodyData.publishedAt) {
      const parsedDate = new Date(bodyData.publishedAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new ApiValidationError("Invalid 'publishedAt' date.");
      }
      patch.set({ publishedAt: parsedDate.toISOString() });
    }

    // Author update
    let updatedAuthorSlug = existingPost.author?.slug;
    if (bodyData.author) {
      const authorDoc = await resolveAuthor(
        typeof bodyData.author === "object"
          ? bodyData.author.name || bodyData.author.slug || bodyData.author._ref
          : String(bodyData.author)
      );
      patch.set({
        author: { _type: "reference", _ref: authorDoc._id }
      });
      updatedAuthorSlug = authorDoc.slug;
    }

    // Categories update
    let updatedCategorySlugs = (existingPost.categories || []).map((c: any) => c.slug);
    if (bodyData.categories) {
      const rawCats = Array.isArray(bodyData.categories)
        ? bodyData.categories
        : [bodyData.categories];
      const categoryDocs = await resolveCategories(
        rawCats.map((c: any) =>
          typeof c === "object" ? c.title || c.slug || c._ref : String(c)
        )
      );
      patch.set({
        categories: categoryDocs.map(c => ({
          _type: "reference",
          _ref: c._id,
          _key: randomKey()
        }))
      });
      updatedCategorySlugs = categoryDocs.map(c => c.slug);
    }

    // Main Image update
    if (bodyData.mainImage) {
      let mainImageAssetRef = "";
      let mainImageAlt = bodyData.title || existingPost.title;
      let mainImageCaption: string | undefined;

      if (typeof bodyData.mainImage === "string") {
        const uploaded = await uploadImageAssetFromUrl(bodyData.mainImage);
        mainImageAssetRef = uploaded._id;
      } else if (typeof bodyData.mainImage === "object") {
        if (bodyData.mainImage.asset?._ref) {
          mainImageAssetRef = bodyData.mainImage.asset._ref;
        } else if (bodyData.mainImage.url) {
          const uploaded = await uploadImageAssetFromUrl(bodyData.mainImage.url);
          mainImageAssetRef = uploaded._id;
        }
        if (bodyData.mainImage.alt) mainImageAlt = bodyData.mainImage.alt;
        if (bodyData.mainImage.caption) mainImageCaption = bodyData.mainImage.caption;
      }

      if (mainImageAssetRef) {
        patch.set({
          mainImage: {
            _type: "image",
            asset: {
              _type: "reference",
              _ref: mainImageAssetRef
            },
            alt: mainImageAlt,
            caption: mainImageCaption || undefined
          }
        });
      }
    }

    // Body / Markdown update
    const rawMarkdown = bodyData.markdown || bodyData.content;
    if (Array.isArray(bodyData.body) && bodyData.body.length > 0) {
      patch.set({ body: bodyData.body });
    } else if (typeof rawMarkdown === "string" && rawMarkdown.trim().length > 0) {
      const compiledBody = await parseMarkdownToPortableText(
        rawMarkdown,
        async (imgUrl, alt, caption) => {
          const uploaded = await uploadImageAssetFromUrl(imgUrl);
          return { assetRef: uploaded._id, alt, caption };
        }
      );
      patch.set({ body: compiledBody });

      // If excerpt not updated, re-extract if requested
      if (!bodyData.excerpt && bodyData.autoExcerpt) {
        patch.set({ excerpt: extractExcerptFromMarkdown(rawMarkdown, 220) });
      }
    }

    const updatedDoc = await patch.commit();

    // Revalidate paths
    revalidatePostCache({
      slug: newSlug,
      oldSlug,
      authorSlug: updatedAuthorSlug,
      categorySlugs: updatedCategorySlugs
    });

    const siteBaseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.SITE_URL ||
      "http://localhost:3000";

    return NextResponse.json({
      success: true,
      message: "Post updated successfully.",
      post: {
        _id: updatedDoc._id,
        slug: newSlug,
        url: `${siteBaseUrl}/post/${newSlug}`
      }
    });
  } catch (err: any) {
    console.error("Error updating post:", err);
    const isValidation = err instanceof ApiValidationError;
    const status = err?.statusCode || (isValidation ? 400 : 500);
    return NextResponse.json(
      {
        success: false,
        error: isValidation ? err.message : "Server error."
      },
      { status }
    );
  }
}

// DELETE /api/posts/[id] - delete an existing post
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass a valid API key in the 'Authorization' or 'x-api-key' header."
        },
        { status: 401 }
      );
    }

    const id = params.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Missing post identifier." },
        { status: 400 }
      );
    }

    const client = getWriteClient();
    const existingPost = await client.fetch(
      `*[_type == "post" && (_id == $id || slug.current == $id)][0] {
        _id,
        title,
        "slug": slug.current,
        author-> { "slug": slug.current },
        categories[]-> { "slug": slug.current }
      }`,
      { id }
    );

    if (!existingPost) {
      return NextResponse.json(
        { success: false, error: `Post "${id}" not found.` },
        { status: 404 }
      );
    }

    await client.delete(existingPost._id);

    // Revalidate paths
    revalidatePostCache({
      slug: existingPost.slug,
      authorSlug: existingPost.author?.slug,
      categorySlugs: (existingPost.categories || []).map((c: any) => c.slug)
    });

    return NextResponse.json({
      success: true,
      message: `Post "${existingPost.title}" (${existingPost._id}) was permanently deleted.`
    });
  } catch (err: any) {
    console.error("Error deleting post:", err);
    return NextResponse.json(
      { success: false, error: "Server error." },
      { status: 500 }
    );
  }
}
