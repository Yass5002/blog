import {
  bundledLanguages,
  bundledLanguagesAlias,
  codeToHtml
} from "shiki";
import CopyCodeButton from "./copy-code-button";

const LANGUAGE_ALIASES: Record<string, string> = {
  node: "javascript",
  nodejs: "javascript",
  js: "javascript",
  ts: "typescript",
  py: "python",
  flutter: "dart",
  kt: "kotlin",
  rs: "rust",
  golang: "go",
  "c++": "cpp",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  yml: "yaml",
  plaintext: "text",
  txt: "text"
};

function resolveShikiLanguage(rawLang?: string): string {
  if (!rawLang || typeof rawLang !== "string") return "text";
  const normalized = rawLang.trim().toLowerCase();
  const mapped = LANGUAGE_ALIASES[normalized] || normalized;

  if (
    mapped === "text" ||
    Object.prototype.hasOwnProperty.call(bundledLanguages, mapped) ||
    Object.prototype.hasOwnProperty.call(bundledLanguagesAlias, mapped)
  ) {
    return mapped;
  }

  return "text";
}

interface CodeBlockProps {
  code?: string;
  language?: string;
  filename?: string;
  highlightedLines?: number[];
}

export default async function CodeBlock({
  code = "",
  language,
  filename,
  highlightedLines
}: CodeBlockProps) {
  const safeCode = (typeof code === "string" ? code : "").replace(
    /(?:\r?\n)+$/,
    ""
  );
  const resolvedLang = resolveShikiLanguage(language);
  const displayLang = (language || resolvedLang || "text").toLowerCase();
  const highlightSet = new Set(
    Array.isArray(highlightedLines) ? highlightedLines : []
  );

  const html = await codeToHtml(safeCode, {
    lang: resolvedLang,
    themes: {
      light: "github-light",
      dark: "github-dark"
    },
    defaultColor: false,
    transformers:
      highlightSet.size > 0
        ? [
            {
              line(node, line) {
                if (highlightSet.has(line)) {
                  this.addClassToHast(node, "highlighted-line");
                }
              }
            }
          ]
        : undefined
  });

  return (
    <div className="not-prose my-6 overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-gray-800 dark:bg-[#0d1117]">
      <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-600 dark:border-gray-800 dark:bg-[#161b22] dark:text-gray-400">
        <div className="flex items-center gap-2 font-mono">
          {filename ? (
            <span className="font-medium text-gray-800 dark:text-gray-200">
              {filename}
            </span>
          ) : (
            <span className="uppercase tracking-wider">{displayLang}</span>
          )}
          {filename && (
            <span className="rounded bg-gray-200/70 px-1.5 py-0.5 text-[10px] uppercase dark:bg-gray-800">
              {displayLang}
            </span>
          )}
        </div>
        <CopyCodeButton code={safeCode} />
      </div>
      <div
        className="shiki-container overflow-x-auto text-sm leading-relaxed"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
