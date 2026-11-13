import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { AUTHOR } from "../data/site";
import { loadNotes, SHOW_DRAFTS } from "../lib/content";
import { published } from "../lib/notes";

export async function GET(context: APIContext) {
  const notes = published(await loadNotes(), SHOW_DRAFTS);
  return rss({
    title: `${AUTHOR} — заметки`,
    description: "Backend на Ruby и Go, AI-агенты, психология и знания.",
    site: context.site!,
    items: notes.map((n) => ({
      title: n.title,
      description: n.description,
      pubDate: n.date,
      link: `/zametki/${n.slug}/`,
    })),
    customData: "<language>ru</language>",
  });
}
