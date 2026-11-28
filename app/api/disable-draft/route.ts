import { draftMode } from "next/headers";
import { redirect } from "next/navigation";

const SAFE_SLUG_RE = /^[a-zA-Z0-9_-]+$/;

export async function GET(request: Request) {
  (await draftMode()).disable();

  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug")?.trim();
  const target = slug && SAFE_SLUG_RE.test(slug) ? `/post/${slug}` : "/";

  redirect(target);
}
