import crypto from "crypto";
import dns from "dns/promises";
import net from "net";
import http from "http";
import https from "https";
import type { IncomingMessage } from "http";
import { createClient } from "next-sanity";
import { apiVersion, dataset, projectId } from "./config";
import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";

export class ApiValidationError extends Error {
  statusCode = 400;
  constructor(message: string) {
    super(message);
    this.name = "ApiValidationError";
  }
}

export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif"
];

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Constant-time string comparison using SHA-256 digests so lengths do not leak.
 */
export function safeSecretEqual(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Expands any textual IPv6 address (including `::` shorthand and a trailing
 * dotted IPv4) into its 8 sixteen-bit groups. Returns null if malformed.
 */
function parseIPv6Groups(ip: string): number[] | null {
  let addr = ip;
  const dotted = addr.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    if (!net.isIPv4(dotted[2])) return null;
    const [a, b, c, d] = dotted[2].split(".").map(Number);
    addr = `${dotted[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }

  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;

  const groups = [
    ...head,
    ...(halves.length === 2 ? Array(missing).fill("0") : []),
    ...tail
  ].map(g => parseInt(g, 16));

  if (groups.length !== 8 || groups.some(g => Number.isNaN(g) || g < 0 || g > 0xffff)) {
    return null;
  }
  return groups;
}

const ipv4FromGroups = (hi: number, lo: number) =>
  `${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`;

/**
 * True for any address a public image host should never use. IPv6 forms that
 * embed an IPv4 address (mapped, NAT64, 6to4, SIIT) are unwrapped and judged by
 * the IPv4 they carry. Anything unparseable is rejected.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();

  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8 ("this network")
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
    if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
    if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    const g = parseIPv6Groups(cleanIp);
    if (!g) return true;
    const [g0, g1, g2, g3, g4, g5, g6, g7] = g;
    const embedded = ipv4FromGroups(g6, g7);
    const firstFiveZero = g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0;

    if (firstFiveZero && g5 === 0) return true; // ::/96: unspecified, loopback, IPv4-compatible
    if (firstFiveZero && g5 === 0xffff) return isPrivateOrReservedIp(embedded); // ::ffff:0:0/96 IPv4-mapped
    if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0xffff && g5 === 0) {
      return isPrivateOrReservedIp(embedded); // ::ffff:0:0:0/96 IPv4-translated (SIIT)
    }
    if (g0 === 0x64 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      return isPrivateOrReservedIp(embedded); // 64:ff9b::/96 NAT64
    }
    if (g0 === 0x64 && g1 === 0xff9b && g2 === 1) return true; // 64:ff9b:1::/48 local-use NAT64
    if (g0 === 0x2002) return isPrivateOrReservedIp(ipv4FromGroups(g1, g2)); // 2002::/16 6to4
    if (g0 === 0x2001 && g1 === 0) return true; // 2001::/32 Teredo
    if (g0 === 0x2001 && g1 === 0xdb8) return true; // 2001:db8::/32 documentation
    if (g0 === 0x100 && g1 === 0 && g2 === 0 && g3 === 0) return true; // 100::/64 discard
    if ((g0 & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((g0 & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((g0 & 0xffc0) === 0xfec0) return true; // fec0::/10 site-local (deprecated)
    if ((g0 & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    return false;
  }

  return true;
}

/**
 * Hosts the API may download images from. Defaults to the hosts the site already
 * trusts for next/image. Extend with IMAGE_HOST_ALLOWLIST (comma-separated;
 * subdomains match), or set it to "*" to allow any public host.
 */
const DEFAULT_IMAGE_HOSTS = [
  "cdn.sanity.io",
  "images.unsplash.com",
  "avatars.githubusercontent.com"
];

function getImageHostAllowlist(): string[] | null {
  const extra = (process.env.IMAGE_HOST_ALLOWLIST || "")
    .split(",")
    .map(h => h.trim().toLowerCase())
    .filter(Boolean);
  if (extra.includes("*")) return null;
  return [...DEFAULT_IMAGE_HOSTS, ...extra];
}

function isAllowedImageHost(hostname: string, allowed: string[]): boolean {
  return allowed.some(h => hostname === h || hostname.endsWith(`.${h}`));
}

export interface SafeTarget {
  url: URL;
  /**
   * Every address that passed validation. The socket may only connect to one of
   * these; the hostname is never resolved a second time.
   */
  addresses: Array<{ address: string; family: 4 | 6 }>;
}

/**
 * Validates that an external image URL uses http(s), contains no credentials,
 * does not target localhost/internal hostnames, and resolves only to public IPs.
 * Returns the validated IP so the caller can connect to it directly.
 */
export async function resolveSafeExternalUrl(rawUrl: string): Promise<SafeTarget> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ApiValidationError("Invalid image URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ApiValidationError("Only http and https image URLs are allowed.");
  }

  if (parsed.username || parsed.password) {
    throw new ApiValidationError("Credentials are not allowed in image URLs.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !hostname ||
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new ApiValidationError("Internal or local image URLs are not allowed.");
  }

  const allowlist = getImageHostAllowlist();
  if (allowlist && !isAllowedImageHost(hostname, allowlist)) {
    throw new ApiValidationError(
      `Image host "${hostname}" is not on the allowlist. Add it to IMAGE_HOST_ALLOWLIST (comma-separated) or set IMAGE_HOST_ALLOWLIST=* to allow any public host.`
    );
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new ApiValidationError("Private or reserved IP image URLs are not allowed.");
    }
    return {
      url: parsed,
      addresses: [{ address: hostname, family: net.isIPv6(hostname) ? 6 : 4 }]
    };
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new ApiValidationError(`Unable to resolve image host: ${hostname}`);
  }

  if (!records.length || records.some(r => isPrivateOrReservedIp(r.address))) {
    throw new ApiValidationError("Image host resolves to a restricted IP address.");
  }

  return {
    url: parsed,
    addresses: records.map(r => ({
      address: r.address,
      family: r.family === 6 ? (6 as const) : (4 as const)
    }))
  };
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  return (await resolveSafeExternalUrl(rawUrl)).url;
}

/**
 * GET `target.url`, but force the socket to the IPs that were already validated.
 * The hostname is still used for the Host header, TLS SNI and certificate
 * checks. Without this, `fetch` would resolve the name a second time and a
 * DNS-rebinding server could answer with a private address on that lookup.
 */
export function requestPinned(
  target: SafeTarget,
  signal: AbortSignal
): Promise<IncomingMessage> {
  const transport = target.url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = transport.request(
      target.url,
      {
        method: "GET",
        headers: {
          "User-Agent": "Blog-CMS-Ingestion/1.0",
          "Accept-Encoding": "identity"
        },
        signal,
        lookup: ((_host: string, options: any, callback: any) => {
          // Node's happy-eyeballs path asks for { all: true } and wants the list,
          // so it can fall back to IPv4 when IPv6 is unreachable. Every entry was
          // already validated as public.
          if (options && options.all) {
            callback(null, target.addresses);
          } else {
            callback(null, target.addresses[0].address, target.addresses[0].family);
          }
        }) as any
      },
      resolve
    );
    req.on("error", reject);
    req.end();
  });
}

/**
 * Downloads an external image with SSRF protection: every redirect hop is
 * re-validated, each connection is pinned to its validated IP, and the body is
 * streamed with a hard size cap under one 10 s deadline.
 */
export async function fetchExternalImage(imageUrl: string): Promise<Buffer> {
  const signal = AbortSignal.timeout(10_000);
  const maxRedirects = 3;
  let currentUrl = imageUrl;
  let res: IncomingMessage | null = null;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const target = await resolveSafeExternalUrl(currentUrl);
    try {
      res = await requestPinned(target, signal);
    } catch {
      throw new ApiValidationError(`Failed to fetch image from ${imageUrl}.`);
    }

    const status = res.statusCode ?? 0;
    if (status >= 300 && status < 400) {
      const location = res.headers.location;
      res.destroy();
      if (!location || hop === maxRedirects) {
        throw new ApiValidationError(
          `Image URL redirect limit exceeded or missing Location header.`
        );
      }
      currentUrl = new URL(location, target.url).toString();
      continue;
    }
    break;
  }

  if (!res || (res.statusCode ?? 0) < 200 || (res.statusCode ?? 0) >= 300) {
    const status = res?.statusCode ?? "unknown";
    res?.destroy();
    throw new ApiValidationError(
      `Failed to fetch image from ${imageUrl}: HTTP ${status}`
    );
  }

  const declaredBytes = Number(res.headers["content-length"]);
  if (Number.isFinite(declaredBytes) && declaredBytes > MAX_IMAGE_SIZE_BYTES) {
    res.destroy();
    throw new ApiValidationError(`Remote image size exceeds the 10 MB limit.`);
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    for await (const chunk of res) {
      totalBytes += (chunk as Buffer).length;
      if (totalBytes > MAX_IMAGE_SIZE_BYTES) {
        res.destroy();
        throw new ApiValidationError(`Remote image size exceeds the 10 MB limit.`);
      }
      chunks.push(chunk as Buffer);
    }
  } catch (err) {
    if (err instanceof ApiValidationError) throw err;
    throw new ApiValidationError(`Failed to read image from ${imageUrl}.`);
  }

  return Buffer.concat(chunks);
}

export function sanitizeFilename(rawName?: string): string {
  if (!rawName) return `upload-${Date.now()}.jpg`;
  const base = rawName.split(/[/\\]/).pop() || "upload";
  const lastDot = base.lastIndexOf(".");
  let name = lastDot > 0 ? base.slice(0, lastDot) : base;
  let ext = lastDot > 0 ? base.slice(lastDot + 1).toLowerCase() : "jpg";

  name = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/^-+|-+$/g, "");

  ext = ext.replace(/[^a-z0-9]/g, "");
  if (!ext || ext === "jpeg") ext = "jpg";

  return `${name || "upload"}.${ext}`;
}

export function detectMimeType(buffer: Buffer): string {
  if (buffer.length < 4) {
    throw new ApiValidationError("File is empty or corrupted (fewer than 4 bytes).");
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "image/png";
  }

  // GIF: 47 49 46 38
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    return "image/gif";
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  // AVIF / HEIF
  if (buffer.length >= 12) {
    const ftyp = buffer.slice(4, 12).toString("ascii");
    if (ftyp.includes("ftypavif") || ftyp.includes("ftypmif1")) {
      return "image/avif";
    }
  }

  throw new ApiValidationError(
    "Unsupported or corrupted image format. Allowed formats: JPEG, PNG, WebP, GIF, AVIF."
  );
}

export function getWriteClient() {
  const token = process.env.SANITY_API_WRITE_TOKEN;
  if (!token) {
    throw new Error(
      "Missing Sanity write token (SANITY_API_WRITE_TOKEN in environment variables)."
    );
  }

  return createClient({
    projectId,
    dataset,
    apiVersion,
    token,
    useCdn: false
  });
}

export function verifyApiSecret(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization") || "";
  const apiKeyHeader = req.headers.get("x-api-key") || "";

  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : authHeader.trim();
  const providedSecret = apiKeyHeader.trim() || bearerToken;
  const expectedSecret = process.env.POST_API_SECRET?.trim();

  return safeSecretEqual(providedSecret, expectedSecret);
}

export async function uploadImageAssetFromBuffer(
  buffer: Buffer,
  rawFilename?: string
): Promise<{
  _id: string;
  url: string;
  mimeType: string;
  size: number;
  metadata?: any;
}> {
  if (buffer.length === 0) {
    throw new ApiValidationError("Uploaded file is empty (0 bytes).");
  }

  if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
    throw new ApiValidationError(
      `File size (${(buffer.length / (1024 * 1024)).toFixed(
        1
      )} MB) exceeds the 10 MB limit.`
    );
  }

  const mimeType = detectMimeType(buffer);
  const cleanFilename = sanitizeFilename(rawFilename);

  const client = getWriteClient();
  const asset = await client.assets.upload("image", buffer, {
    filename: cleanFilename,
    contentType: mimeType
  });

  return {
    _id: asset._id,
    url: asset.url,
    mimeType: asset.mimeType || mimeType,
    size: asset.size || buffer.length,
    metadata: asset.metadata
  };
}

export async function uploadImageAssetFromBase64(
  base64String: string,
  filename?: string
): Promise<{
  _id: string;
  url: string;
  mimeType: string;
  size: number;
  metadata?: any;
}> {
  if (base64String.startsWith("data:")) {
    const match = base64String.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      throw new ApiValidationError("Invalid Base64 Data URI format.");
    }
    const buffer = Buffer.from(match[2], "base64");
    return await uploadImageAssetFromBuffer(buffer, filename);
  }

  const buffer = Buffer.from(base64String, "base64");
  return await uploadImageAssetFromBuffer(buffer, filename);
}

export async function uploadImageAssetFromUrl(
  imageUrl: string,
  filename?: string
): Promise<{ _id: string; url?: string }> {
  if (imageUrl.startsWith("image-")) {
    return { _id: imageUrl };
  }

  const sanityCdnMatch = imageUrl.match(
    /cdn\.sanity\.io\/images\/[^\/]+\/[^\/]+\/([a-zA-Z0-9]+-[0-9]+x[0-9]+-[a-z]+)/
  );
  if (sanityCdnMatch) {
    return { _id: `image-${sanityCdnMatch[1]}`, url: imageUrl };
  }

  if (imageUrl.startsWith("data:image/")) {
    const uploaded = await uploadImageAssetFromBase64(imageUrl, filename);
    return { _id: uploaded._id, url: uploaded.url };
  }

  const buffer = await fetchExternalImage(imageUrl);

  const cleanFilename =
    filename ||
    imageUrl.split("/").pop()?.split("?")[0] ||
    `upload-${Date.now()}.jpg`;

  const uploaded = await uploadImageAssetFromBuffer(buffer, cleanFilename);
  return { _id: uploaded._id, url: uploaded.url };
}

export async function resolveAuthor(identifier: string): Promise<{
  _id: string;
  name: string;
  slug: string;
}> {
  const client = getWriteClient();
  const trimmed = identifier.trim();

  const author = await client.fetch(
    `*[_type == "author" && (slug.current == $val || name == $val || _id == $val)][0]{
      _id,
      name,
      "slug": slug.current
    }`,
    { val: trimmed }
  );

  if (!author) {
    const allAuthors = await client.fetch(
      `*[_type == "author"]{ name, "slug": slug.current }`
    );
    const available = allAuthors
      .map((a: any) => `${a.name} (slug: ${a.slug})`)
      .join(", ");
    throw new ApiValidationError(
      `Author "${identifier}" not found. Available authors: ${available}`
    );
  }

  return author;
}

export async function resolveCategories(
  identifiers: string[]
): Promise<Array<{ _id: string; title: string; slug: string }>> {
  if (!identifiers || identifiers.length === 0) {
    throw new ApiValidationError("At least one category is required.");
  }

  const client = getWriteClient();
  const cleanIds = identifiers.map(i => i.trim()).filter(Boolean);

  const categories = await client.fetch(
    `*[_type == "category" && (slug.current in $vals || title in $vals || _id in $vals)]{
      _id,
      title,
      "slug": slug.current
    }`,
    { vals: cleanIds }
  );

  if (!categories || categories.length === 0) {
    const allCats = await client.fetch(
      `*[_type == "category"]{ title, "slug": slug.current }`
    );
    const available = allCats
      .map((c: any) => `${c.title} (slug: ${c.slug})`)
      .join(", ");
    throw new ApiValidationError(
      `Categories not found (${identifiers.join(", ")}). Available categories: ${available}`
    );
  }

  return categories;
}

export interface RevalidateParams {
  slug: string;
  oldSlug?: string;
  authorSlug?: string;
  categorySlugs?: string[];
}

export function revalidatePostCache({
  slug,
  oldSlug,
  authorSlug,
  categorySlugs = []
}: RevalidateParams) {
  try {
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/home/alt");
    revalidatePath("/home/minimal");
    revalidatePath("/home/lifestyle");
    revalidatePath("/home/2-col");

    if (slug) {
      revalidatePath(`/post/${slug}`);
      revalidatePath(`/post/minimal/${slug}`);
      revalidatePath(`/post/lifestyle/${slug}`);
      revalidatePath(`/post/sidebar/${slug}`);
    }

    if (oldSlug && oldSlug !== slug) {
      revalidatePath(`/post/${oldSlug}`);
      revalidatePath(`/post/minimal/${oldSlug}`);
      revalidatePath(`/post/lifestyle/${oldSlug}`);
      revalidatePath(`/post/sidebar/${oldSlug}`);
    }

    revalidatePath("/category", "layout");
    for (const catSlug of categorySlugs) {
      if (catSlug) {
        revalidatePath(`/category/${catSlug}`);
      }
    }

    if (authorSlug) {
      revalidatePath(`/author/${authorSlug}`);
    }
    revalidatePath("/about");
    revalidatePath("/search");
  } catch (err) {
    console.error("Cache revalidation error:", err);
  }
}
