import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const cta = z.object({ label: z.string(), href: z.string() });

const notes = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/notes" }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    rubric: z.enum(["razrabotka", "ai", "psihologiya", "znaniya"]),
    draft: z.boolean().default(false),
    featured: z.boolean().default(false),
    cta: cta.optional(),
    margin: z.array(z.string()).optional(),
    seoTitle: z.string().optional(),
  }),
});

export const collections = { notes };
