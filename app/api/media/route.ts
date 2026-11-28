import { NextRequest, NextResponse } from "next/server";
import {
  getWriteClient,
  verifyApiSecret,
  uploadImageAssetFromBuffer,
  uploadImageAssetFromBase64,
  ApiValidationError,
  MAX_IMAGE_SIZE_BYTES
} from "@/lib/sanity/writeClient";

// GET /api/media - list uploaded image assets
export async function GET(req: NextRequest) {
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass an API key in the 'Authorization: Bearer <KEY>' or 'x-api-key: <KEY>' header."
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const rawLimit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limit = Math.min(
      50,
      Number.isFinite(rawLimit) && rawLimit >= 1 ? rawLimit : 20
    );
    const offset = (page - 1) * limit;

    const client = getWriteClient();
    const [assets, total] = await Promise.all([
      client.fetch(
        `*[_type == "sanity.imageAsset"] | order(_createdAt desc) [$offset...$end] {
          _id,
          _createdAt,
          url,
          originalFilename,
          mimeType,
          size,
          metadata {
            dimensions,
            lqip
          }
        }`,
        { offset, end: offset + limit }
      ),
      client.fetch(`count(*[_type == "sanity.imageAsset"])`)
    ]);

    return NextResponse.json({
      success: true,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      },
      assets: assets || []
    });
  } catch (err: any) {
    console.error("Error listing media:", err);
    return NextResponse.json(
      { success: false, error: "Server error." },
      { status: 500 }
    );
  }
}

// POST /api/media - upload a local image file (multipart, raw binary, or base64)
export async function POST(req: NextRequest) {
  try {
    if (!verifyApiSecret(req)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Unauthorized access. Pass an API key in the 'Authorization: Bearer <KEY>' or 'x-api-key: <KEY>' header."
        },
        { status: 401 }
      );
    }

    const contentLengthHeader = req.headers.get("content-length");
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      // Allow small multipart/base64 framing overhead above 10 MB, reject huge payloads up front
      if (
        Number.isFinite(declaredBytes) &&
        declaredBytes > MAX_IMAGE_SIZE_BYTES * 1.5 + 1024 * 1024
      ) {
        return NextResponse.json(
          { success: false, error: "Request payload exceeds maximum upload limit." },
          { status: 413 }
        );
      }
    }

    const contentType = req.headers.get("content-type") || "";
    let buffer: Buffer | null = null;
    let filename = req.headers.get("x-filename") || "";
    let alt = "";
    let caption = "";

    // 1. Handle multipart/form-data
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = (formData.get("file") || formData.get("image")) as
        | File
        | null;

      if (!file || typeof file === "string") {
        return NextResponse.json(
          {
            success: false,
            error:
              "No file found in form. Upload a file in the 'file' or 'image' field."
          },
          { status: 400 }
        );
      }

      alt = (formData.get("alt") as string) || "";
      caption = (formData.get("caption") as string) || "";
      filename = file.name || filename || `upload-${Date.now()}`;

      const arrayBuffer = await file.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
    }
    // 2. Handle JSON payload (Base64 or URL)
    else if (contentType.includes("application/json")) {
      let bodyData: any;
      try {
        bodyData = await req.json();
      } catch {
        return NextResponse.json(
          { success: false, error: "Invalid JSON format." },
          { status: 400 }
        );
      }

      alt = bodyData.alt || "";
      caption = bodyData.caption || "";
      filename = bodyData.filename || filename;

      if (bodyData.data && typeof bodyData.data === "string") {
        const uploaded = await uploadImageAssetFromBase64(
          bodyData.data,
          filename
        );
        return NextResponse.json(
          {
            success: true,
            message: "Image uploaded successfully.",
            asset: {
              _id: uploaded._id,
              url: uploaded.url,
              mimeType: uploaded.mimeType,
              size: uploaded.size,
              dimensions: uploaded.metadata?.dimensions,
              lqip: uploaded.metadata?.lqip,
              alt,
              caption
            }
          },
          { status: 201 }
        );
      } else {
        return NextResponse.json(
          {
            success: false,
            error:
              "Missing image data. In JSON format, pass a 'data' field with a Base64 Data URI."
          },
          { status: 400 }
        );
      }
    }
    // 3. Handle raw binary stream
    else if (
      contentType.startsWith("image/") ||
      contentType === "application/octet-stream"
    ) {
      const arrayBuffer = await req.arrayBuffer();
      buffer = Buffer.from(arrayBuffer);
      if (!filename) {
        const urlParams = new URL(req.url).searchParams;
        filename = urlParams.get("filename") || `upload-${Date.now()}`;
      }
    } else {
      return NextResponse.json(
        {
          success: false,
          error: `Unsupported Content-Type header: '${contentType}'. Use 'multipart/form-data', 'application/json', or raw 'image/*' stream.`
        },
        { status: 415 }
      );
    }

    if (!buffer || buffer.length === 0) {
      return NextResponse.json(
        { success: false, error: "Uploaded file is empty." },
        { status: 400 }
      );
    }

    const uploaded = await uploadImageAssetFromBuffer(
      buffer,
      filename
    );

    return NextResponse.json(
      {
        success: true,
        message: "Image file uploaded to Sanity CDN.",
        asset: {
          _id: uploaded._id,
          url: uploaded.url,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
          dimensions: uploaded.metadata?.dimensions,
          lqip: uploaded.metadata?.lqip,
          alt,
          caption
        }
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Error uploading media:", err);
    const isValidation = err instanceof ApiValidationError;
    let status = err?.statusCode || (isValidation ? 400 : 500);
    if (
      err?.message?.includes("Invalid image") ||
      err?.message?.includes("Unprocessable Entity") ||
      err?.statusCode === 422
    ) {
      status = 400;
    }
    return NextResponse.json(
      {
        success: false,
        error: isValidation || status === 400 ? err.message : "Error processing file."
      },
      { status }
    );
  }
}
