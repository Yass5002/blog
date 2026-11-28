import crypto from "crypto";
import { Schema } from "@sanity/schema";
import { htmlToBlocks } from "@portabletext/block-tools";
import { JSDOM } from "jsdom";
import { Marked } from "marked";
import { parse as parseYaml } from "yaml";
import {
  escapeHtmlAttr,
  escapeHtmlText,
  isSafeHref,
  sanitizeInlineHtmlString
} from "./sanitizeInlineHtml.mjs";

export function slugify(text: string): string {
  if (!text || typeof text !== "string") return "";

  const charMap: Record<string, string> = {
    ł: "l",
    Ł: "l",
    đ: "d",
    Đ: "d",
    ß: "ss",
    ø: "o",
    Ø: "o",
    æ: "ae",
    Æ: "ae"
  };

  return text
    .split("")
    .map(char => charMap[char] || char)
    .join("")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function randomKey(): string {
  return crypto.randomBytes(6).toString("hex");
}

export interface MarkDef {
  _key: string;
  _type: string;
  href?: string;
  reference?: {
    _type: "reference";
    _ref: string;
  };
}

export interface SpanNode {
  _type: "span";
  _key: string;
  text: string;
  marks: string[];
}

export function parseInlineMarks(
  text: string,
  markDefs: MarkDef[] = []
): SpanNode[] {
  if (!text) return [];

  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/;
  const boldItalicRegex = /(\*\*\*|___)(.+?)\1/;
  const boldRegex = /(\*\*|__)(.+?)\1/;
  const italicRegex = /(\*|_)(.+?)\1/;
  const strikeRegex = /~~(.+?)~~/;
  const codeRegex = /`([^`]+)`/;

  function tokenize(str: string, activeMarks: string[]): SpanNode[] {
    if (!str) return [];

    const patterns = [
      { type: "code", regex: codeRegex },
      { type: "link", regex: linkRegex },
      { type: "boldItalic", regex: boldItalicRegex },
      { type: "bold", regex: boldRegex },
      { type: "italic", regex: italicRegex },
      { type: "strike", regex: strikeRegex }
    ];

    let earliestMatch: RegExpMatchArray | null = null;
    let earliestPattern: { type: string; regex: RegExp } | null = null;

    for (const p of patterns) {
      const match = str.match(p.regex);
      if (
        match &&
        (earliestMatch === null || match.index! < earliestMatch.index!)
      ) {
        earliestMatch = match;
        earliestPattern = p;
      }
    }

    if (!earliestMatch || !earliestPattern) {
      return [
        {
          _type: "span",
          _key: randomKey(),
          text: str,
          marks: [...activeMarks]
        }
      ];
    }

    const result: SpanNode[] = [];
    const matchIndex = earliestMatch.index!;
    const matchText = earliestMatch[0];

    if (matchIndex > 0) {
      result.push({
        _type: "span",
        _key: randomKey(),
        text: str.slice(0, matchIndex),
        marks: [...activeMarks]
      });
    }

    if (earliestPattern.type === "link") {
      const linkText = earliestMatch[1];
      const linkHref = earliestMatch[2];
      const linkKey = randomKey();

      markDefs.push({
        _key: linkKey,
        _type: "link",
        href: linkHref
      });

      result.push(...tokenize(linkText, [...activeMarks, linkKey]));
    } else if (earliestPattern.type === "code") {
      result.push({
        _type: "span",
        _key: randomKey(),
        text: earliestMatch[1],
        marks: [...activeMarks, "code"]
      });
    } else if (earliestPattern.type === "boldItalic") {
      result.push(
        ...tokenize(earliestMatch[2], [...activeMarks, "strong", "em"])
      );
    } else if (earliestPattern.type === "bold") {
      result.push(...tokenize(earliestMatch[2], [...activeMarks, "strong"]));
    } else if (earliestPattern.type === "italic") {
      result.push(...tokenize(earliestMatch[2], [...activeMarks, "em"]));
    } else if (earliestPattern.type === "strike") {
      result.push(
        ...tokenize(earliestMatch[1], [...activeMarks, "strike-through"])
      );
    }

    const restIndex = matchIndex + matchText.length;
    if (restIndex < str.length) {
      result.push(...tokenize(str.slice(restIndex), activeMarks));
    }

    return result;
  }

  return tokenize(text, []);
}

const compiledSchema = Schema.compile({
  name: "default",
  types: [
    {
      name: "post",
      type: "document",
      fields: [{ name: "title", type: "string" }]
    },
    {
      name: "blogPost",
      type: "document",
      fields: [
        {
          name: "body",
          type: "array",
          of: [
            {
              type: "block",
              styles: [
                { title: "Normal", value: "normal" },
                { title: "H2", value: "h2" },
                { title: "H3", value: "h3" },
                { title: "H4", value: "h4" },
                { title: "H5", value: "h5" },
                { title: "H6", value: "h6" },
                { title: "Quote", value: "blockquote" }
              ],
              lists: [
                { title: "Bullet", value: "bullet" },
                { title: "Numbered", value: "number" }
              ],
              marks: {
                decorators: [
                  { title: "Strong", value: "strong" },
                  { title: "Emphasis", value: "em" },
                  { title: "Code", value: "code" },
                  { title: "Underline", value: "underline" },
                  { title: "Strike", value: "strike-through" },
                  { title: "Keyboard", value: "kbd" },
                  { title: "Subscript", value: "sub" },
                  { title: "Superscript", value: "sup" },
                  { title: "Mark", value: "mark" }
                ],
                annotations: [
                  {
                    title: "URL",
                    name: "link",
                    type: "object",
                    fields: [{ title: "URL", name: "href", type: "url" }]
                  },
                  {
                    title: "Internal Link",
                    name: "internalLink",
                    type: "object",
                    fields: [
                      {
                        title: "Reference",
                        name: "reference",
                        type: "reference",
                        to: [{ type: "post" }]
                      }
                    ]
                  }
                ]
              }
            },
            {
              name: "image",
              type: "object",
              fields: [
                { name: "alt", type: "string" },
                { name: "caption", type: "string" }
              ]
            },
            {
              name: "video",
              type: "object",
              fields: [
                { name: "caption", type: "string" },
                { name: "url", type: "url" }
              ]
            },
            {
              type: "object",
              name: "code",
              fields: [
                { name: "code", type: "text" },
                { name: "language", type: "string" },
                { name: "filename", type: "string" },
                {
                  name: "highlightedLines",
                  type: "array",
                  of: [{ type: "number" }]
                }
              ]
            },
            {
              type: "object",
              name: "embed",
              fields: [
                { name: "url", type: "url" },
                { name: "height", type: "number" }
              ]
            },
            {
              type: "object",
              name: "tables",
              fields: [
                {
                  name: "table",
                  type: "object",
                  fields: [
                    {
                      name: "rows",
                      type: "array",
                      of: [
                        {
                          name: "tableRow",
                          type: "object",
                          fields: [
                            {
                              name: "cells",
                              type: "array",
                              of: [{ type: "string" }]
                            }
                          ]
                        }
                      ]
                    }
                  ]
                },
                {
                  name: "alignments",
                  type: "array",
                  of: [{ type: "string" }]
                }
              ]
            },
            {
              type: "object",
              name: "break",
              fields: [
                {
                  name: "style",
                  type: "string"
                }
              ]
            },
            {
              type: "object",
              name: "callout",
              fields: [
                { name: "type", type: "string" },
                { name: "title", type: "string" },
                { name: "text", type: "text" },
                {
                  name: "items",
                  type: "array",
                  of: [{ type: "string" }]
                }
              ]
            }
          ]
        }
      ]
    }
  ]
});

const blockContentType = (compiledSchema.get("blogPost") as any).fields.find(
  (f: any) => f.name === "body"
).type;

export type ImageUploader = (
  url: string,
  alt: string,
  caption?: string
) => Promise<{ assetRef: string }>;

export type MediaUploader = (
  url: string,
  caption?: string
) => Promise<{ assetRef: string }>;

function isVideoAssetSrc(src: string): boolean {
  return /\.(mp4|webm|mov)(?:[?#].*)?$/i.test(src.trim());
}

const HEADING_STYLE_MAP: Record<string, string> = {
  h1: "h2",
  h5: "h5",
  h6: "h6"
};

const INLINE_DECORATOR_MAP: Record<string, string> = {
  kbd: "kbd",
  sub: "sub",
  sup: "sup",
  mark: "mark"
};

const CALLOUT_ALERT_TYPE_MAP: Record<string, string> = {
  warning: "warning",
  caution: "caution",
  summary: "summary",
  "tl;dr": "summary",
  note: "info",
  tip: "info",
  important: "info",
  info: "info",
  example: "example"
};

function stripFrontmatter(raw: string): string {
  const normalized = raw.replace(/\r\n?/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n+|$)/);
  if (!match) return normalized;

  const candidate = match[1];
  if (!candidate.trim()) {
    return normalized.slice(match[0].length);
  }

  try {
    const parsed = parseYaml(candidate);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return normalized.slice(match[0].length);
    }
  } catch {
    // Not valid YAML frontmatter (e.g. horizontal rules wrapping Markdown)
  }

  return normalized;
}

function expandHighlightedLines(raw: string): number[] {
  const result = new Set<number>();
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start > 0 && end >= start && end - start <= 500) {
        for (let i = start; i <= end; i++) result.add(i);
      }
      continue;
    }
    const single = Number(trimmed);
    if (Number.isInteger(single) && single > 0) {
      result.add(single);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

function parseFenceInfo(info?: string): {
  language: string;
  filename?: string;
  highlightedLines: number[];
} {
  const raw = (info || "").trim();
  if (!raw) return { language: "text", highlightedLines: [] };

  const langMatch = raw.match(/^([^\s{]+)/);
  const language = langMatch ? langMatch[1] : "text";
  const rest = langMatch ? raw.slice(langMatch[0].length) : raw;

  const fileMatch = rest.match(
    /(?:^|\s)(?:title|filename)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s}]+))/i
  );
  const filename = fileMatch
    ? (fileMatch[1] ?? fileMatch[2] ?? fileMatch[3] ?? "").trim() || undefined
    : undefined;

  const linesMatch = rest.match(/\{([\d,\s-]+)\}/);
  const highlightedLines = linesMatch
    ? expandHighlightedLines(linesMatch[1])
    : [];

  return { language, filename, highlightedLines };
}

function isEmbedUrl(url: string): boolean {
  return /^(https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/|open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(?:track|album|playlist|episode|show)\/)[^\s]+)$/i.test(
    url
  );
}

function addDecoratorToNodes(nodes: any[], mark: string): any[] {
  return nodes.map(node => {
    if (node && node._type === "span") {
      const marks = Array.isArray(node.marks) ? node.marks : [];
      return marks.includes(mark)
        ? node
        : { ...node, marks: [...marks, mark] };
    }
    return node;
  });
}

function removeHtmlCommentsOutsideCode(root: any): void {
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, 128 /* NodeFilter.SHOW_COMMENT */);
  const comments: any[] = [];
  let node: any;
  while ((node = walker.nextNode())) {
    comments.push(node);
  }
  for (const comment of comments) {
    comment.parentNode?.removeChild(comment);
  }
}

export async function parseMarkdownToPortableText(
  markdown: string,
  imageUploader?: ImageUploader,
  videoUploader?: MediaUploader
): Promise<any[]> {
  if (!markdown || !markdown.trim()) return [];

  const cleanMarkdown = stripFrontmatter(markdown).trim();
  if (!cleanMarkdown) return [];

  const mdInstance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      code({ text, lang }: { text: string; lang?: string }) {
        const meta = parseFenceInfo(lang);
        const attrs = [
          `class="language-${escapeHtmlAttr(meta.language)}"`,
          meta.filename
            ? `data-filename="${escapeHtmlAttr(meta.filename)}"`
            : "",
          meta.highlightedLines.length > 0
            ? `data-highlighted-lines="${meta.highlightedLines.join(",")}"`
            : ""
        ]
          .filter(Boolean)
          .join(" ");
        return `<pre><code ${attrs}>${escapeHtmlText(text)}</code></pre>\n`;
      }
    }
  });

  const html = mdInstance.parse(cleanMarkdown) as string;

  const taskNonce = `__PT_TASK_${randomKey()}__`;
  const olStartNonce = `__PT_OLSTART_${randomKey()}__`;

  const dom = new JSDOM(html);
  const doc = dom.window.document;

  removeHtmlCommentsOutsideCode(doc.body);

  // Strip unsafe hrefs before htmlToBlocks converts <a> tags into link markDefs.
  doc.querySelectorAll("a").forEach((anchor: any) => {
    const href = anchor.getAttribute("href") || "";
    if (!isSafeHref(href)) {
      const parent = anchor.parentNode;
      if (!parent) return;
      while (anchor.firstChild) {
        parent.insertBefore(anchor.firstChild, anchor);
      }
      parent.removeChild(anchor);
    }
  });

  // Preserve GFM task list checkboxes across @portabletext/block-tools conversion
  // without overriding built-in <li> handling (which computes nested list `level`).
  doc.querySelectorAll("li").forEach((li: any) => {
    const firstEl = li.firstElementChild;
    const directCheckbox =
      firstEl?.tagName?.toLowerCase() === "input" &&
      firstEl.getAttribute("type")?.toLowerCase() === "checkbox"
        ? firstEl
        : null;
    const pCheckbox =
      !directCheckbox &&
      firstEl?.tagName?.toLowerCase() === "p" &&
      firstEl.firstElementChild?.tagName?.toLowerCase() === "input" &&
      firstEl.firstElementChild.getAttribute("type")?.toLowerCase() ===
        "checkbox"
        ? firstEl.firstElementChild
        : null;
    const checkbox = directCheckbox || pCheckbox;
    if (!checkbox) return;

    const checked = checkbox.hasAttribute("checked");
    const parent = checkbox.parentNode;
    if (!parent) return;
    const nextSib = checkbox.nextSibling;
    if (nextSib && nextSib.nodeType === 3 && nextSib.nodeValue) {
      nextSib.nodeValue = nextSib.nodeValue.replace(/^\s+/, "");
    }
    const marker = doc.createTextNode(`${taskNonce}:${checked ? "1" : "0"} `);
    parent.insertBefore(marker, checkbox);
    parent.removeChild(checkbox);
  });

  // Preserve custom <ol start="N"> numbering on the first list item.
  doc.querySelectorAll("ol[start]").forEach((ol: any) => {
    const startNum = parseInt(ol.getAttribute("start") || "", 10);
    if (!Number.isInteger(startNum) || startNum <= 1) return;
    const firstLi = Array.from(ol.children).find(
      (c: any) => c.tagName?.toLowerCase() === "li"
    ) as any;
    if (!firstLi) return;
    const targetParent =
      firstLi.firstElementChild?.tagName?.toLowerCase() === "p"
        ? firstLi.firstElementChild
        : firstLi;
    const marker = doc.createTextNode(`${olStartNonce}:${startNum} `);
    targetParent.insertBefore(marker, targetParent.firstChild);
  });

  const preprocessedHtml = doc.body.innerHTML;

  const customRules = [
    {
      deserialize(el: any, next: any, block: any) {
        const tag = el.tagName?.toLowerCase();
        if (!tag || !HEADING_STYLE_MAP[tag]) return undefined;
        return block({
          _type: "block",
          style: HEADING_STYLE_MAP[tag],
          children: next(el.childNodes)
        });
      }
    },
    {
      deserialize(el: any, next: any) {
        const tag = el.tagName?.toLowerCase();
        if (!tag || !INLINE_DECORATOR_MAP[tag]) return undefined;
        return addDecoratorToNodes(
          next(el.childNodes),
          INLINE_DECORATOR_MAP[tag]
        );
      }
    },
    {
      deserialize(el: any, next: any, block: any) {
        if (!el.tagName || el.tagName.toLowerCase() !== "table") return undefined;
        const rows: any[] = [];
        const alignments: string[] = [];
        const trs = el.querySelectorAll("tr");
        trs.forEach((tr: any, rowIdx: number) => {
          const cells: string[] = [];
          tr.querySelectorAll("th, td").forEach((cell: any) => {
            if (rowIdx === 0) {
              const rawAlign = (
                cell.getAttribute("align") ||
                cell.style?.textAlign ||
                ""
              )
                .trim()
                .toLowerCase();
              alignments.push(
                rawAlign === "center" || rawAlign === "right" || rawAlign === "left"
                  ? rawAlign
                  : ""
              );
            }
            cells.push(sanitizeInlineHtmlString(cell.innerHTML.trim()));
          });
          if (cells.length > 0) {
            rows.push({
              _type: "tableRow",
              _key: randomKey(),
              cells
            });
          }
        });
        if (rows.length === 0) return undefined;
        const hasNonDefaultAlign = alignments.some(
          a => a === "center" || a === "right"
        );
        return block({
          _type: "tables",
          table: {
            _type: "table",
            rows
          },
          ...(hasNonDefaultAlign ? { alignments } : {})
        });
      }
    },
    {
      deserialize(el: any, next: any, block: any) {
        if (!el.tagName || el.tagName.toLowerCase() !== "pre") return undefined;
        const codeEl = el.querySelector("code");
        const code = codeEl ? codeEl.textContent : el.textContent;
        let language = "text";
        if (codeEl && codeEl.className) {
          const match = codeEl.className.match(/language-([^\s]+)/);
          if (match) language = match[1];
        }
        const filename = codeEl?.getAttribute("data-filename") || undefined;
        const rawLines = codeEl?.getAttribute("data-highlighted-lines") || "";
        const highlightedLines = rawLines
          ? rawLines
              .split(",")
              .map((n: string) => parseInt(n, 10))
              .filter((n: number) => Number.isInteger(n) && n > 0)
          : undefined;
        return block({
          _type: "code",
          code: code || "",
          language,
          ...(filename ? { filename } : {}),
          ...(highlightedLines && highlightedLines.length > 0
            ? { highlightedLines }
            : {})
        });
      }
    },
    {
      deserialize(el: any, next: any, block: any) {
        if (!el.tagName) return undefined;
        if (el.tagName.toLowerCase() === "p") {
          const text = el.textContent.trim();
          if (el.children.length === 0 && isEmbedUrl(text)) {
            return block({
              _type: "embed",
              url: text
            });
          }
          if (
            el.children.length === 1 &&
            el.children[0].tagName?.toLowerCase() === "a"
          ) {
            const href = el.children[0].getAttribute("href") || "";
            const linkText = (el.children[0].textContent || "").trim();
            if (isEmbedUrl(href) && (!linkText || linkText === href)) {
              return block({
                _type: "embed",
                url: href
              });
            }
          }
        }
        return undefined;
      }
    },
    {
      deserialize(el: any, next: any, block: any) {
        if (!el.tagName) return undefined;
        const tag = el.tagName.toLowerCase();

        const toMediaBlock = (
          src: string,
          alt: string,
          caption: string,
          forceVideo: boolean
        ) => {
          if (!src) return undefined;
          if (forceVideo || isVideoAssetSrc(src)) {
            return block({
              _type: "video",
              _rawSrc: src,
              caption: (caption || alt || "").trim() || undefined
            });
          }
          return block({
            _type: "image",
            _rawSrc: src,
            alt: alt || "",
            caption: caption || undefined
          });
        };

        const resolveVideoSrc = (videoEl: any) =>
          videoEl.getAttribute("src") ||
          videoEl.querySelector("source")?.getAttribute("src") ||
          "";

        if (tag === "img") {
          return toMediaBlock(
            el.getAttribute("src") || "",
            el.getAttribute("alt") || "",
            el.getAttribute("title") || "",
            false
          );
        }
        if (tag === "video") {
          return toMediaBlock(
            resolveVideoSrc(el),
            el.getAttribute("aria-label") || "",
            el.getAttribute("title") || "",
            true
          );
        }
        if (tag === "figure") {
          const figcaption = el.querySelector("figcaption");
          const video = el.querySelector("video");
          if (video) {
            return toMediaBlock(
              resolveVideoSrc(video),
              video.getAttribute("aria-label") || "",
              figcaption ? figcaption.textContent : video.getAttribute("title") || "",
              true
            );
          }
          const img = el.querySelector("img");
          if (img) {
            return toMediaBlock(
              img.getAttribute("src") || "",
              img.getAttribute("alt") || "",
              figcaption ? figcaption.textContent : img.getAttribute("title") || "",
              false
            );
          }
        }
        return undefined;
      }
    },
    {
      deserialize(el: any, next: any, block: any) {
        if (!el.tagName || el.tagName.toLowerCase() !== "hr") return undefined;
        return block({
          _type: "break",
          style: "divider"
        });
      }
    },
    {
      deserialize(el: any, next: any, block: any) {
        if (!el.tagName || el.tagName.toLowerCase() !== "blockquote") return undefined;

        const clone = el.cloneNode(true) as any;
        const firstP = clone.querySelector("p");
        const firstPText = firstP ? firstP.textContent.trim() : "";
        const alertMatch = firstPText.match(
          /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION|SUMMARY|INFO|EXAMPLE)\](?:\s|$)/i
        );
        const heading = clone.querySelector("h1, h2, h3, h4, h5, h6");
        const list = clone.querySelector("ul, ol");

        if (alertMatch || heading || list) {
          let title = "";
          let calloutType = "info";

          if (alertMatch) {
            const kind = alertMatch[1].toLowerCase();
            calloutType = CALLOUT_ALERT_TYPE_MAP[kind] || "info";
            title = kind.charAt(0).toUpperCase() + kind.slice(1);
            // Remove the [!ALERT] marker cleanly from firstP so it doesn't leak into body text.
            const firstTextNode = Array.from(firstP.childNodes).find(
              (n: any) => n.nodeType === 3 && /\[![A-Z]+\]/i.test(n.nodeValue || "")
            ) as any;
            if (firstTextNode) {
              firstTextNode.nodeValue = firstTextNode.nodeValue.replace(
                /^\s*\[!(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION|SUMMARY|INFO|EXAMPLE)\][ \t]*(?:\r?\n)?/i,
                ""
              );
            }
          }

          if (heading) {
            title = sanitizeInlineHtmlString(heading.innerHTML.trim());
            heading.parentNode?.removeChild(heading);
          } else if (!title && firstP) {
            const firstMeaningful = Array.from(firstP.childNodes).find(
              (n: any) => !(n.nodeType === 3 && !(n.nodeValue || "").trim())
            ) as any;
            if (firstMeaningful?.tagName?.toLowerCase() === "strong") {
              title = sanitizeInlineHtmlString(firstMeaningful.innerHTML.trim()).replace(
                /:\s*$/,
                ""
              );
              const nextNode = firstMeaningful.nextSibling;
              firstMeaningful.parentNode?.removeChild(firstMeaningful);
              if (nextNode && nextNode.nodeType === 3 && nextNode.nodeValue) {
                nextNode.nodeValue = nextNode.nodeValue.replace(/^\s*[:\-–—]?\s*/, "");
              }
            }
          }

          const items: string[] = [];
          const collectCalloutListItems = (listEl: any, depth: number) => {
            Array.from(listEl.children).forEach((li: any) => {
              if (li.tagName?.toLowerCase() !== "li") return;
              const liClone = li.cloneNode(true) as any;
              const childLists = Array.from(li.children).filter((c: any) =>
                ["ul", "ol"].includes(c.tagName?.toLowerCase())
              ) as any[];
              liClone.querySelectorAll("ul, ol").forEach((nested: any) => {
                nested.parentNode?.removeChild(nested);
              });
              const cleanLi = sanitizeInlineHtmlString(liClone.innerHTML.trim());
              if (cleanLi) {
                const prefix = depth > 0 ? `${"\u21B3 ".repeat(depth)}` : "";
                items.push(`${prefix}${cleanLi}`);
              }
              childLists.forEach((childList: any) => {
                collectCalloutListItems(childList, depth + 1);
              });
            });
          };
          const topLists = Array.from(clone.children).filter((c: any) =>
            ["ul", "ol"].includes(c.tagName?.toLowerCase())
          ) as any[];
          topLists.forEach((topList: any) => {
            collectCalloutListItems(topList, 0);
          });

          const paragraphs: string[] = [];
          clone.querySelectorAll("p").forEach((p: any) => {
            if (!p.closest("ul") && !p.closest("ol")) {
              const txt = sanitizeInlineHtmlString(p.innerHTML.trim());
              if (txt) {
                paragraphs.push(txt);
              }
            }
          });

          if (!alertMatch) {
            const plainTitle = title.replace(/<[^>]+>/g, "").toLowerCase();
            if (
              plainTitle.includes("summary") ||
              plainTitle.includes("tl;dr") ||
              plainTitle.includes("takeaway")
            ) {
              calloutType = "summary";
            }
          }

          return block({
            _type: "callout",
            type: calloutType,
            ...(title ? { title } : {}),
            text: paragraphs.join("\n\n") || undefined,
            items: items.length > 0 ? items : undefined
          });
        }

        // Regular blockquote: preserve multiple paragraphs without trailing newline noise.
        const ps = Array.from(clone.querySelectorAll("p")) as any[];
        if (ps.length > 0) {
          const children: any[] = [];
          ps.forEach((p: any, idx: number) => {
            const spans = next(p.childNodes);
            if (!spans || spans.length === 0) return;
            if (children.length > 0 && idx > 0) {
              children.push({
                _type: "span",
                _key: randomKey(),
                marks: [],
                text: "\n\n"
              });
            }
            children.push(...spans);
          });
          if (children.length > 0) {
            return block({
              _type: "block",
              style: "blockquote",
              children
            });
          }
        }

        return undefined;
      }
    }
  ];

  const rawBlocks = htmlToBlocks(preprocessedHtml, blockContentType, {
    rules: customRules,
    parseHtml: (h: string) => new JSDOM(h).window.document
  });

  const processedBlocks: any[] = [];

  for (const blk of rawBlocks as any[]) {
    if (!blk._key) {
      blk._key = randomKey();
    }

    if (blk._type === "block" && Array.isArray(blk.children) && blk.children.length > 0) {
      const stripSentinel = (prefix: string) => {
        for (let i = 0; i < blk.children.length; i++) {
          const child = blk.children[i];
          if (!child || child._type !== "span" || typeof child.text !== "string") {
            continue;
          }
          const re = new RegExp(`^${prefix}:(\\d+)\\s?`);
          const m = child.text.match(re);
          if (m) {
            child.text = child.text.slice(m[0].length);
            if (!child.text && blk.children.length > 1) {
              blk.children.splice(i, 1);
            }
            return m[1];
          }
          if (child.text.length > 0) break;
        }
        return null;
      };

      const startVal = stripSentinel(olStartNonce);
      if (startVal) {
        const parsed = parseInt(startVal, 10);
        if (parsed > 1) blk.listStart = parsed;
      }

      const taskVal = stripSentinel(taskNonce);
      if (taskVal !== null) {
        blk.checked = taskVal === "1";
      }
    }

    if ((blk._type === "image" || blk._type === "video") && blk._rawSrc) {
      let assetRef = "";
      try {
        if (blk._type === "image" && imageUploader) {
          const resolved = await imageUploader(
            blk._rawSrc,
            blk.alt,
            blk.caption
          );
          assetRef = resolved.assetRef;
        } else if (blk._type === "video" && videoUploader) {
          const resolved = await videoUploader(blk._rawSrc, blk.caption);
          assetRef = resolved.assetRef;
        }
      } catch (err) {
        console.error(`Error uploading markdown ${blk._type}:`, blk._rawSrc, err);
      }

      if (assetRef) {
        blk.asset = {
          _type: "reference",
          _ref: assetRef
        };
      } else if (blk._type === "video" && isSafeHref(blk._rawSrc)) {
        blk.url = blk._rawSrc;
      }
      delete blk._rawSrc;
    }

    if (blk.listItem && !blk.level) {
      blk.level = 1;
    }

    processedBlocks.push(blk);
  }

  function normalizeBlocks(blocks: any[]): any[] {
    return blocks.map(block => {
      if (!block || typeof block !== "object" || block._type !== "block") {
        return block;
      }

      const rawChildren = Array.isArray(block.children) ? block.children : [];
      const normalizedChildren = rawChildren.map((child: any) => {
        if (!child || typeof child !== "object") return child;
        if (child._type !== "span") return child;
        return {
          ...child,
          text: typeof child.text === "string" ? child.text : "",
          marks: Array.isArray(child.marks) ? child.marks : []
        };
      });

      if (normalizedChildren.length === 0) {
        return {
          ...block,
          children: [{ _type: "span", text: "", marks: [] }]
        };
      }

      return {
        ...block,
        children: normalizedChildren
      };
    });
  }

  function trimTrailingEmptyBlocks(blocks: any[]): any[] {
    const result = [...blocks];
    while (result.length > 0) {
      const last = result[result.length - 1];
      if (
        last &&
        last._type === "block" &&
        Array.isArray(last.children) &&
        last.children.every((c: any) => !c.text || !c.text.trim())
      ) {
        result.pop();
      } else {
        break;
      }
    }
    return result;
  }

  return normalizeBlocks(trimTrailingEmptyBlocks(processedBlocks));
}

export function extractExcerptFromMarkdown(
  markdown: string,
  maxLength = 220
): string {
  if (!markdown) return "";
  const cleaned = stripFrontmatter(markdown)
    .replace(/^#+\s+.+$/gm, "")
    .replace(/^```[\s\S]*?```/gm, "")
    .replace(/^>+\s+/gm, "")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_~`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length <= maxLength) return cleaned;
  const truncated = cleaned.slice(0, maxLength);
  const lastSpace = truncated.lastIndexOf(" ");
  return (lastSpace > 20 ? truncated.slice(0, lastSpace) : truncated) + "...";
}
