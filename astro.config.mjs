import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { readFileSync, readdirSync } from "node:fs";
import matter from "gray-matter";
import remarkTypography from "./src/lib/remark-typography";

const BUILD_DATE = new Date().toISOString();

const noteDates = new Map(
  readdirSync("src/content/notes")
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data } = matter(readFileSync(`src/content/notes/${f}`, "utf8"));
      return [f.replace(/\.md$/, ""), data.date];
    }),
);

export default defineConfig({
  site: "https://iknigencev.github.io",
  markdown: {
    remarkPlugins: [remarkTypography],
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes("/404"),
      serialize: (item) => {
        const note = item.url.match(/\/zametki\/([^/]+)\/?$/);
        const date = note && noteDates.get(note[1]);
        return { ...item, lastmod: date ? new Date(date).toISOString() : BUILD_DATE };
      },
    }),
  ],
});
