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

export function decodeBasicEntities(str) {
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

export function escapeHtmlAttr(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function escapeHtmlText(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function isSafeHref(rawHref) {
  if (!rawHref || typeof rawHref !== "string") return false;
  const decoded = decodeBasicEntities(rawHref).trim();
  if (!decoded) return false;

  if (
    (decoded.startsWith("/") && !decoded.startsWith("//")) ||
    decoded.startsWith("#")
  ) {
    return true;
  }

  const normalized = decoded.replace(/[\u0000-\u0020]+/g, "").toLowerCase();
  return (
    normalized.startsWith("http://") ||
    normalized.startsWith("https://") ||
    normalized.startsWith("mailto:")
  );
}

export function extractHrefAttr(attrsRaw) {
  const match = attrsRaw.match(
    /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i
  );
  if (!match) return null;
  const val = decodeBasicEntities(match[1] ?? match[2] ?? match[3] ?? "").trim();
  return isSafeHref(val) ? val : null;
}

export function stripDangerousBlocks(raw) {
  return raw
    .replace(
      /<(script|style|iframe|object|embed|svg|math)\b[^>]*>[\s\S]*?<\/\1>/gi,
      ""
    )
    .replace(/<(script|style|iframe|object|embed|svg|math)\b[^>]*\/?>/gi, "");
}

/**
 * Strips script/style blocks and non-allowlisted HTML tags/attributes from inline HTML strings.
 */
export function sanitizeInlineHtmlString(raw) {
  if (typeof raw !== "string" || !raw) return "";

  const cleaned = stripDangerousBlocks(raw);
  const tokenRe = /<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g;
  let result = "";
  let lastIndex = 0;
  let match;
  // Tracks emitted open tags so a dropped (unsafe) opener or stray closer never leaves mismatched HTML.
  const openStack = [];

  while ((match = tokenRe.exec(cleaned)) !== null) {
    result += escapeHtmlText(
      decodeBasicEntities(cleaned.slice(lastIndex, match.index))
    );
    const isClosing = match[1] === "/";
    const tag = match[2].toLowerCase();
    const attrs = match[3] || "";

    if (ALLOWED_TAGS.has(tag)) {
      if (tag === "br") {
        if (!isClosing) result += "<br />";
      } else if (isClosing) {
        const matchIdx = openStack.lastIndexOf(tag);
        if (matchIdx !== -1) {
          while (openStack.length > matchIdx) {
            const openTag = openStack.pop();
            result += `</${openTag}>`;
          }
        }
      } else if (tag === "a") {
        const safeHref = extractHrefAttr(attrs);
        if (safeHref) {
          openStack.push("a");
          result += `<a href="${escapeHtmlAttr(safeHref)}">`;
        }
      } else {
        openStack.push(tag);
        result += `<${tag}>`;
      }
    }

    lastIndex = tokenRe.lastIndex;
  }

  result += escapeHtmlText(decodeBasicEntities(cleaned.slice(lastIndex)));
  while (openStack.length > 0) {
    const openTag = openStack.pop();
    result += `</${openTag}>`;
  }
  return result;
}
