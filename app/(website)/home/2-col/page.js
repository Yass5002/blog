import Container from "@/components/container";
import PostAlt from "@/components/postalt";
import { getAllPosts, getSettings } from "@/lib/sanity/client";

export const metadata = {
  title: "Home",
  robots: {
    index: false,
    follow: true
  }
};

export default async function HomeTwoColumnPage() {
  const [posts, settings] = await Promise.all([
    getAllPosts(),
    getSettings()
  ]);

  if (!posts || posts.length === 0) {
    return null;
  }

  const firstPost = posts[0];
  const remainingPosts = posts.slice(1);

  return (
    <Container>
      <div className="text-center">
        <h1 className="text-4xl font-bold text-gray-900 sm:text-5xl dark:text-white">
          {settings?.title || "Blog"}
        </h1>
        {settings?.description && (
          <h2 className="mt-6 px-10 text-xl font-medium text-gray-500">
            {settings.description}
          </h2>
        )}
      </div>

      <div className="mt-10 hidden lg:block lg:px-12">
        <h3 className="font-medium text-gray-600 dark:text-gray-400">
          Latest
        </h3>
      </div>

      <div className="grid gap-10 lg:mt-5 lg:gap-12 lg:px-12">
        <PostAlt
          post={firstPost}
          featured={true}
          aspect="landscape"
          preloadImage={true}
        />
      </div>

      {remainingPosts.length > 0 && (
        <>
          <div className="mt-10 hidden lg:block lg:px-12">
            <h3 className="font-medium text-gray-600 dark:text-gray-400">
              More Posts
            </h3>
          </div>

          <div className="mt-10 grid gap-10 md:grid-cols-2 lg:mt-5 lg:gap-12 lg:gap-y-16 lg:px-12">
            {remainingPosts.map(post => (
              <PostAlt key={post._id} post={post} aspect="landscape" />
            ))}
          </div>
        </>
      )}
    </Container>
  );
}
