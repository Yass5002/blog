import HomeMinimal from "@/app/(website)/home-minimal";
import { getAllPosts, getSettings } from "@/lib/sanity/client";

export const metadata = {
  title: "Home (Minimal)",
  robots: {
    index: false,
    follow: true
  }
};

export default async function HomeMinimalPage() {
  const [posts, settings] = await Promise.all([
    getAllPosts(),
    getSettings()
  ]);

  return <HomeMinimal title={settings?.title} posts={posts} />;
}
