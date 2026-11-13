import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import type { NoteMeta } from "../../src/lib/notes";

const NOTES_DIR = "src/content/notes";

export const page = (path: string) => readFileSync(join("dist", path), "utf8");

export function notesFromDisk(): NoteMeta[] {
  return readdirSync(NOTES_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data } = matter(readFileSync(join(NOTES_DIR, f), "utf8"));
      return {
        slug: f.replace(/\.md$/, ""),
        title: data.title,
        date: new Date(data.date),
        rubric: data.rubric,
        draft: data.draft ?? false,
        cta: data.cta,
      };
    });
}

export const showDrafts = process.env.SHOW_DRAFTS === "1";
