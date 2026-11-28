import { NextRequest, NextResponse } from "next/server";
import { getWriteClient, verifyApiSecret } from "@/lib/sanity/writeClient";

// GET /api/media/[id] - fetch asset details
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass an API key in the 'Authorization' or 'x-api-key' header."
        },
        { status: 401 }
      );
    }

    let id = params.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Missing asset identifier." },
        { status: 400 }
      );
    }

    if (!id.startsWith("image-")) {
      id = `image-${id}`;
    }

    const client = getWriteClient();
    const asset = await client.fetch(
      `*[_type == "sanity.imageAsset" && _id == $id][0] {
        _id,
        _createdAt,
        url,
        path,
        originalFilename,
        mimeType,
        size,
        metadata {
          dimensions,
          lqip,
          palette
        }
      }`,
      { id }
    );

    if (!asset) {
      return NextResponse.json(
        { success: false, error: `Asset not found for identifier "${id}".` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      asset
    });
  } catch (err: any) {
    console.error("Error fetching asset:", err);
    return NextResponse.json(
      { success: false, error: "Server error." },
      { status: 500 }
    );
  }
}

// DELETE /api/media/[id] - permanently delete asset from CDN
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass an API key in the 'Authorization' or 'x-api-key' header."
        },
        { status: 401 }
      );
    }

    let id = params.id;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "Missing asset identifier." },
        { status: 400 }
      );
    }

    if (!id.startsWith("image-")) {
      id = `image-${id}`;
    }

    const client = getWriteClient();
    const asset = await client.fetch(
      `*[_type == "sanity.imageAsset" && _id == $id][0]._id`,
      { id }
    );

    if (!asset) {
      return NextResponse.json(
        { success: false, error: `Asset "${id}" not found.` },
        { status: 404 }
      );
    }

    await client.delete(id);

    return NextResponse.json({
      success: true,
      message: `Asset "${id}" was permanently deleted from Sanity CDN.`
    });
  } catch (err: any) {
    console.error("Error deleting asset:", err);
    return NextResponse.json(
      { success: false, error: "Server error." },
      { status: 500 }
    );
  }
}
