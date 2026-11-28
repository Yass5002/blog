import Container from "@/components/container";
import Image from "next/image";
import Link from "next/link";
import { PortableText } from "@/lib/sanity/plugins/portabletext";
import { defaultProfile } from "@/config/profile";
import { urlForImage } from "@/lib/sanity/image";
import { GlobeAltIcon, EnvelopeIcon, LinkIcon } from "@heroicons/react/24/outline";

function ConnectIcon({ type }) {
  if (type === "github") {
    return (
      <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
      </svg>
    );
  }
  if (type === "linkedin") {
    return (
      <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      </svg>
    );
  }
  if (type === "portfolio") {
    return <GlobeAltIcon className="w-4 h-4 shrink-0 text-current" aria-hidden="true" />;
  }
  if (type === "email") {
    return <EnvelopeIcon className="w-4 h-4 shrink-0 text-current" aria-hidden="true" />;
  }
  if (type === "other" || type === "bio") {
    return <LinkIcon className="w-4 h-4 shrink-0 text-current" aria-hidden="true" />;
  }
  return <GlobeAltIcon className="w-4 h-4 shrink-0 text-current" aria-hidden="true" />;
}

export default function About({ author, settings }) {
  const profile = {
    ...defaultProfile,
    name: author?.name || defaultProfile.name,
    role: author?.focus || defaultProfile.role,
    location: author?.location || defaultProfile.location,
    avatar:
      (author?.image ? urlForImage(author.image)?.src : null) ||
      defaultProfile.avatar,
    connect: author?.connect?.length > 0 ? author.connect : defaultProfile.connect
  };

  const sanityBio = author?.bio?.length > 0 ? author.bio : null;

  return (
    <Container className="py-8 lg:py-12">
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-14 items-start">
        {/* Left Sidebar: Photo (Desktop only) + Connect Links */}
        <aside className="order-2 lg:order-none flex flex-col gap-6 w-full lg:w-64 lg:shrink-0 pt-4 lg:pt-0">
          {/* Desktop-only portrait photo */}
          <div className="hidden lg:block relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-gray-100 dark:bg-gray-800 border border-gray-200 dark:border-gray-800">
            <Image
              src={profile.avatar}
              alt={profile.name}
              fill
              priority
              sizes="256px"
              className="object-cover"
            />
          </div>

          {/* Connect Section */}
          {profile.connect?.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                Connect
              </h2>
              <ul className="space-y-1">
                {profile.connect.map(item => (
                  <li key={item.label}>
                    <Link
                      href={item.url}
                      target={item.url.startsWith("mailto:") ? "_self" : "_blank"}
                      rel={item.url.startsWith("mailto:") ? undefined : "me noopener noreferrer"}
                      className="group flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 hover:text-blue-600 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-blue-400 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <ConnectIcon type={item.type || item.label.toLowerCase()} />
                        {item.label}
                      </span>
                      <svg
                        className="w-3.5 h-3.5 text-gray-400 group-hover:text-blue-600 dark:text-gray-500 dark:group-hover:text-blue-400 transition-colors shrink-0"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M7 7h10v10" />
                        <path d="M7 17 17 7" />
                      </svg>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        {/* Main Column: Mobile Header (Avatar + Name) / Desktop Name + Narrative Story */}
        <div className="order-1 lg:order-none flex-1 min-w-0 space-y-6">
          <div className="flex items-center gap-4">
            {/* Mobile-only compact circular avatar tightly focused on face */}
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border border-gray-200 dark:border-gray-800 lg:hidden shadow-sm">
              <Image
                src={profile.avatar}
                alt={profile.name}
                fill
                priority
                sizes="64px"
                className="object-cover"
              />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-brand-primary dark:text-white lg:text-4xl">
              {profile.name}
            </h1>
          </div>

          <div className="space-y-5 text-base leading-relaxed text-gray-600 dark:text-gray-300 lg:text-lg">
            {sanityBio ? (
              <PortableText value={sanityBio} />
            ) : (
              profile.story.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))
            )}
          </div>
        </div>
      </div>
    </Container>
  );
}
