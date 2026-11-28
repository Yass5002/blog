import React from "react";
import {
  decodeBasicEntities,
  escapeHtmlAttr,
  extractHrefAttr,
  isSafeHref,
  stripDangerousBlocks
} from "./sanitizeInlineHtml.mjs";

const ALLOWED_TAGS = new Set([
  "strong",
  "b",
  "em",
  "i",
  "u",
  "del",
  "s",
  "code",
  "kbd",
  "sub",
  "sup",
  "mark",
  "br",
  "a"
]);

export const INLINE_CODE_CLASS =
  "rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[0.875em] font-normal dark:bg-gray-800";

export const INLINE_KBD_CLASS =
  "rounded border border-gray-300 bg-gray-100 px-1.5 py-0.5 font-mono text-[0.8em] font-medium text-gray-800 shadow-[inset_0_-1px_0_rgba(0,0,0,0.12)] dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:shadow-[inset_0_-1px_0_rgba(255,255,255,0.12)]";

export const INLINE_MARK_CLASS =
  "rounded bg-yellow-100 px-1 py-0.5 text-gray-900 dark:bg-yellow-500/20 dark:text-yellow-100";

function normalizeInlineMarkdown(raw: string): string {
  // Never expand markdown syntax inside existing <code>...</code> tags or newly
  // created backtick spans; otherwise *foo* inside code becomes <em>foo</em>.
  const segments = raw.split(/(<\/?code\b[^>]*>)/gi);
  let codeDepth = 0;

  return segments
    .map(segment => {
      if (/^<code\b/i.test(segment)) {
        codeDepth++;
        return segment;
      }
      if (/^<\/code\b/i.test(segment)) {
        codeDepth = Math.max(0, codeDepth - 1);
        return segment;
      }
      if (codeDepth > 0) {
        return segment;
      }

      const parts = segment.split(/(<[^>]+>)/g);
      return parts
        .map(part => {
          if (part.startsWith("<") && part.endsWith(">")) return part;
          const codeSpans: string[] = [];
          let text = part.replace(/`([^`]+)`/g, (_m, inner) => {
            const idx = codeSpans.length;
            codeSpans.push(`<code>${inner}</code>`);
            return `\uE000CODE_${idx}\uE001`;
          });
          text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => {
            const cleanUrl = url.trim();
            return isSafeHref(cleanUrl)
              ? `<a href="${escapeHtmlAttr(cleanUrl)}">${label}</a>`
              : label;
          });
          text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
          text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
          text = text.replace(/~~([^~]+)~~/g, "<del>$1</del>");
          return text.replace(
            /\uE000CODE_(\d+)\uE001/g,
            (_m, idx) => codeSpans[Number(idx)] ?? ""
          );
        })
        .join("");
    })
    .join("");
}

interface StackFrame {
  tag: string;
  attrs?: { href?: string };
  children: React.ReactNode[];
}

/**
 * Parses safe inline HTML/markdown into React elements without dangerouslySetInnerHTML.
 */
export function renderSafeInlineHtml(raw: unknown): React.ReactNode {
  if (typeof raw !== "string" || !raw) return null;

  const stripped = stripDangerousBlocks(raw);
  const normalized = normalizeInlineMarkdown(stripped);

  const root: StackFrame = { tag: "root", children: [] };
  const stack: StackFrame[] = [root];
  const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g;
  let lastIndex = 0;
  let keyCounter = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      const textChunk = decodeBasicEntities(
        normalized.slice(lastIndex, match.index)
      );
      if (textChunk) {
        stack[stack.length - 1].children.push(textChunk);
      }
    }

    const isClosing = match[1] === "/";
    const tag = match[2].toLowerCase();
    const attrs = match[3] || "";

    if (ALLOWED_TAGS.has(tag)) {
      if (tag === "br") {
        if (!isClosing) {
          stack[stack.length - 1].children.push(
            <br key={`br-${keyCounter++}`} />
          );
        }
      } else if (!isClosing) {
        const href =
          tag === "a" ? extractHrefAttr(attrs) ?? undefined : undefined;
        stack.push({ tag, attrs: href ? { href } : undefined, children: [] });
      } else {
        let matchIdx = -1;
        for (let i = stack.length - 1; i >= 1; i--) {
          if (stack[i].tag === tag) {
            matchIdx = i;
            break;
          }
        }
        if (matchIdx !== -1) {
          while (stack.length > matchIdx) {
            const frame = stack.pop()!;
            const node = renderFrame(frame, keyCounter++);
            stack[stack.length - 1].children.push(node);
          }
        }
      }
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < normalized.length) {
    const tail = decodeBasicEntities(normalized.slice(lastIndex));
    if (tail) {
      stack[stack.length - 1].children.push(tail);
    }
  }

  while (stack.length > 1) {
    const frame = stack.pop()!;
    const node = renderFrame(frame, keyCounter++);
    stack[stack.length - 1].children.push(node);
  }

  return <>{root.children}</>;
}

function renderFrame(frame: StackFrame, key: number): React.ReactNode {
  const { tag, attrs, children } = frame;
  switch (tag) {
    case "strong":
    case "b":
      return <strong key={`s-${key}`}>{children}</strong>;
    case "em":
    case "i":
      return <em key={`e-${key}`}>{children}</em>;
    case "u":
      return (
        <span key={`u-${key}`} className="underline underline-offset-2">
          {children}
        </span>
      );
    case "del":
    case "s":
      return (
        <del key={`d-${key}`} className="line-through opacity-80">
          {children}
        </del>
      );
    case "code":
      return (
        <code key={`c-${key}`} className={INLINE_CODE_CLASS}>
          {children}
        </code>
      );
    case "kbd":
      return (
        <kbd key={`k-${key}`} className={INLINE_KBD_CLASS}>
          {children}
        </kbd>
      );
    case "sub":
      return <sub key={`sub-${key}`}>{children}</sub>;
    case "sup":
      return <sup key={`sup-${key}`}>{children}</sup>;
    case "mark":
      return (
        <mark key={`m-${key}`} className={INLINE_MARK_CLASS}>
          {children}
        </mark>
      );
    case "a": {
      const href = attrs?.href;
      if (!href) {
        return <React.Fragment key={`af-${key}`}>{children}</React.Fragment>;
      }
      const isExternal = !href.startsWith("/") && !href.startsWith("#");
      return (
        <a
          key={`a-${key}`}
          href={href}
          rel={isExternal ? "noopener noreferrer" : undefined}
          target={isExternal ? "_blank" : undefined}
        >
          {children}
        </a>
      );
    }
    default:
      return <React.Fragment key={`f-${key}`}>{children}</React.Fragment>;
  }
}
