import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";
import { PAGE_TAG } from "../../src/lib/book";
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

export { PAGE_TAG };
export const BOOK_END = '<script type="module"';

export function withoutChapter(source: string, chapter: string): string {
  const starts = [...source.matchAll(PAGE_TAG)];
  let rest = source;
  for (let i = starts.length - 1; i >= 0; i--) {
    const [tag] = starts[i];
    if (!tag.includes(`data-chapter="${chapter}"`)) continue;
    const from = starts[i].index;
    const to = starts[i + 1]?.index ?? source.indexOf(BOOK_END, from);
    rest = rest.slice(0, from) + rest.slice(to);
  }
  return rest;
}
