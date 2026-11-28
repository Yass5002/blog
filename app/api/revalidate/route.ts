import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { safeSecretEqual } from "@/lib/sanity/writeClient";

const SAFE_SLUG_RE = /^[a-zA-Z0-9_-]+$/;

export async function POST(req: NextRequest) {
  try {
    const secret =
      req.headers.get("x-sanity-webhook-secret") ||
      req.nextUrl.searchParams.get("secret");
    const configuredSecret = process.env.SANITY_REVALIDATE_SECRET?.trim();

    if (!configuredSecret) {
      console.error("SANITY_REVALIDATE_SECRET is not configured.");
      return NextResponse.json(
        { message: "Revalidation secret is not configured" },
        { status: 500 }
      );
    }

    if (!safeSecretEqual(secret?.trim(), configuredSecret)) {
      return NextResponse.json(
        { message: "Invalid secret" },
        { status: 401 }
      );
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body may be empty if triggered manually
    }

    const { _type, slug } = body;
    const rawSlugStr =
      typeof slug === "string"
        ? slug
        : slug?.current || req.nextUrl.searchParams.get("slug");
    const slugStr =
      typeof rawSlugStr === "string" && SAFE_SLUG_RE.test(rawSlugStr)
        ? rawSlugStr
        : undefined;

    // Always revalidate homepage river, dynamic sitemap, and RSS feed
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/home/alt");
    revalidatePath("/home/minimal");
    revalidatePath("/home/lifestyle");
    revalidatePath("/home/2-col");

    // Settings update (site title, logos, spotlight pinned posts)
    if (_type === "settings") {
      revalidatePath("/", "layout");
      revalidatePath("/about");
    }

    // Revalidate specific post variants and related category feeds
    if (_type === "post") {
      if (slugStr) {
        revalidatePath(`/post/${slugStr}`);
        revalidatePath(`/post/minimal/${slugStr}`);
        revalidatePath(`/post/lifestyle/${slugStr}`);
        revalidatePath(`/post/sidebar/${slugStr}`);
      }
      revalidatePath("/category", "layout");
      revalidatePath("/search");
    }

    // Revalidate category pages
    if (_type === "category") {
      revalidatePath("/", "layout");
      if (slugStr) {
        revalidatePath(`/category/${slugStr}`);
      }
    }

    // Revalidate author pages
    if (_type === "author") {
      revalidatePath("/about");
      if (slugStr) {
        revalidatePath(`/author/${slugStr}`);
      }
    }

    return NextResponse.json({
      revalidated: true,
      now: Date.now(),
      type: _type || "all"
    });
  } catch (err: any) {
    console.error("Error revalidating:", err);
    return NextResponse.json(
      { message: "Error revalidating" },
      { status: 500 }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { message: "Method Not Allowed. Use POST for webhook revalidation." },
    { status: 405 }
  );
}
