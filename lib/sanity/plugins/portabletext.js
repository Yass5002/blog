import Image from "next/image";
import Link from "next/link";
import { PortableText as PortableTextComponent } from "@portabletext/react";
import { dataset, projectId } from "@/lib/sanity/config";
import { urlForImage } from "@/lib/sanity/image";
import getVideoId from "get-video-id";
import { cx } from "@/utils/all";
import { slugify } from "@/utils/slug";
import CodeBlock from "@/components/blog/code-block";
import VideoPlayer from "@/components/blog/video-player";
import { extractHeadings } from "@/lib/extractHeadings";
import { isSafeHref } from "@/lib/sanitizeInlineHtml.mjs";
import {
  renderSafeInlineHtml,
  INLINE_CODE_CLASS,
  INLINE_KBD_CLASS,
  INLINE_MARK_CLASS
} from "@/lib/renderSafeInlineHtml";

const ImageComponent = ({ value }) => {
  const image = urlForImage(value);
  if (!image?.src) return null;

  return (
    <figure className="my-8">
      <div className="relative overflow-hidden rounded-lg">
        <Image
          src={image.src}
          alt={value.alt || ""}
          width={image.width || 800}
          height={image.height || 500}
          loading="lazy"
          className="w-full h-auto object-cover rounded-lg"
          sizes="(max-width: 768px) 100vw, 768px"
        />
      </div>
      {value.caption && (
        <figcaption className="mt-2 text-center text-sm italic text-gray-500 dark:text-gray-400">
          {value.caption}
        </figcaption>
      )}
    </figure>
  );
};

function resolveSanityFileUrl(ref) {
  if (!ref || typeof ref !== "string" || !projectId || !dataset) return "";
  const match = ref.match(/^file-([a-zA-Z0-9]+)-([a-z0-9]+)$/);
  if (!match) return "";
  return `https://cdn.sanity.io/files/${projectId}/${dataset}/${match[1]}.${match[2]}`;
}

const VideoComponent = ({ value }) => {
  const src =
    value?.videoUrl ||
    value?.url ||
    resolveSanityFileUrl(value?.asset?._ref);
  if (!src || !isSafeHref(src)) return null;

  return (
    <figure className="not-prose my-8">
      <VideoPlayer src={src} />
      {value?.caption && (
        <figcaption className="mt-2.5 text-center text-sm italic text-gray-500 dark:text-gray-400">
          {value.caption}
        </figcaption>
      )}
    </figure>
  );
};

const ALIGN_CLASSES = {
  left: "text-left",
  center: "text-center",
  right: "text-right"
};

const PortableTextTable = ({ value }) => {
  const [head, ...rows] = value?.table?.rows || [];
  const alignments = Array.isArray(value?.alignments) ? value.alignments : [];
  const getAlignClass = idx => ALIGN_CLASSES[alignments[idx]] || "text-left";

  return (
    <div className="my-6 overflow-x-auto">
      <table className="my-0 w-full text-left">
        {head && head.cells && head.cells.filter(Boolean).length > 0 && (
          <thead>
            <tr>
              {head.cells.map((cell, idx) => (
                <th key={idx} className={getAlignClass(idx)}>
                  {renderSafeInlineHtml(cell)}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.cells.map((cell, cellIdx) => (
                <td key={cellIdx} className={getAlignClass(cellIdx)}>
                  {renderSafeInlineHtml(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const MermaidFigure = ({ code = "", caption }) => (
  <figure className="my-8 not-prose">
    <pre className="mermaid" data-code={code}>
      {code}
    </pre>
    <noscript>
      <style>{`pre.mermaid { display: none !important; }`}</style>
      <pre className="my-4 overflow-x-auto rounded-lg border border-gray-200 bg-gray-50 p-4 font-mono text-xs text-gray-700 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
        {code}
      </pre>
    </noscript>
    {caption && (
      <figcaption className="mt-2 text-center text-xs italic text-gray-500 dark:text-gray-400">
        {caption}
      </figcaption>
    )}
  </figure>
);

const Code = ({ value }) => {
  if (value?.language === "mermaid") {
    return (
      <MermaidFigure
        code={value.code || ""}
        caption={value.filename || value.caption}
      />
    );
  }

  return (
    <CodeBlock
      code={value?.code || ""}
      language={value?.language}
      filename={value?.filename}
      highlightedLines={value?.highlightedLines}
    />
  );
};

function resolveEmbedUrl(rawUrl) {
  const { id, service } = getVideoId(rawUrl);
  if (id && service === "youtube") {
    return `https://www.youtube-nocookie.com/embed/${id}`;
  }

  const ytLiveMatch = rawUrl.match(
    /^https?:\/\/(?:www\.)?youtube\.com\/live\/([a-zA-Z0-9_-]+)/i
  );
  if (ytLiveMatch) {
    return `https://www.youtube-nocookie.com/embed/${ytLiveMatch[1]}`;
  }

  const spotifyMatch = rawUrl.match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show)\/([a-zA-Z0-9]+)(?:\?.*)?$/i
  );
  if (spotifyMatch) {
    return `https://open.spotify.com/embed/${spotifyMatch[1]}/${spotifyMatch[2]}`;
  }

  return rawUrl;
}

const IframePreview = ({ value }) => {
  const { url, height } = value;
  if (!url) {
    return <p>Missing Embed URL</p>;
  }

  const finalURL = resolveEmbedUrl(url);

  if (!isSafeHref(finalURL)) {
    return <p>Unsupported Embed URL</p>;
  }

  return (
    <div className="my-6 overflow-hidden rounded-md">
      <iframe
        src={finalURL}
        title="Embedded media"
        className={cx(!height && "aspect-video", "w-full border-0 rounded-md")}
        style={height ? { height: `${height}px` } : undefined}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
      />
    </div>
  );
};

const extractText = (children) => {
  if (!children) return "";
  if (typeof children === "string") return children;
  if (Array.isArray(children)) {
    return children.map(extractText).join("");
  }
  if (children.props && children.props.children) {
    return extractText(children.props.children);
  }
  return "";
};

const CALLOUT_VARIANT_CLASSES = {
  warning:
    "border-amber-500 bg-amber-50/70 dark:border-amber-400 dark:bg-amber-950/30 [&_code]:bg-amber-100/80 dark:[&_code]:bg-amber-900/50",
  caution:
    "border-red-500 bg-red-50/70 dark:border-red-400 dark:bg-red-950/30 [&_code]:bg-red-100/80 dark:[&_code]:bg-red-900/50",
  default:
    "border-blue-600 bg-blue-50/60 dark:border-blue-400 dark:bg-blue-950/30 [&_code]:bg-blue-100/70 dark:[&_code]:bg-blue-900/50"
};

const renderStaticHeading = (Tag, extraClassName) =>
  function StaticHeadingBlock({ children }) {
    const text = extractText(children);
    const id = text ? slugify(text) : undefined;
    return (
      <Tag id={id} className={cx("scroll-mt-24", extraClassName)}>
        {children}
      </Tag>
    );
  };
const components = {
  types: {
    image: ImageComponent,
    video: VideoComponent,
    code: Code,
    mermaid: ({ value }) => (
      <MermaidFigure
        code={value?.code || value?.chart || ""}
        caption={value?.caption || value?.filename}
      />
    ),
    embed: IframePreview,
    tables: PortableTextTable,
    break: ({ value }) => {
      if (value?.style === "space") {
        return <div className="my-10" aria-hidden="true" />;
      }
      return (
        <hr className="my-10 border-t border-gray-200 dark:border-gray-800" />
      );
    },
    callout: ({ value }) => {
      const variant =
        CALLOUT_VARIANT_CLASSES[value?.type] || CALLOUT_VARIANT_CLASSES.default;
      return (
        <blockquote
          className={cx(
            "not-prose my-6 border-l-4 p-5 text-[0.95rem] text-gray-800 dark:text-gray-200 rounded-r-lg not-italic font-normal [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline [&_code]:rounded [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.875em]",
            variant
          )}
        >
          {value?.title && (
            <h3 className="mb-2.5 text-base font-semibold text-gray-900 dark:text-white">
              {renderSafeInlineHtml(value.title)}
            </h3>
          )}
          {value?.text && (
            <p className="mb-3 last:mb-0 leading-relaxed whitespace-pre-line text-gray-800 dark:text-gray-200">
              {renderSafeInlineHtml(value.text)}
            </p>
          )}
          {value?.items && value.items.length > 0 && (
            <ul className="list-disc pl-5 space-y-2 text-gray-800 dark:text-gray-200">
              {value.items.map((item, idx) => {
                const isSubItem =
                  typeof item === "string" && /^\u21B3\s*/.test(item);
                return (
                  <li
                    key={idx}
                    className={cx(
                      "leading-relaxed [&>strong]:font-semibold [&>strong]:text-gray-950 dark:[&>strong]:text-white",
                      isSubItem && "list-none"
                    )}
                  >
                    {renderSafeInlineHtml(item)}
                  </li>
                );
              })}
            </ul>
          )}
        </blockquote>
      );
    }
  },
  block: {
    h2: renderStaticHeading("h2"),
    h3: renderStaticHeading("h3"),
    h4: renderStaticHeading("h4"),
    h5: renderStaticHeading("h5", "text-base font-semibold mt-6 mb-2"),
    h6: renderStaticHeading(
      "h6",
      "text-sm font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400 mt-5 mb-2"
    ),
    blockquote: ({ children }) => (
      <blockquote className="not-prose my-6 border-l-4 border-blue-600 bg-blue-50/60 p-5 text-base text-gray-800 dark:border-blue-400 dark:bg-blue-950/30 dark:text-gray-200 rounded-r-lg not-italic font-normal leading-relaxed whitespace-pre-line [&_a]:text-blue-600 dark:[&_a]:text-blue-400 [&_a]:underline [&_code]:bg-blue-100/70 dark:[&_code]:bg-blue-900/50">
        {children}
      </blockquote>
    )
  },
  list: {
    bullet: ({ children }) => <ul>{children}</ul>,
    number: ({ children, value }) => {
      const start = value?.children?.[0]?.listStart;
      return (
        <ol start={typeof start === "number" && start > 1 ? start : undefined}>
          {children}
        </ol>
      );
    }
  },
  listItem: ({ children, value }) => {
    if (typeof value?.checked === "boolean") {
      return (
        <li className="list-none -ml-5 flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={value.checked}
            readOnly
            aria-disabled="true"
            tabIndex={-1}
            aria-label={value.checked ? "Completed task" : "Incomplete task"}
            className="pointer-events-none mt-1.5 h-4 w-4 shrink-0 rounded border-gray-300 accent-blue-600 dark:border-gray-600"
          />
          <div className="min-w-0 flex-1">{children}</div>
        </li>
      );
    }
    return <li>{children}</li>;
  },
  marks: {
    code: ({ children }) => (
      <code className={INLINE_CODE_CLASS}>{children}</code>
    ),
    kbd: ({ children }) => (
      <kbd className={INLINE_KBD_CLASS}>{children}</kbd>
    ),
    mark: ({ children }) => (
      <mark className={INLINE_MARK_CLASS}>{children}</mark>
    ),
    sub: ({ children }) => <sub>{children}</sub>,
    sup: ({ children }) => <sup>{children}</sup>,
    underline: ({ children }) => (
      <span className="underline underline-offset-2">{children}</span>
    ),
    "strike-through": ({ children }) => (
      <del className="line-through opacity-80">{children}</del>
    ),
    center: props => (
      <span className="block text-center">{props.children}</span>
    ),
    highlight: props => (
      <span className="font-bold text-blue-500">
        {props.children}
      </span>
    ),
    link: ({ children, value }) => {
      const href = value?.href;
      if (!isSafeHref(href)) {
        return <>{children}</>;
      }
      const isExternal = !href.startsWith("/") && !href.startsWith("#");
      const rel = isExternal ? "noopener noreferrer" : undefined;
      const target = isExternal ? "_blank" : undefined;
      return (
        <a href={href} rel={rel} target={target}>
          {children}
        </a>
      );
    },
    internalLink: ({ children, value }) => {
      const slug = value?.slug?.current;
      if (!slug) {
        return <>{children}</>;
      }
      return <Link href={`/post/${slug}`}>{children}</Link>;
    }
  }
};

const makeHeading = (Tag, idByKey) =>
  function HeadingBlock({ children, value }) {
    const keyId = value?._key ? idByKey[value._key] : undefined;
    const text = extractText(children);
    const id = keyId || (text ? slugify(text) : undefined);
    return (
      <Tag id={id} className="scroll-mt-24">
        {children}
      </Tag>
    );
  };

export const PortableText = ({ value, ...props }) => {
  const { idByKey } = extractHeadings(value);
  const mergedComponents = {
    ...components,
    block: {
      ...components.block,
      h2: makeHeading("h2", idByKey),
      h3: makeHeading("h3", idByKey)
    }
  };
  return (
    <PortableTextComponent
      components={mergedComponents}
      value={value}
      {...props}
    />
  );
};
