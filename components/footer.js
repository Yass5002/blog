import Link from "next/link";
import Container from "@/components/container";
import ThemeSwitch from "@/components/themeSwitch";

export default function Footer(props) {
  const siteOwner = props?.copyright || props?.title || "Yassine El Ouazzani";

  return (
    <footer className="mt-10 border-t border-gray-100 dark:border-gray-800">
      <Container className="!py-0">
        <div
          data-nosnippet
          className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-4">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Copyright © {new Date().getFullYear()} {siteOwner}
            </p>
            <Link
              href="/feed.xml"
              prefetch={false}
              className="text-xs text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400">
              RSS
            </Link>
            <a
              href="https://bio.yssn.tech/"
              target="_blank"
              rel="me noopener noreferrer"
              className="text-xs text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400">
              Links
            </a>
          </div>
          <ThemeSwitch />
        </div>
      </Container>
    </footer>
  );
}
