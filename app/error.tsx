"use client";

import { useEffect } from "react";
import Link from "next/link";
import Container from "@/components/container";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <Container>
      <div className="mx-auto my-20 max-w-lg text-center">
        <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-red-600 dark:bg-red-950/50 dark:text-red-400">
          Error
        </span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-brand-primary dark:text-white lg:text-4xl">
          Something went wrong
        </h1>
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          An unexpected error occurred while loading this page.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-full bg-blue-600 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700">
            Try again
          </button>
          <Link
            href="/"
            className="rounded-full border border-gray-200 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700">
            Homepage
          </Link>
        </div>
      </div>
    </Container>
  );
}
