import fs from "fs";
import path from "path";
import yaml from "yaml";
import { loadEnvFile } from "./load-env.mjs";
import {
  parseMarkdownToPortableText,
  slugify,
  extractExcerptFromMarkdown
} from "../lib/markdownToPortableText.ts";

// 1. Load environment variables from .env.local
const env = loadEnvFile(".env.local");

const args = process.argv.slice(2);
const isDraft = args.includes("--draft") || args.includes("--preview");
const isForce = args.includes("--force");
const targetFile = args.find(a => !a.startsWith("--"));

const projectId = env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = env.NEXT_PUBLIC_SANITY_DATASET || "production";
const apiVersion = env.NEXT_PUBLIC_SANITY_API_VERSION || "2023-03-25";
const token = env.SANITY_API_WRITE_TOKEN;
const siteUrl =
  env.NEXT_PUBLIC_SITE_URL || env.SITE_URL || "http://localhost:3000";
const revalidateSecret = env.SANITY_REVALIDATE_SECRET;

if (!projectId || !token) {
  console.error(
    "ERROR: Missing NEXT_PUBLIC_SANITY_PROJECT_ID or SANITY_API_WRITE_TOKEN in .env.local"
  );
  process.exit(1);
}

// 2. Validate CLI arguments
if (!targetFile) {
  console.error("Usage: pnpm publish:post <path-to-markdown-file> [--draft|--preview]");
  console.error("Example (preview): pnpm publish:post post.md --draft");
  console.error("Example (production): pnpm publish:post post.md");
  process.exit(1);
}

if (!fs.existsSync(targetFile)) {
  console.error(`ERROR: File does not exist: ${targetFile}`);
  process.exit(1);
}

async function querySanity(query, params = {}) {
  const url = new URL(
    `https://${projectId}.api.sanity.io/v${apiVersion}/data/query/${dataset}`
  );
  url.searchParams.set("query", query);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(`$${k}`, JSON.stringify(v));
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sanity query failed: ${errText}`);
  }
  const data = await res.json();
  return data.result;
}

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime"
};

async function uploadSanityAsset(filePathOrUrl, kind, filename) {
  let buffer;
  let contentType = kind === "files" ? "application/octet-stream" : "image/jpeg";
  let cleanName = filename || (kind === "files" ? "media.mp4" : "image.jpg");

  if (
    filePathOrUrl.startsWith("http://") ||
    filePathOrUrl.startsWith("https://")
  ) {
    const res = await fetch(filePathOrUrl);
    if (!res.ok) throw new Error(`Failed to fetch asset: ${filePathOrUrl}`);
    contentType = res.headers.get("content-type") || contentType;
    buffer = Buffer.from(await res.arrayBuffer());
    cleanName =
      filename ||
      path.basename(new URL(filePathOrUrl).pathname) ||
      cleanName;
  } else {
    let resolvedLocalPath = filePathOrUrl;
    if (filePathOrUrl.startsWith("/")) {
      const inPublic = path.join(process.cwd(), "public", filePathOrUrl);
      if (fs.existsSync(inPublic)) resolvedLocalPath = inPublic;
    }
    if (!fs.existsSync(resolvedLocalPath)) {
      const parsed = path.parse(resolvedLocalPath);
      const exts =
        kind === "files"
          ? [".mp4", ".webm", ".mov"]
          : [".jpeg", ".jpg", ".png", ".webp"];
      const candidates = exts.map(ext =>
        path.join(parsed.dir, parsed.name + ext)
      );
      const found = candidates.find(c => fs.existsSync(c));
      if (found) {
        resolvedLocalPath = found;
      } else {
        throw new Error(`Local asset file not found: ${filePathOrUrl}`);
      }
    }
    buffer = fs.readFileSync(resolvedLocalPath);
    cleanName = filename || path.basename(resolvedLocalPath);
    const ext = path.extname(cleanName).toLowerCase();
    if (MIME_BY_EXT[ext]) {
      contentType = MIME_BY_EXT[ext];
    }
  }

  const uploadUrl = `https://${projectId}.api.sanity.io/v${apiVersion}/assets/${kind}/${dataset}?filename=${encodeURIComponent(
    cleanName
  )}`;

  const uploadRes = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": contentType
    },
    body: buffer
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Error uploading ${kind} asset to Sanity: ${errText}`);
  }

  const assetData = await uploadRes.json();
  return assetData.document._id;
}

const uploadImageAsset = (filePathOrUrl, filename) =>
  uploadSanityAsset(filePathOrUrl, "images", filename);

const uploadVideoAsset = (filePathOrUrl, filename) =>
  uploadSanityAsset(filePathOrUrl, "files", filename);

async function main() {
  console.log(`\n======================================================`);
  console.log(`Publishing post: ${targetFile}`);
  console.log(`======================================================`);

  const rawContent = fs.readFileSync(targetFile, "utf8");
  const fmMatch = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);

  if (!fmMatch) {
    throw new Error(
      "File does not contain a valid frontmatter header (--- ... ---)"
    );
  }

  const rawFm = fmMatch[1];
  const markdownBody = fmMatch[2].trim();
  const fm = yaml.parse(rawFm) || {};

  // 1. Title
  const title = fm.title?.trim();
  if (!title) throw new Error("Missing required 'title' field in frontmatter");

  // 2. Slug
  const slug = fm.slug ? fm.slug.trim() : slugify(title);

  // 3. Excerpt
  const excerpt =
    fm.excerpt || fm.description || extractExcerptFromMarkdown(markdownBody);

  // 4. Dates
  const publishedAt = fm.publishedAt || fm.date || new Date().toISOString();
  const featured = Boolean(fm.featured);

  console.log(`Title: "${title}"`);
  console.log(`Slug: ${slug}`);
  console.log(`Published at: ${publishedAt}`);

  // 5. Author Resolution
  const authorInput = fm.author ? String(fm.author).trim() : "";
  if (!authorInput) {
    throw new Error("Missing required 'author' field in frontmatter");
  }
  console.log(`Verifying author: "${authorInput}"...`);
  const authorDoc = await querySanity(
    `*[_type == "author" && (slug.current == $val || name == $val || _id == $val)][0]{ _id, name, "slug": slug.current }`,
    { val: authorInput }
  );

  if (!authorDoc) {
    const allAuthors = await querySanity(
      `*[_type == "author"]{ name, "slug": slug.current }`
    );
    const available = allAuthors
      .map(a => `${a.name} (slug: ${a.slug})`)
      .join(", ");
    throw new Error(
      `Author "${authorInput}" not found. Available authors: ${available}`
    );
  }
  console.log(`✓ Author verified: ${authorDoc.name} (${authorDoc._id})`);

  // 6. Categories Resolution
  let rawCats = fm.categories || [];
  if (!Array.isArray(rawCats)) rawCats = [rawCats];
  const catInputs = rawCats.map(c => String(c).trim()).filter(Boolean);
  if (catInputs.length === 0) {
    throw new Error("Missing required 'categories' field in frontmatter");
  }
  console.log(`Verifying categories: ${JSON.stringify(catInputs)}...`);

  const categoryDocs = await querySanity(
    `*[_type == "category" && (slug.current in $vals || title in $vals || _id in $vals)]{ _id, title, "slug": slug.current }`,
    { vals: catInputs }
  );

  if (!categoryDocs || categoryDocs.length === 0) {
    const allCats = await querySanity(
      `*[_type == "category"]{ title, "slug": slug.current }`
    );
    const available = allCats
      .map(c => `${c.title} (slug: ${c.slug})`)
      .join(", ");
    throw new Error(
      `Categories not found (${catInputs.join(", ")}). Available categories: ${available}`
    );
  }
  console.log(
    `✓ Found ${categoryDocs.length} categories: ${categoryDocs
      .map(c => c.title)
      .join(", ")}`
  );

  // 7. Cover Image Resolution
  let mainImageAssetRef = "";
  if (fm.mainImage) {
    const imagePath = String(fm.mainImage).trim();
    if (imagePath.startsWith("image-")) {
      mainImageAssetRef = imagePath;
      console.log(`✓ Using existing asset ID: ${mainImageAssetRef}`);
    } else {
      console.log(`Uploading cover image to Sanity CDN: ${imagePath}...`);
      try {
        mainImageAssetRef = await uploadImageAsset(
          imagePath,
          `${slug}-cover.jpg`
        );
        console.log(`✓ Cover image uploaded: ${mainImageAssetRef}`);
      } catch (err) {
        console.warn(
          `Warning: Failed to upload cover image (${err.message}). Continuing.`
        );
      }
    }
  }

  // 8. Markdown to PortableText Conversion
  console.log("Converting Markdown to Portable Text blocks...");
  const inlineImageUploader = async (url, alt, caption) => {
    try {
      const assetRef = await uploadImageAsset(url);
      return { assetRef };
    } catch (err) {
      console.warn(`Warning uploading inline image (${url}):`, err.message);
      return { assetRef: "" };
    }
  };
  const inlineVideoUploader = async (url, caption) => {
    try {
      const assetRef = await uploadVideoAsset(url);
      return { assetRef };
    } catch (err) {
      console.warn(`Warning uploading inline video (${url}):`, err.message);
      return { assetRef: "" };
    }
  };

  const body = await parseMarkdownToPortableText(
    markdownBody,
    inlineImageUploader,
    inlineVideoUploader
  );
  console.log(`✓ Generated ${body.length} Portable Text blocks.`);

  // 9. Construct Sanity Document
  const docId = isDraft ? `drafts.post-${slug}` : `post-${slug}`;
  if (!isDraft && !isForce) {
    const existingDocId = await querySanity(
      `*[_type == "post" && (_id == $id || slug.current == $slug)][0]._id`,
      { id: docId, slug }
    );
    if (existingDocId) {
      throw new Error(
        `A post with slug "${slug}" already exists (${existingDocId}). Re-run with --force to overwrite it.`
      );
    }
  }
  const doc = {
    _id: docId,
    _type: "post",
    title,
    slug: {
      _type: "slug",
      current: slug
    },
    excerpt,
    publishedAt,
    featured,
    author: {
      _type: "reference",
      _ref: authorDoc._id
    },
    categories: categoryDocs.map((c, i) => ({
      _type: "reference",
      _ref: c._id,
      _key: `cat_${i}`
    })),
    body
  };

  if (mainImageAssetRef) {
    doc.mainImage = {
      _type: "image",
      asset: {
        _type: "reference",
        _ref: mainImageAssetRef
      },
      alt: fm.mainImageAlt || title,
      caption: fm.mainImageCaption || undefined
    };
  }

  // 10. Mutate Sanity
  console.log(
    isDraft
      ? "Saving draft in Sanity..."
      : "Saving post to Sanity Content Lake..."
  );
  const mutateUrl = `https://${projectId}.api.sanity.io/v${apiVersion}/data/mutate/${dataset}`;
  const mutation = {
    mutations: [
      {
        createOrReplace: doc
      },
      ...(!isDraft ? [{ delete: { id: `drafts.post-${slug}` } }] : [])
    ]
  };

  const res = await fetch(mutateUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(mutation)
  });

  const mutateResult = await res.json();
  if (!res.ok) {
    throw new Error(`Sanity mutation failed: ${JSON.stringify(mutateResult)}`);
  }
  console.log(`✓ Saved to Sanity (Transaction: ${mutateResult.transactionId})`);

  // 11. Trigger Cache Revalidation
  const revalUrl = `${siteUrl}/api/revalidate`;
  console.log(`Sending cache revalidation request to: ${revalUrl}...`);
  try {
    const revRes = await fetch(revalUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sanity-webhook-secret": revalidateSecret || ""
      },
      body: JSON.stringify({
        _type: "post",
        slug: { current: slug }
      })
    });
    const revData = await revRes.json();
    console.log(`✓ Cache revalidation result:`, revData);
  } catch (err) {
    console.warn(`Warning: Cache revalidation error: ${err.message}`);
  }

  console.log(`\n======================================================`);
  if (isDraft) {
    console.log(`SUCCESS! Draft saved in Sanity:`);
    console.log(`Preview URL: ${siteUrl}/post/${slug}`);
    console.log(`Studio URL:  ${siteUrl}/studio/desk/post;${docId}`);
  } else {
    console.log(`SUCCESS! Post published to production:`);
    console.log(`Live URL: ${siteUrl}/post/${slug}`);
  }
  console.log(`======================================================\n`);
}

main().catch(err => {
  console.error(`\nPUBLISH ERROR: ${err.message}\n`);
  process.exit(1);
});
