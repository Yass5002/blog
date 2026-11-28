import Container from "@/components/container";
import PostList from "@/components/postlist";
import Pagination from "@/components/blog/pagination";

export default function HomePage({
  title,
  heroes = [],
  riverPosts = [],
  currentPage = 1,
  totalPages = 1
}) {
  const isFirstPage = currentPage <= 1;

  return (
    <Container>
      {isFirstPage && (
        <h1 className="sr-only">
          {title || "Yassine El Ouazzani"}
        </h1>
      )}

      {isFirstPage && heroes.length > 0 && (
        <div className="grid gap-10 md:grid-cols-2 lg:gap-10">
          {heroes.map((post, idx) => (
            <PostList
              key={post._id || `hero-${idx}`}
              post={post}
              aspect="landscape"
              preloadImage={idx === 0}
            />
          ))}
        </div>
      )}

      {!isFirstPage && (
        <div className="mb-8 flex items-center justify-between border-b border-gray-100 pb-4 dark:border-gray-800">
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-white">
            All Posts - Page {currentPage}
          </h1>
          <span className="text-xs font-medium uppercase tracking-wider text-gray-400 dark:text-gray-500">
            Page {currentPage} of {totalPages}
          </span>
        </div>
      )}

      {riverPosts.length > 0 ? (
        <div className={`${isFirstPage && heroes.length > 0 ? "mt-10 " : ""}grid gap-10 md:grid-cols-2 lg:gap-10 xl:grid-cols-3`}>
          {riverPosts.map(post => (
            <PostList key={post._id} post={post} aspect="square" />
          ))}
        </div>
      ) : heroes.length === 0 ? (
        <div className="py-28 max-w-xl mx-auto text-center">
          <blockquote className="space-y-3">
            <p className="text-xl md:text-2xl font-normal text-gray-800 dark:text-gray-200 leading-relaxed tracking-tight">
              &ldquo;Simplicity is prerequisite for reliability.&rdquo;
            </p>
            <footer className="text-sm font-mono text-gray-400 dark:text-gray-500">
              Edsger W. Dijkstra
            </footer>
          </blockquote>
        </div>
      ) : null}

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        baseUrl="/"
      />
    </Container>
  );
}
