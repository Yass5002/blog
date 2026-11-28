import Container from "@/components/container";
import PostAlt from "@/components/postalt";

export default function HomeMinimal({ title, posts = [] }) {
  return (
    <Container>
      <h1 className="sr-only">
        {title || "Yassine El Ouazzani"}
      </h1>

      {posts && posts.length > 0 ? (
        <div className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
          {posts.map((post, idx) => (
            <div
              key={post._id}
              className={idx === 0 ? "pb-12" : "py-12"}>
              <PostAlt
                post={post}
                aspect="landscape"
                featured={true}
                preloadImage={idx === 0}
              />
            </div>
          ))}
        </div>
      ) : (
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
      )}
    </Container>
  );
}
