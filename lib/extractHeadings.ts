import { slugify } from "@/utils/slug";

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

interface PortableTextSpan {
  text?: string;
}

interface PortableTextBlock {
  _key?: string;
  _type?: string;
  style?: string;
  children?: PortableTextSpan[];
}

/**
 * Extracts h2/h3 headings from Portable Text blocks and generates unique slug IDs
 * mapped by block `_key` so heading elements and ToC links stay 1:1 synchronized.
 */
export function extractHeadings(body?: unknown): {
  headings: TocHeading[];
  idByKey: Record<string, string>;
} {
  const headings: TocHeading[] = [];
  const idByKey: Record<string, string> = {};

  if (!Array.isArray(body)) {
    return { headings, idByKey };
  }

  const seenCounts = new Map<string, number>();

  for (const rawBlock of body as PortableTextBlock[]) {
    if (
      !rawBlock ||
      rawBlock._type !== "block" ||
      (rawBlock.style !== "h2" && rawBlock.style !== "h3")
    ) {
      continue;
    }

    const text = Array.isArray(rawBlock.children)
      ? rawBlock.children
          .map(span => (typeof span?.text === "string" ? span.text : ""))
          .join("")
          .trim()
      : "";

    if (!text) continue;

    const baseId = slugify(text) || "section";
    const count = (seenCounts.get(baseId) ?? 0) + 1;
    seenCounts.set(baseId, count);

    const uniqueId = count === 1 ? baseId : `${baseId}-${count}`;
    if (rawBlock._key) {
      idByKey[rawBlock._key] = uniqueId;
    }

    headings.push({
      id: uniqueId,
      text,
      level: rawBlock.style === "h3" ? 3 : 2
    });
  }

  return { headings, idByKey };
}
