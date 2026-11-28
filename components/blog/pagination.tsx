import Link from "next/link";
import {
  ChevronLeftIcon,
  ChevronRightIcon
} from "@heroicons/react/24/outline";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  baseUrl?: string;
}

export default function Pagination({
  currentPage,
  totalPages,
  baseUrl = "/"
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const isFirstPage = currentPage <= 1;
  const isLastPage = currentPage >= totalPages;

  const getPageHref = (page: number) => {
    if (page <= 1) {
      return baseUrl;
    }
    return `${baseUrl}?page=${page}`;
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      if (currentPage > 3) {
        pages.push("...");
      }

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      for (let i = start; i <= end; i++) {
        if (!pages.includes(i)) {
          pages.push(i);
        }
      }

      if (currentPage < totalPages - 2) {
        pages.push("...");
      }

      if (!pages.includes(totalPages)) {
        pages.push(totalPages);
      }
    }

    return pages;
  };

  const pageNumbers = getPageNumbers();

  return (
    <nav
      className="mt-14 flex items-center justify-center gap-2"
      aria-label="Pagination">
      {isFirstPage ? (
        <span
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-400 opacity-50 cursor-not-allowed dark:border-gray-800 dark:bg-gray-900 dark:text-gray-600"
          aria-disabled="true">
          <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </span>
      ) : (
        <Link
          href={getPageHref(currentPage - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 hover:text-black dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Go to previous page">
          <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Previous</span>
        </Link>
      )}

      <div className="flex items-center gap-1">
        {pageNumbers.map((p, idx) => {
          if (p === "...") {
            return (
              <span
                key={`ellipsis-${idx}`}
                className="px-2 py-1 text-sm text-gray-400 dark:text-gray-500">
                …
              </span>
            );
          }

          const pageNum = p as number;
          const isCurrent = pageNum === currentPage;

          return isCurrent ? (
            <span
              key={pageNum}
              aria-current="page"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-sm font-semibold text-white shadow-sm dark:bg-emerald-600">
              {pageNum}
            </span>
          ) : (
            <Link
              key={pageNum}
              href={getPageHref(pageNum)}
              aria-label={`Go to page ${pageNum}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-700 transition hover:bg-gray-50 hover:text-black dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white">
              {pageNum}
            </Link>
          );
        })}
      </div>

      {isLastPage ? (
        <span
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm font-medium text-gray-400 opacity-50 cursor-not-allowed dark:border-gray-800 dark:bg-gray-900 dark:text-gray-600"
          aria-disabled="true">
          <span className="hidden sm:inline">Next</span>
          <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
        </span>
      ) : (
        <Link
          href={getPageHref(currentPage + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 hover:text-black dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white"
          aria-label="Go to next page">
          <span className="hidden sm:inline">Next</span>
          <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </nav>
  );
}
