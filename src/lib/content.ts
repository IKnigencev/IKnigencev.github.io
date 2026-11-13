import { getCollection, type CollectionEntry } from "astro:content";
import type { NoteMeta } from "./notes";

export type Note = NoteMeta & { entry: CollectionEntry<"notes">; description: string; body: string };

export const SHOW_DRAFTS = process.env.SHOW_DRAFTS === "1";

export async function loadNotes(): Promise<Note[]> {
  const entries = await getCollection("notes");
  return entries.map((entry) => ({
    ...entry.data,
    slug: entry.id,
    entry,
    body: entry.body ?? "",
  }));
}
