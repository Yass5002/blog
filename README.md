<div align="center">

<img src="app/icon.svg" alt="" width="72" height="72">

# yssn blog

**An API-first blog. Posts are published with one authenticated `POST` request; Sanity stores them, Next.js renders them.**

[![Live site](https://img.shields.io/badge/live-blog.yssn.tech-6c7cf0)](https://blog.yssn.tech)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![Sanity](https://img.shields.io/badge/Sanity-v3-F03E2F?logo=sanity&logoColor=white)](https://www.sanity.io)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)

[Overview](#overview) · [Publish a post](#publish-a-post) · [API reference](#api-reference) · [Markdown](#markdown-support) · [Run it locally](#run-it-locally) · [Deployment](#deployment)

</div>

## Overview

There is no editor to log in to. Writing goes through one HTTP API, so a post can come from `curl`, a script, or an AI agent. The API validates the request, converts Markdown to Portable Text, uploads the media, saves the document to Sanity, and clears the affected cached pages. Reading never touches the write path: pages render from Sanity with incremental static regeneration.

> [!NOTE]
> The design and what broke while building it are written up in [**A blog with no editor is an API with a front page**](https://blog.yssn.tech/post/a-blog-with-no-editor-is-an-api-with-a-front-page).

```mermaid
flowchart LR
  W["Writer (curl, script, AI agent)"] -->|POST /api/posts| A["API route"]
  A -->|save| S[("Sanity")]
  S -->|query| N["Next.js pages"]
  A -.->|revalidate| N
  N --> R["Reader"]
```

- **Full CRUD over HTTP** for posts and media, authenticated with a single secret.
- **Markdown in, typed blocks out**: tables, task lists, GitHub alerts, Mermaid, code with filenames and line highlights, images, video, and YouTube/Spotify embeds.
- **Hardened input handling**: constant-time secret comparison, SSRF-safe image downloads, an inline HTML allowlist, and rendering without `dangerouslySetInnerHTML`.
- **Self-revalidating**: every write refreshes the post, its author and category pages, the homepage layouts, search, sitemap, and feed.
- **Front end included**: five homepage layouts switchable from Sanity, alternate post templates, light/dark theme, search, RSS, sitemap, and JSON-LD.

## Publish a post

```bash
curl -X POST https://blog.yssn.tech/api/posts \
  -H "x-api-key: $POST_API_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "A post written in a terminal",
    "author": "yassine-el-ouazzani",
    "categories": ["engineering"],
    "mainImage": "https://images.unsplash.com/photo-...",
    "markdown": "## Hello\n\nBody in Markdown."
  }'
```

The response is `201 Created`:

```json
{
  "success": true,
  "message": "Post published successfully.",
  "post": {
    "_id": "…",
    "title": "A post written in a terminal",
    "slug": "a-post-written-in-a-terminal",
    "url": "https://blog.yssn.tech/post/a-post-written-in-a-terminal",
    "excerpt": "…",
    "publishedAt": "…",
    "author": { "name": "…", "slug": "yassine-el-ouazzani" },
    "categories": [{ "title": "…", "slug": "engineering" }]
  }
}
```

The same request can send a Markdown file with YAML frontmatter as the body:

```bash
curl -X POST https://blog.yssn.tech/api/posts \
  -H "Authorization: Bearer $POST_API_SECRET" \
  -H "Content-Type: text/markdown" \
  --data-binary @my-post.md
```

## API reference

### Authentication

Protected endpoints accept either header:

```http
Authorization: Bearer <POST_API_SECRET>
x-api-key: <POST_API_SECRET>
```

A missing or wrong secret returns `401`.

### Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/posts` | Yes | Create a post |
| `GET` | `/api/posts` | No | List published posts |
| `GET` | `/api/posts/:id` | No | Get a post by Sanity ID or slug |
| `PATCH` | `/api/posts/:id` | Yes | Update fields of a post |
| `DELETE` | `/api/posts/:id` | Yes | Delete a post |
| `POST` | `/api/media` | Yes | Upload an image |
| `GET` | `/api/media` | Yes | List image assets |
| `GET` | `/api/media/:id` | Yes | Get an image asset |
| `DELETE` | `/api/media/:id` | Yes | Delete an image asset |
| `POST` | `/api/revalidate` | Webhook secret | Cache revalidation, used by the Sanity webhook |

### `POST /api/posts`

The body can be `application/json`, `multipart/form-data`, or raw Markdown (`text/markdown`, `text/plain`, `application/x-yaml`) with frontmatter. Frontmatter inside a JSON `markdown` field is also read, and only fills fields the request left empty.

| Field | Required | Notes |
| --- | --- | --- |
| `title` | Yes | At least 5 characters |
| `author` | Yes | Author slug, name, or document ID; must already exist |
| `categories` | Yes | One or more category slugs or titles; must already exist |
| `mainImage` | Yes | Image URL, `data:image/…` base64 URI, Sanity asset ID (`image-…`), path under `public/` (`/img/…`), an object `{ url \| asset._ref, alt, caption }`, or a file field in multipart |
| `markdown` / `content` | Yes, or `body` | Markdown source, converted to Portable Text |
| `body` | Yes, or `markdown` | Portable Text blocks, stored as is |
| `slug` | No | Derived from the title; a numeric suffix is added if it is taken |
| `excerpt` | No | Derived from the Markdown |
| `publishedAt` | No | Defaults to now |
| `featured` | No | Boolean |

In multipart requests, `mainImageAlt` and `mainImageCaption` set the cover image's alt text and caption. Images found in the Markdown body are downloaded and uploaded to Sanity.

### `GET /api/posts`

Query parameters: `page`, `limit` (default 10, max 50), `category`, `author`, `search`. Add `includeDrafts=true` with a valid secret to include drafts. The response contains `posts` and `pagination` (`page`, `total`, `totalPages`, …).

### `PATCH /api/posts/:id`

Send only the fields to change: `title`, `slug`, `excerpt`, `featured`, `publishedAt`, `author`, `categories`, `mainImage`, and `markdown` or `body`. Set `updateSlugWithTitle: true` to regenerate the slug from a new title, and `autoExcerpt: true` to rebuild the excerpt from new Markdown. A slug that is already taken returns `409`.

### `POST /api/media`

Upload with `multipart/form-data` (`file` or `image`, plus optional `alt` and `caption`), a raw `image/*` body, or JSON with base64 data. Returns `201` with the asset `_id` and `url`, ready to use as `mainImage`.

> [!IMPORTANT]
> Images must be JPEG, PNG, WebP, GIF, or AVIF and at most 10 MB. The file type is checked from its bytes, not its name. Remote images are fetched only from `cdn.sanity.io`, `images.unsplash.com`, `avatars.githubusercontent.com`, and the hosts in `IMAGE_HOST_ALLOWLIST`. Private and reserved IP addresses are refused at every redirect hop.

### Errors

Every response has a `success` boolean, and failures include an `error` message. Status codes: `400` invalid input, `401` bad secret, `404` not found, `409` slug conflict, `413` payload too large, `415` unsupported content type.

## Markdown support

| Markdown | Stored and rendered as |
| --- | --- |
| ```` ```ts title="app.ts" {2-4} ```` | Code block with language, filename, and highlighted lines (Shiki) |
| ```` ```mermaid ```` | Mermaid diagram, redrawn when the theme changes |
| `> [!NOTE]`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`, `SUMMARY`, `INFO`, `EXAMPLE` | Callout |
| `![alt](image.png "caption")` | Image uploaded to Sanity, with caption |
| `![alt](clip.mp4)` or `<video>` | Video player (`.mp4`, `.webm`, `.mov`) |
| A YouTube or Spotify URL alone on a line | Embedded player |
| GFM tables and `- [ ]` task lists | Table block and checklist |

Inline HTML in table cells and callouts is limited to `strong`, `b`, `em`, `i`, `code`, `br`, and `a`. Links survive only with a relative, anchor, `http(s):`, or `mailto:` target.

## Run it locally

### Prerequisites

- [Node.js](https://nodejs.org) 22.6 or newer (`publish:post` uses `--experimental-strip-types`)
- [pnpm](https://pnpm.io)
- A [Sanity](https://www.sanity.io) project and a write token

### Setup

```bash
git clone https://github.com/Yass5002/blog.git
cd blog
pnpm install
cp .env.local.example .env.local   # fill in the values below
pnpm dev
```

The site and API run at http://localhost:3000.

> [!TIP]
> On an empty dataset, run `pnpm sync:sanity` to create the author and site settings documents. Its values are hard-coded for this blog, so edit `scripts/sync-sanity.mjs` before using it on another project. It never changes the homepage layout.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | Yes | Sanity project ID |
| `SANITY_API_WRITE_TOKEN` | Yes, for writes | Token the API and scripts use to write to Sanity |
| `POST_API_SECRET` | Yes, for writes | Secret clients send to the write endpoints |
| `SANITY_REVALIDATE_SECRET` | Yes, in production | Secret for `/api/revalidate` and `/api/draft` |
| `NEXT_PUBLIC_SITE_URL` / `SITE_URL` | Yes, in production | Public URL used in responses, metadata, sitemap, and feed |
| `NEXT_PUBLIC_SANITY_DATASET` | No | Dataset (default `production`) |
| `NEXT_PUBLIC_SANITY_API_VERSION` | No | Sanity API version (default `2023-03-25`) |
| `SANITY_API_READ_TOKEN` | No | Reads drafts in draft mode |
| `IMAGE_HOST_ALLOWLIST` | No | Extra image hosts, comma-separated; `*` allows any public host |
| `HOMEPAGE_LAYOUT` | No | Layout used when none is set in Sanity |
| `ALLOW_PREVIEW_DRAFTS` | No | `true` serves drafts on every request when a read token is set |
| `SANITY_STUDIO_PROJECT_ID` | No | Project ID for `pnpm sanity` |
| `NEXT_PUBLIC_SANITY_PROJECT_TITLE` | No | Studio title |

### Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm lint` | Run ESLint |
| `pnpm publish:post <file> [--draft] [--force]` | Publish a local Markdown file directly to Sanity |
| `pnpm sync:sanity` | Create or update the author and settings documents |
| `pnpm sanity` | Run Sanity Studio standalone |

`publish:post` writes to Sanity with the write token, without going through the HTTP API. It reads the same frontmatter fields, uploads local images and videos, and then calls `/api/revalidate`. Without `--force`, it refuses to overwrite an existing slug; with `--draft`, it saves a Sanity draft instead.

## Front end

| Route | Description |
| --- | --- |
| `/` | Homepage in the layout chosen in Sanity settings: `default`, `minimal`, `alt`, `lifestyle`, or `2-col` |
| `/post/:slug` | Post with table of contents, reading time, and related posts |
| `/post/{minimal,sidebar,lifestyle}/:slug` | Alternate post templates (`noindex`) |
| `/category/:slug`, `/author/:slug` | Archives |
| `/about`, `/search` | About page and full-text search |
| `/feed.xml` (or `/rss.xml`), `/sitemap.xml`, `/robots.txt` | Feeds and crawler files |
| `/studio` | Embedded Sanity Studio, for settings and manual edits |

```text
app/api/        Posts, media, revalidate, and draft-mode route handlers
app/(website)/  Public pages and layouts
lib/            Markdown converter, HTML sanitizer, Sanity client, write client, schemas
components/     UI; components/blog holds code blocks, ToC, Mermaid, video player
scripts/        publish-post and sync-sanity
```

## Deployment

The site is deployed on [Vercel](https://vercel.com).

1. Import the repository and set the environment variables above.
2. In Sanity, add a webhook that sends `POST` to `https://<domain>/api/revalidate` with the header `x-sanity-webhook-secret: <SANITY_REVALIDATE_SECRET>` and a projection containing `_type` and `slug`. This covers edits made in the Studio; API writes revalidate on their own.
3. Add the domain to the Sanity project's CORS origins so `/studio` can sign in.

> [!NOTE]
> Preview deployments (`VERCEL_ENV=preview`) send `X-Robots-Tag: noindex, nofollow` and serve a `Disallow: /` robots.txt.
