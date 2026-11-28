import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { visionTool } from "@sanity/vision";
import { schemaTypes } from "./lib/sanity/schemas";
import {
  projectId,
  dataset
} from "./lib/sanity/config";
import settings from "./lib/sanity/schemas/settings";
import {
  pageStructure,
  singletonPlugin
} from "./lib/sanity/plugins/settings";
import { unsplashImageAsset } from "sanity-plugin-asset-source-unsplash";
import { table } from "@sanity/table";
import { codeInput } from "@sanity/code-input";
import BlogPreview from "./lib/sanity/plugins/previews/BlogPreview";

export const PREVIEWABLE_DOCUMENT_TYPES: string[] = ["post"];

export default defineConfig({
  name: "default",
  title: process.env.NEXT_PUBLIC_SANITY_PROJECT_TITLE || "Studio",
  basePath: "/studio",
  projectId: projectId,
  dataset: dataset,

  plugins: [
    structureTool({
      structure: pageStructure([settings]),
      defaultDocumentNode: (S, { schemaType }) => {
        if (schemaType === "post") {
          return S.document().views([
            S.view.form().title("Editor"),
            S.view.component(BlogPreview).title("Live Preview")
          ]);
        }
        return S.document().views([S.view.form()]);
      }
    }),
    singletonPlugin(["settings"]),
    visionTool(),
    unsplashImageAsset(),
    table(),
    codeInput()
  ],

  schema: {
    types: schemaTypes
  }
});
