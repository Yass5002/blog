"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { cx } from "@/utils/all";
import type { TocHeading } from "@/lib/extractHeadings";

interface TableOfContentsProps {
  headings: TocHeading[];
  variant?: "desktop" | "mobile";
  breakpoint?: "lg" | "xl";
}

const SCROLL_OFFSET_PX = 128;

export default function TableOfContents({
  headings,
  variant = "desktop",
  breakpoint = "xl"
}: TableOfContentsProps) {
  const [activeId, setActiveId] = useState<string>(headings[0]?.id ?? "");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [indicator, setIndicator] = useState<{
    top: number;
    height: number;
  } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  useEffect(() => {
    if (!headings || headings.length < 2) return;

    let rafId = 0;

    const updateActiveHeading = () => {
      rafId = 0;
      const elements = headings
        .map(h => document.getElementById(h.id))
        .filter((el): el is HTMLElement => el !== null);

      if (elements.length === 0) return;

      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24;

      if (atBottom) {
        setActiveId(elements[elements.length - 1].id);
        return;
      }

      let current = elements[0].id;
      for (const el of elements) {
        if (el.getBoundingClientRect().top <= SCROLL_OFFSET_PX) {
          current = el.id;
        } else {
          break;
        }
      }

      setActiveId(current);
    };

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActiveHeading);
    };

    updateActiveHeading();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [headings]);

  useEffect(() => {
    if (variant !== "desktop" || !headings || headings.length < 2) {
      setIndicator(null);
      return;
    }

    const updateIndicator = () => {
      const container = listRef.current;
      const activeEl = linkRefs.current[activeId];
      if (!container || !activeEl) return;

      const containerRect = container.getBoundingClientRect();
      const linkRect = activeEl.getBoundingClientRect();
      if (linkRect.height <= 0) return;

      setIndicator({
        top: linkRect.top - containerRect.top,
        height: linkRect.height
      });
    };

    updateIndicator();

    const container = listRef.current;
    const ro =
      typeof ResizeObserver !== "undefined" && container
        ? new ResizeObserver(updateIndicator)
        : null;
    if (ro && container) {
      ro.observe(container);
    }
    window.addEventListener("resize", updateIndicator, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activeId, headings, variant]);

  if (!headings || headings.length < 2) {
    return null;
  }

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string
  ) => {
    const target = document.getElementById(id);
    if (!target) return;

    e.preventDefault();
    setActiveId(id);

    const scrollToTarget = () => {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", `#${id}`);
    };

    if (variant === "mobile" && mobileOpen) {
      // Wait one frame for the accordion collapse before measuring target coordinates.
      setMobileOpen(false);
      window.requestAnimationFrame(scrollToTarget);
    } else {
      setMobileOpen(false);
      scrollToTarget();
    }
  };

  const activeHeading =
    headings.find(h => h.id === activeId) ?? headings[0];

  if (variant === "mobile") {
    return (
      <nav
        aria-label="Table of contents"
        className={cx(
          "mb-6 rounded-lg border border-gray-200 bg-gray-50/70 dark:border-gray-800 dark:bg-gray-900/50",
          breakpoint === "lg" ? "lg:hidden" : "xl:hidden"
        )}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(open => !open)}
          aria-expanded={mobileOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-gray-800 dark:text-gray-200"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 text-xs font-bold uppercase tracking-[0.16em] text-gray-400 dark:text-gray-500">
              On this page
            </span>
            {activeHeading && (
              <span className="truncate text-[13px] text-gray-500 dark:text-gray-400">
                · {activeHeading.text}
              </span>
            )}
          </span>
          <ChevronDownIcon
            className={cx(
              "h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200",
              mobileOpen && "rotate-180"
            )}
          />
        </button>

        {mobileOpen && (
          <ul className="border-t border-gray-200 px-4 py-3 space-y-1.5 dark:border-gray-800">
            {headings.map(heading => {
              const isActive = heading.id === activeId;
              return (
                <li key={heading.id}>
                  <a
                    href={`#${heading.id}`}
                    onClick={e => handleLinkClick(e, heading.id)}
                    aria-current={isActive ? "location" : undefined}
                    className={cx(
                      "toc-link block rounded px-1 py-1 text-sm",
                      isActive
                        ? "font-semibold text-blue-600 dark:text-blue-400"
                        : "text-gray-600 dark:text-gray-400"
                    )}
                  >
                    {heading.text}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    );
  }

  return (
    <nav
      aria-label="Table of contents"
      className="sticky top-24 max-h-[calc(100vh-8rem)] overflow-y-auto pr-2"
    >
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-gray-400 dark:text-gray-500">
        On this page
      </p>
      <div ref={listRef} className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-px bg-gray-200 dark:bg-gray-800"
        />
        {indicator && (
          <div
            aria-hidden="true"
            className="toc-indicator pointer-events-none absolute left-0 top-0 h-px w-0.5 origin-top bg-blue-600 dark:bg-blue-400"
            style={{
              opacity: 1,
              transform: `translateY(${indicator.top}px) scaleY(${indicator.height})`
            }}
          />
        )}
        <ul className="space-y-1">
          {headings.map(heading => {
            const isActive = heading.id === activeId;
            return (
              <li key={heading.id}>
                <a
                  ref={el => {
                    linkRefs.current[heading.id] = el;
                  }}
                  href={`#${heading.id}`}
                  onClick={e => handleLinkClick(e, heading.id)}
                  aria-current={isActive ? "location" : undefined}
                  className={cx(
                    "toc-link relative block py-1 pl-4 text-sm leading-snug",
                    isActive
                      ? "font-semibold text-blue-600 dark:text-blue-400"
                      : "text-gray-500 dark:text-gray-400"
                  )}
                >
                  {!indicator && isActive && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-blue-600 dark:bg-blue-400"
                    />
                  )}
                  {heading.text}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
