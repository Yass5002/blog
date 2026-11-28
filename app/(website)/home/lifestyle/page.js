import Container from "@/components/container";
import Featured from "@/components/featured";
import PostList from "@/components/postlist";
import { getAllPosts } from "@/lib/sanity/client";

export const metadata = {
  title: "Home (Lifestyle)",
  robots: {
    index: false,
    follow: true
  }
};

export default async function HomeLifestylePage() {
  const posts = await getAllPosts();

  if (!posts || posts.length === 0) {
    return null;
  }

  const heroPost = posts[0];
  const featuredFirst = posts[1];
  const featuredRest = posts.slice(2, 7);
  const latestPosts = posts.slice(7);

  return (
    <>
      {heroPost && <Featured post={heroPost} pathPrefix="lifestyle" />}

      <Container large>
        {featuredFirst && (
          <>
            <div className="mt-10 flex items-center justify-center">
              <h2 className="text-2xl font-bold dark:text-white">
                Featured Posts
              </h2>
            </div>

            <div className="mb-20 mt-10 grid gap-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-10">
              <div className="md:col-span-2 md:row-span-2">
                <PostList
                  post={featuredFirst}
                  aspect="custom"
                  pathPrefix="lifestyle"
                  fontWeight="normal"
                  fontSize="large"
                  preloadImage={true}
                />
              </div>
              {featuredRest.map(post => (
                <PostList
                  key={post._id}
                  post={post}
                  aspect="square"
                  pathPrefix="lifestyle"
                  fontWeight="normal"
                />
              ))}
            </div>
          </>
        )}

        {latestPosts.length > 0 && (
          <>
            <div className="mt-4 flex items-center justify-center">
              <h3 className="text-2xl font-bold dark:text-white">Latest Posts</h3>
            </div>

            <div className="mt-10 grid gap-10 md:grid-cols-2 lg:gap-10 xl:grid-cols-4">
              {latestPosts.map(post => (
                <PostList
                  key={post._id}
                  post={post}
                  aspect="square"
                  pathPrefix="lifestyle"
                  fontWeight="normal"
                />
              ))}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
