import { getSettings } from "@/lib/sanity/client";
import Footer from "@/components/footer";
import { urlForImage } from "@/lib/sanity/image";
import { resolveOgImage, ogImages, twitterCard } from "@/lib/ogImage";
import NavbarAlt from "@/components/navbaralt";
import MermaidRunner from "@/components/blog/mermaid-runner";
import { draftMode } from "next/headers";
import Link from "next/link";

async function sharedMetaData() {
  const settings = await getSettings();
  const siteUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Yassine El Ouazzani";
  const description = settings?.description || "";
  const og = resolveOgImage(settings, siteUrl);

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: `${siteTitle} | Blog`,
      template: `%s | ${siteTitle}`
    },
    description,
    alternates: {
      canonical: "./"
    },
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/icon.svg", type: "image/svg+xml" }
      ],
      apple: [{ url: "/apple-icon.png" }]
    },
    openGraph: {
      url: siteUrl,
      title: siteTitle,
      description,
      siteName: siteTitle,
      type: "website",
      images: ogImages(og, siteTitle)
    },
    twitter: {
      title: siteTitle,
      description,
      card: twitterCard(og),
      images: [og.url]
    },
    robots: {
      index: process.env.VERCEL_ENV !== "preview",
      follow: process.env.VERCEL_ENV !== "preview"
    }
  };
}

export async function generateMetadata() {
  return await sharedMetaData();
}

export default async function Layout({ children }) {
  const settings = await getSettings();

  const siteUrl = (
    settings?.url ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
  const siteTitle = settings?.title || "Yassine El Ouazzani";
  const description = settings?.description || "";
  const logoUrl = urlForImage(settings?.logo)?.src || `${siteUrl}/img/logo.png`;
  const ogImageUrl = resolveOgImage(settings, siteUrl).url;

  const organizationSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: siteTitle,
        description,
        publisher: {
          "@id": `${siteUrl}/#organization`
        },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/search?q={search_term_string}`,
          "query-input": "required name=search_term_string"
        }
      },
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: siteTitle,
        description,
        url: siteUrl,
        ...(logoUrl
          ? {
              logo: {
                "@type": "ImageObject",
                "@id": `${siteUrl}/#logo`,
                url: logoUrl,
                caption: siteTitle
              }
            }
          : {}),
        ...(ogImageUrl ? { image: ogImageUrl } : {}),
        ...(settings?.email ? { email: settings.email } : {}),
        ...(settings?.address
          ? {
              address: {
                "@type": "PostalAddress",
                streetAddress: settings.address
              }
            }
          : {})
      }
    ]
  };

  const isDraftMode = (await draftMode()).isEnabled;
  const isPreviewBranch = process.env.VERCEL_ENV === "preview";
  const showPreviewBanner = isDraftMode || isPreviewBranch;

  const previewBanner = showPreviewBanner ? (
    <div className="bg-amber-600 text-white text-xs font-semibold px-4 py-2 flex items-center justify-between">
      <span>
        {isPreviewBranch
          ? "Preview environment – draft posts are visible."
          : "Draft Mode is active – viewing draft content."}
      </span>
      {isDraftMode && (
        <Link
          href="/api/disable-draft"
          className="underline hover:text-amber-200 ml-4 whitespace-nowrap"
        >
          Exit preview
        </Link>
      )}
    </div>
  ) : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationSchema)
        }}
      />
      <NavbarAlt {...settings} banner={previewBanner} />

      <main id="main-content">{children}</main>

      <Footer {...settings} />
      <MermaidRunner />
    </>
  );
}
