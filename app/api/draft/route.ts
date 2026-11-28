import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { previewSecretId } from "@/lib/sanity/config";
import { getClient } from "@/lib/sanity/client";
import { singlequery } from "@/lib/sanity/groq";
import { safeSecretEqual } from "@/lib/sanity/writeClient";

const SAFE_SLUG_RE = /^[a-zA-Z0-9_-]+$/;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret")?.trim();
  const slug = searchParams.get("slug")?.trim();

  const expectedSecret = (
    process.env.SANITY_REVALIDATE_SECRET || previewSecretId
  )?.trim();

  if (!safeSecretEqual(secret, expectedSecret)) {
    return new Response("Invalid preview authorization token.", { status: 401 });
  }

  if (slug) {
    if (!SAFE_SLUG_RE.test(slug)) {
      return new Response("Invalid slug parameter.", { status: 400 });
    }

    const client = getClient(true);
    if (!client) {
      return new Response("Preview client is not configured.", { status: 503 });
    }

    const post = await client.fetch(singlequery, { slug });
    if (!post) {
      return new Response(`Post not found for slug: ${slug}`, { status: 404 });
    }

    (await draftMode()).enable();
    redirect(`/post/${slug}`);
  }

  (await draftMode()).enable();
  redirect("/");
}
