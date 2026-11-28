import fs from "fs";
import path from "path";
import yaml from "yaml";
import { NextRequest, NextResponse } from "next/server";
import {
  getWriteClient,
  verifyApiSecret,
  uploadImageAssetFromUrl,
  uploadImageAssetFromBuffer,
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

// GET /api/posts - list published posts with filtering and pagination
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const rawLimit = Number.parseInt(searchParams.get("limit") || "10", 10);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limit = Math.min(
      50,
      Number.isFinite(rawLimit) && rawLimit >= 1 ? rawLimit : 10
    );
    const category = searchParams.get("category")?.trim() || "";
    const author = searchParams.get("author")?.trim() || "";
    const search = searchParams.get("search")?.trim() || "";
    const includeDrafts =
      searchParams.get("includeDrafts") === "true" && verifyApiSecret(req);

    const offset = (page - 1) * limit;

    const filters = ['_type == "post"', "defined(slug.current)"];
    const queryParams: Record<string, any> = {
      offset,
      end: offset + limit
    };

    if (category) {
      filters.push(
        `(count(categories[@->slug.current == $category]) > 0 || count(categories[@->title match $categoryPattern]) > 0)`
      );
      queryParams.category = category;
      queryParams.categoryPattern = `*${category}*`;
    }

    if (author) {
      filters.push(
        `(author->slug.current == $author || author->name match $authorPattern)`
      );
      queryParams.author = author;
      queryParams.authorPattern = `*${author}*`;
    }

    if (search) {
      filters.push(`(title match $searchPattern || excerpt match $searchPattern)`);
      queryParams.searchPattern = `*${search}*`;
    }

    const whereClause = filters.join(" && ");
    const sanityClient = includeDrafts ? getWriteClient() : publicClient;
    if (!sanityClient) {
      return NextResponse.json(
        { success: false, error: "Sanity client is not configured." },
        { status: 503 }
      );
    }

    const [posts, total] = await Promise.all([
      sanityClient.fetch(
        `*[${whereClause}] | order(publishedAt desc, _createdAt desc) [$offset...$end] {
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
            name,
            "slug": slug.current
          },
          categories[]-> {
            title,
            "slug": slug.current
          }
        }`,
        queryParams
      ),
      sanityClient.fetch(`count(*[${whereClause}])`, queryParams)
    ]);

    return NextResponse.json({
      success: true,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      },
      posts: posts || []
    });
  } catch (err: any) {
    console.error("Error fetching posts:", err);
    return NextResponse.json(
      {
        success: false,
        error: "Error fetching posts."
      },
      { status: 500 }
    );
  }
}

// POST /api/posts - create a new post (supports JSON and multipart/form-data)
export async function POST(req: NextRequest) {
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass a valid API key in the 'Authorization: Bearer <KEY>' or 'x-api-key: <KEY>' header."
        },
        { status: 401 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let bodyData: any = {};
    let formFile: File | null = null;

    // Support multipart/form-data for direct local file upload alongside article metadata
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      bodyData.title = formData.get("title");
      bodyData.slug = formData.get("slug");
      bodyData.excerpt = formData.get("excerpt");
      bodyData.author = formData.get("author");
      bodyData.markdown = formData.get("markdown") || formData.get("content");
      bodyData.publishedAt = formData.get("publishedAt");
      bodyData.featured =
        formData.get("featured") === "true" || formData.get("featured") === "1";

      const catField = formData.getAll("categories");
      if (catField.length > 0) {
        bodyData.categories = catField.flatMap(c => {
          const str = String(c).trim();
          if (str.startsWith("[") && str.endsWith("]")) {
            try {
              return JSON.parse(str);
            } catch {
              return [str];
            }
          }
          if (str.includes(",")) return str.split(",").map(s => s.trim());
          return [str];
        });
      }

      const fileField = formData.get("mainImage") || formData.get("image");
      if (
        fileField &&
        typeof fileField === "object" &&
        "arrayBuffer" in fileField
      ) {
        formFile = fileField as File;
        bodyData.mainImage = {
          alt: (formData.get("mainImageAlt") || formData.get("alt")) as string,
          caption: (formData.get("mainImageCaption") ||
            formData.get("caption")) as string
        };
      } else if (typeof fileField === "string") {
        bodyData.mainImage = fileField;
      }
    } else if (
      contentType.includes("text/markdown") ||
      contentType.includes("text/plain") ||
      contentType.includes("application/x-yaml")
    ) {
      const raw = await req.text();
      const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
      if (match) {
        try {
          const fm = yaml.parse(match[1]) || {};
          bodyData = { ...fm, markdown: raw.slice(match[0].length) };
        } catch {
          bodyData = { markdown: raw };
        }
      } else {
        bodyData = { markdown: raw };
      }
    } else {
      try {
        bodyData = await req.json();
      } catch {
        try {
          const raw = await req.text();
          if (raw && raw.trim()) {
            const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
            if (match) {
              const fm = yaml.parse(match[1]) || {};
              bodyData = { ...fm, markdown: raw.slice(match[0].length) };
            } else {
              bodyData = { markdown: raw };
            }
          } else {
            throw new Error("Empty body");
          }
        } catch {
          return NextResponse.json(
            {
              success: false,
              error:
                "Invalid request body. JSON, Markdown, or multipart/form-data is required."
            },
            { status: 400 }
          );
        }
      }
    }

    // Auto-extract YAML frontmatter if markdown content contains frontmatter block
    const candidateMarkdown = bodyData.markdown || bodyData.content;
    if (
      typeof candidateMarkdown === "string" &&
      candidateMarkdown.trim().startsWith("---")
    ) {
      const match = candidateMarkdown.trim().match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
      if (match) {
        try {
          const fm = yaml.parse(match[1]) || {};
          bodyData.markdown = candidateMarkdown.trim().slice(match[0].length);
          for (const key of Object.keys(fm)) {
            if (
              bodyData[key] === undefined ||
              bodyData[key] === null ||
              bodyData[key] === ""
            ) {
              bodyData[key] = fm[key];
            }
          }
        } catch {
          // ignore YAML parse errors and proceed with raw body
        }
      }
    }

    const {
      title,
      slug: customSlug,
      excerpt: customExcerpt,
      author: authorInput,
      categories: categoriesInput,
      mainImage: mainImageInput,
      content,
      markdown,
      body: rawBody,
      publishedAt: customPublishedAt,
      featured
    } = bodyData;

    // 1. Validate Title
    if (!title || typeof title !== "string" || title.trim().length < 5) {
      return NextResponse.json(
        {
          success: false,
          error: "Field 'title' is required and must be at least 5 characters."
        },
        { status: 400 }
      );
    }
    const cleanTitle = title.trim();

    // 2. Validate Author
    if (!authorInput) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Field 'author' is required (provide slug, name, or author ID)."
        },
        { status: 400 }
      );
    }
    const authorDoc = await resolveAuthor(
      typeof authorInput === "object"
        ? authorInput.name || authorInput.slug || authorInput._ref
        : String(authorInput)
    );

    // 3. Validate Categories
    const rawCategories = Array.isArray(categoriesInput)
      ? categoriesInput
      : categoriesInput
      ? [categoriesInput]
      : [];

    if (rawCategories.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "Field 'categories' is required with at least one category."
        },
        { status: 400 }
      );
    }

    const categoryDocs = await resolveCategories(
      rawCategories.map((c: any) =>
        typeof c === "object" ? c.title || c.slug || c._ref : String(c)
      )
    );

    // 4. Validate & Process Main Image (File, URL, Asset ID, or Base64)
    if (!formFile && !mainImageInput) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Field 'mainImage' is required (upload file via multipart, or provide Sanity asset ID, image URL, or Base64)."
        },
        { status: 400 }
      );
    }

    let mainImageAssetRef = "";
    let mainImageAlt = cleanTitle;
    let mainImageCaption: string | undefined;

    if (formFile) {
      const arrayBuffer = await formFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const uploaded = await uploadImageAssetFromBuffer(
        buffer,
        formFile.name
      );
      mainImageAssetRef = uploaded._id;
      if (mainImageInput?.alt) mainImageAlt = mainImageInput.alt;
      if (mainImageInput?.caption) mainImageCaption = mainImageInput.caption;
    } else if (typeof mainImageInput === "string") {
      if (mainImageInput.startsWith("/")) {
        const publicDir = path.resolve(process.cwd(), "public");
        const relativeInput = mainImageInput.replace(/^\/+/, "");
        const localPath = path.resolve(publicDir, relativeInput);

        if (!localPath.startsWith(publicDir + path.sep)) {
          throw new ApiValidationError("Invalid local image path.");
        }

        if (!fs.existsSync(localPath) || !fs.statSync(localPath).isFile()) {
          throw new ApiValidationError(
            `Local image file not found under public/: ${mainImageInput}`
          );
        }

        const buffer = fs.readFileSync(localPath);
        const uploaded = await uploadImageAssetFromBuffer(
          buffer,
          path.basename(localPath)
        );
        mainImageAssetRef = uploaded._id;
      } else if (mainImageInput.startsWith("image-")) {
        mainImageAssetRef = mainImageInput;
      } else {
        const uploaded = await uploadImageAssetFromUrl(mainImageInput);
        mainImageAssetRef = uploaded._id;
      }
    } else if (typeof mainImageInput === "object") {
      if (mainImageInput.asset?._ref) {
        mainImageAssetRef = mainImageInput.asset._ref;
      } else if (mainImageInput.url) {
        const uploaded = await uploadImageAssetFromUrl(mainImageInput.url);
        mainImageAssetRef = uploaded._id;
      }
      if (mainImageInput.alt) mainImageAlt = mainImageInput.alt;
      if (mainImageInput.caption) mainImageCaption = mainImageInput.caption;
    }

    if (!mainImageAssetRef) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to process main image ('mainImage')."
        },
        { status: 400 }
      );
    }

    // 5. Process Body (Markdown to PortableText or raw PortableText)
    const rawMarkdown = markdown || content;
    let portableTextBody: any[] = [];

    if (Array.isArray(rawBody) && rawBody.length > 0) {
      portableTextBody = rawBody;
    } else if (typeof rawMarkdown === "string" && rawMarkdown.trim().length > 0) {
      portableTextBody = await parseMarkdownToPortableText(
        rawMarkdown,
        async (imgUrl, alt, caption) => {
          const uploaded = await uploadImageAssetFromUrl(imgUrl);
          return {
            assetRef: uploaded._id,
            alt,
            caption
          };
        }
      );
    } else {
      return NextResponse.json(
        {
          success: false,
          error:
            "Post content is required. Provide 'markdown' or 'body' (PortableText blocks)."
        },
        { status: 400 }
      );
    }

    // 6. Process Excerpt
    let finalExcerpt = customExcerpt?.trim();
    if (!finalExcerpt || finalExcerpt.length < 20) {
      if (typeof rawMarkdown === "string") {
        finalExcerpt = extractExcerptFromMarkdown(rawMarkdown, 220);
      }
    }

    // Ensure excerpt is within schema constraints (20-300 characters)
    if (!finalExcerpt || finalExcerpt.length < 20) {
      finalExcerpt = cleanTitle;
    }
    if (finalExcerpt.length > 300) {
      finalExcerpt = finalExcerpt.slice(0, 297) + "...";
    }

    // 7. Process Slug & Uniqueness
    let baseSlug = customSlug
      ? slugify(customSlug)
      : slugify(cleanTitle);

    if (!baseSlug) {
      baseSlug = `post-${Date.now()}`;
    }

    const client = getWriteClient();
    let finalSlug = baseSlug;
    let counter = 1;

    while (true) {
      const existing = await client.fetch(
        `*[_type == "post" && slug.current == $slug][0]._id`,
        { slug: finalSlug }
      );
      if (!existing) break;
      counter++;
      finalSlug = `${baseSlug}-${counter}`;
    }

    // 8. Published Date
    let publishedAt = new Date().toISOString();
    if (customPublishedAt) {
      const parsedDate = new Date(customPublishedAt);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new ApiValidationError("Invalid 'publishedAt' date.");
      }
      publishedAt = parsedDate.toISOString();
    }

    // 9. Assemble Post Document
    const postDoc: any = {
      _type: "post",
      title: cleanTitle,
      slug: {
        _type: "slug",
        current: finalSlug
      },
      excerpt: finalExcerpt,
      publishedAt,
      featured: Boolean(featured),
      author: {
        _type: "reference",
        _ref: authorDoc._id
      },
      categories: categoryDocs.map(c => ({
        _type: "reference",
        _ref: c._id,
        _key: randomKey()
      })),
      mainImage: {
        _type: "image",
        asset: {
          _type: "reference",
          _ref: mainImageAssetRef
        },
        alt: mainImageAlt,
        caption: mainImageCaption || undefined
      },
      body: portableTextBody
    };

    const createdPost = await client.create(postDoc);

    // 10. Automatic Cache Revalidation
    revalidatePostCache({
      slug: finalSlug,
      authorSlug: authorDoc.slug,
      categorySlugs: categoryDocs.map(c => c.slug)
    });

    const siteBaseUrl =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.SITE_URL ||
      "http://localhost:3000";

    return NextResponse.json(
      {
        success: true,
        message: "Post published successfully.",
        post: {
          _id: createdPost._id,
          title: cleanTitle,
          slug: finalSlug,
          url: `${siteBaseUrl}/post/${finalSlug}`,
          excerpt: finalExcerpt,
          publishedAt,
          author: {
            name: authorDoc.name,
            slug: authorDoc.slug
          },
          categories: categoryDocs.map(c => ({
            title: c.title,
            slug: c.slug
          }))
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error creating post:", err);
    const isValidation = err instanceof ApiValidationError;
    const status = err?.statusCode || (isValidation ? 400 : 500);
    return NextResponse.json(
      {
        success: false,
        error: isValidation ? err.message : "Unexpected server error."
      },
      { status }
    );
  }
}
