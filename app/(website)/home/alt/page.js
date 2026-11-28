import Container from "@/components/container";
import PostAlt from "@/components/postalt";
import { getAllPosts } from "@/lib/sanity/client";

export const metadata = {
  title: "Home (Alternate)",
  robots: {
    index: false,
    follow: true
  }
};

export default async function HomeAltPage() {
  const posts = await getAllPosts();

  return (
    <Container>
      {posts && posts.length > 0 && (
        <>
          <div className="grid">
            <PostAlt
              post={posts[0]}
              featured={true}
              aspect="landscape"
              preloadImage={true}
            />
          </div>

          <div className="mt-20 grid gap-10 md:grid-cols-2 lg:gap-10 xl:grid-cols-3">
            {posts.slice(1).map(post => (
              <PostAlt key={post._id} post={post} aspect="landscape" />
            ))}
          </div>
        </>
      )}
    </Container>
  );
}
