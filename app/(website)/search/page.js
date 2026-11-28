import Container from "@/components/container";
import PostList from "@/components/postlist";
import SearchInput from "@/components/ui/search";
import { searchPosts } from "@/lib/sanity/client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Search",
  alternates: {
    canonical: "/search"
  },
  robots: {
    index: false,
    follow: true
  }
};

export default async function SearchPage(props) {
  const searchParams = await props.searchParams;
  const q = searchParams?.q || "";
  const posts = q ? await searchPosts(q) : [];

  return (
    <Container>
      <div className="mx-auto max-w-xl">
        <form action="/search" method="GET">
          <SearchInput q={q} placeholder="Search posts..." />
        </form>
      </div>

      <div className="mt-14 flex items-center justify-center">
        <h1 className="text-xl font-semibold tracking-tight text-brand-primary dark:text-white lg:text-3xl lg:leading-tight">
          {q ? `Search results for "${q}"` : "Search posts"}
        </h1>
      </div>

      {posts && posts.length > 0 ? (
        <div className="mt-10 grid gap-10 md:grid-cols-2 lg:gap-10 xl:grid-cols-3">
          {posts.map(post => (
            <PostList key={post._id} post={post} aspect="square" />
          ))}
        </div>
      ) : q ? (
        <div className="mt-10 text-center text-gray-500">
          <p>No posts found for &ldquo;{q}&rdquo;. Try a different keyword.</p>
        </div>
      ) : null}
    </Container>
  );
}
