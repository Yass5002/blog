import { defaultProfile } from "@/config/profile";

const GITHUB_AVATAR_HOST = "avatars.githubusercontent.com";

function getGithubUsername(): string | null {
  const link = defaultProfile.connect.find(c => c.type === "github");
  if (!link) return null;
  try {
    const [username] = new URL(link.url).pathname.split("/").filter(Boolean);
    return username || null;
  } catch {
    return null;
  }
}

/**
 * Returns the author's GitHub avatar URL, fetched from the public GitHub API.
 * The response is cached for one hour by the Next.js data cache, so the
 * unauthenticated rate limit is not a concern. Falls back to the local profile
 * image if GitHub is unreachable, rate-limited, or returns anything unexpected.
 */
export async function getGithubAvatarUrl(): Promise<string> {
  const fallback = defaultProfile.avatar;
  const username = getGithubUsername();
  if (!username) return fallback;

  try {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}`,
      {
        headers: { Accept: "application/vnd.github+json" },
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(4000)
      }
    );
    if (!res.ok) return fallback;

    const data = await res.json();
    if (typeof data?.avatar_url !== "string") return fallback;

    const avatar = new URL(data.avatar_url);
    if (avatar.protocol !== "https:" || avatar.hostname !== GITHUB_AVATAR_HOST) {
      return fallback;
    }
    avatar.searchParams.set("s", "192");
    return avatar.toString();
  } catch {
    return fallback;
  }
}
