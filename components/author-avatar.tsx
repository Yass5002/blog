import Image from "next/image";
import { getGithubAvatarUrl } from "@/lib/github";

interface AuthorAvatarProps {
  /** Rendered size in px, used for the `sizes` hint. Parent must be `relative` with a fixed size. */
  size: number;
  alt?: string;
}

/**
 * Author avatar sourced from the author's GitHub profile.
 * Fills its (relatively positioned) parent as a circle.
 */
export default async function AuthorAvatar({
  size,
  alt = ""
}: AuthorAvatarProps) {
  const src = await getGithubAvatarUrl();
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={`${size}px`}
      className="rounded-full object-cover"
    />
  );
}
