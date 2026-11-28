import IframePreview from "./previews/iframe";
import TablePreview from "./previews/table";

export default {
  title: "Block Content",
  name: "blockContent",
  type: "array",
  of: [
    {
      title: "Block",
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
            name: "internalLink",
            type: "object",
            title: "Internal link",
            fields: [
              {
                name: "reference",
                type: "reference",
                title: "Reference",
                to: [{ type: "post" }]
              }
            ]
          },
          {
            title: "URL",
            name: "link",
            type: "object",
            fields: [
              {
                title: "URL",
                name: "href",
                type: "url"
              }
            ]
          }
        ]
      }
    },
    {
      type: "image",
      options: { hotspot: true },
      fields: [
        {
          name: "alt",
          type: "string",
          title: "Alternative Text",
          description: "Important for SEO and accessibility.",
          validation: Rule =>
            Rule.required().error("Alternative text (alt) is required.")
        },
        {
          name: "caption",
          type: "string",
          title: "Caption",
          description: "Optional caption or image credit."
        }
      ]
    },
    {
      type: "file",
      name: "video",
      title: "Video",
      options: {
        accept: "video/mp4,video/webm,video/quicktime"
      },
      fields: [
        {
          name: "caption",
          type: "string",
          title: "Caption",
          description: "Optional caption or walkthrough description."
        }
      ]
    },
    {
      type: "code",
      options: {
        withFilename: true,
        languageAlternatives: [
          { title: "Bash / Shell", value: "bash", mode: "sh" },
          { title: "C", value: "c", mode: "csharp" },
          { title: "C++", value: "cpp", mode: "csharp" },
          { title: "C#", value: "csharp" },
          { title: "CSS", value: "css" },
          { title: "Dart (Flutter)", value: "dart", mode: "javascript" },
          { title: "Go", value: "golang" },
          { title: "GROQ", value: "groq" },
          { title: "HTML", value: "html" },
          { title: "Java", value: "java" },
          { title: "JavaScript (Node.js)", value: "javascript" },
          { title: "JSON", value: "json" },
          { title: "JSX", value: "jsx" },
          { title: "Kotlin", value: "kotlin", mode: "java" },
          { title: "Markdown", value: "markdown" },
          { title: "Mermaid", value: "mermaid", mode: "markdown" },
          { title: "PHP", value: "php" },
          { title: "Plain Text", value: "text" },
          { title: "Python", value: "python" },
          { title: "Ruby", value: "ruby" },
          { title: "Rust", value: "rust", mode: "javascript" },
          { title: "SCSS", value: "scss" },
          { title: "Shell (sh)", value: "sh" },
          { title: "SQL", value: "sql" },
          { title: "TSX", value: "tsx" },
          { title: "TypeScript", value: "typescript" },
          { title: "XML", value: "xml" },
          { title: "YAML", value: "yaml" }
        ]
      }
    },
    {
      type: "object",
      name: "embed",
      title: "Embed",
      fields: [
        {
          name: "url",
          type: "url",
          description:
            "Enter the URL to Embed (e.g. https://youtube.com/embed/xxx or https://open.spotify.com/embed/track/xxxx)"
        },
        {
          name: "height",
          type: "number",
          description:
            "Enter required height for this embed. Leave blank for 16:9 ratio."
        }
      ],
      components: {
        preview: IframePreview
      },
      preview: {
        select: { url: "url", height: "height" }
      }
    },
    {
      name: "tables",
      title: "Table",
      type: "object",
      fields: [
        {
          name: "table",
          title: "Add Table",
          description:
            "The first row will be treated as the header. If you want to skip, leave the first row empty.",
          type: "table"
        },
        {
          name: "alignments",
          title: "Column Alignments",
          type: "array",
          of: [{ type: "string" }]
        }
      ],
      components: {
        preview: TablePreview
      },
      preview: {
        select: { table: "table" }
      }
    },
    {
      name: "break",
      title: "Break / Divider",
      type: "object",
      fields: [
        {
          name: "style",
          title: "Style",
          type: "string",
          options: {
            list: [
              { title: "Horizontal Rule", value: "divider" },
              { title: "Space", value: "space" }
            ]
          },
          initialValue: "divider"
        }
      ]
    },
    {
      name: "callout",
      title: "Callout",
      type: "object",
      fields: [
        {
          name: "type",
          title: "Type",
          type: "string",
          options: {
            list: [
              { title: "Summary", value: "summary" },
              { title: "Example", value: "example" },
              { title: "Info", value: "info" }
            ]
          },
          initialValue: "summary"
        },
        {
          name: "title",
          title: "Title",
          type: "string"
        },
        {
          name: "text",
          title: "Text",
          type: "text"
        },
        {
          name: "items",
          title: "List Items",
          type: "array",
          of: [{ type: "string" }]
        }
      ]
    }
  ]
};
