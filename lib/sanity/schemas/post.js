export default {
  name: "post",
  title: "Post",
  type: "document",
  initialValue: () => ({
    publishedAt: new Date().toISOString()
  }),
  fields: [
    {
      name: "title",
      title: "Title",
      type: "string",
      validation: Rule =>
        Rule.required().min(5).max(120).error("Title is required (5–120 characters).")
    },
    {
      name: "slug",
      title: "Slug",
      type: "slug",
      options: {
        source: "title",
        maxLength: 96
      },
      validation: Rule =>
        Rule.required().error("Slug is required. Click 'Generate' to create one from the title.")
    },
    {
      name: "excerpt",
      title: "Excerpt",
      description:
        "The excerpt is used in blog feeds, and also for search results",
      type: "text",
      rows: 3,
      validation: Rule =>
        Rule.required().min(20).max(300).error("Excerpt is required (20–300 characters).")
    },
    {
      name: "author",
      title: "Author",
      type: "reference",
      to: { type: "author" },
      validation: Rule =>
        Rule.required().error("Author is required.")
    },
    {
      name: "mainImage",
      title: "Main image",
      type: "image",
      validation: Rule =>
        Rule.required().error("Main cover image is required."),
      fields: [
        {
          name: "caption",
          type: "string",
          title: "Image caption / Credit",
          description: "Optional caption or credit displayed below the image."
        },
        {
          name: "alt",
          type: "string",
          title: "Alternative text",
          description: "Important for SEO and accessibility.",
          validation: Rule =>
            Rule.required().error("Alternative text (alt) is required for SEO.")
        }
      ],
      options: {
        hotspot: true
      }
    },
    {
      name: "categories",
      title: "Categories",
      type: "array",
      of: [{ type: "reference", to: { type: "category" } }],
      validation: Rule =>
        Rule.required().min(1).error("Select at least one category.")
    },
    {
      name: "publishedAt",
      title: "Published at",
      type: "datetime",
      validation: Rule =>
        Rule.required().error("Published date is required.")
    },
    {
      name: "featured",
      title: "Mark as Featured",
      type: "boolean"
    },
    {
      name: "body",
      title: "Body",
      type: "blockContent",
      validation: Rule =>
        Rule.required().error("Post body cannot be empty.")
    }
  ],

  preview: {
    select: {
      title: "title",
      author: "author.name",
      media: "mainImage"
    },
    prepare(selection) {
      const { author } = selection;
      return Object.assign({}, selection, {
        subtitle: author && `by ${author}`
      });
    }
  }
};
