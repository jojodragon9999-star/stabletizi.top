import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";
export const collections = {
  articles: defineCollection({
    loader: glob({ base: "./src/content", pattern: "**/*.md" }),
    schema: z.object({
      status: z
        .enum([
          "draft",
          "in_review",
          "verified",
          "published",
          "needs_update",
          "archived",
          "blocked",
        ])
        .default("in_review"),
    }),
  }),
};
