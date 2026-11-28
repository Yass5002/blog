import { urlForImage } from "@/lib/sanity/image";

export interface OgImage {
  url: string;
  width: number;
  height: number;
  /** True when the site logo is used because no real social image exists. */
  isLogo: boolean;
}

const MAX_WIDTH = 2000;

function fromSanity(source: any): Omit<OgImage, "isLogo"> | null {
  const img = urlForImage(source);
  if (!img?.src || !img.width || !img.height) return null;
  const width = Math.min(img.width, MAX_WIDTH);
  const height = Math.round((img.height * width) / img.width);
  return { url: img.src, width, height };
}

/**
 * Resolves the Open Graph image for a page.
 * Order: page-specific image -> Sanity OG image -> Sanity logo -> /img/logo.png.
 * The real image dimensions are returned so the metadata never lies about them.
 */
export function resolveOgImage(
  settings: any,
  siteUrl: string,
  preferred?: any
): OgImage {
  const real = fromSanity(preferred) ?? fromSanity(settings?.openGraphImage);
  if (real) return { ...real, isLogo: false };

  const logo = fromSanity(settings?.logo);
  if (logo) return { ...logo, isLogo: true };

  return {
    url: `${siteUrl}/img/logo.png`,
    width: 230,
    height: 80,
    isLogo: true
  };
}

export function ogImages(img: OgImage, alt: string) {
  return [{ url: img.url, width: img.width, height: img.height, alt }];
}

/** A logo is too small for a large summary card, so use the compact card. */
export function twitterCard(img: OgImage): "summary" | "summary_large_image" {
  return img.isLogo ? "summary" : "summary_large_image";
}
