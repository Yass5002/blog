import Link from "next/link";

export default function NotFoundContent() {
  return (
    <div className="relative flex min-h-[calc(100vh-280px)] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="relative flex flex-col items-center">
        {/* Background 404 watermark */}
        <span
          aria-hidden="true"
          className="pointer-events-none select-none text-[9rem] font-extrabold tracking-tighter text-gray-200/80 dark:text-gray-900/90 sm:text-[13rem] lg:text-[16rem] leading-none"
        >
          404
        </span>

        {/* Foreground message */}
        <div className="-mt-14 sm:-mt-20 lg:-mt-24 space-y-3">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl lg:text-5xl">
            Page not found
          </h1>
          <p className="max-w-md mx-auto text-sm text-gray-600 dark:text-gray-400 sm:text-base leading-relaxed">
            The page you were looking for doesn&apos;t exist or has been moved.
          </p>
          <div className="pt-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 transition-colors"
            >
              <svg
                className="w-4 h-4 shrink-0"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="2"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18"
                />
              </svg>
              <span>Back to posts</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
