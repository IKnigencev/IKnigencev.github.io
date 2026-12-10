import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import remarkTypography from "./src/lib/remark-typography";

const BUILD_DATE = new Date().toISOString();

export default defineConfig({
  site: "https://iknigencev.github.io",
  markdown: {
    remarkPlugins: [remarkTypography],
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes("/404"),
      serialize: (item) => ({ ...item, lastmod: BUILD_DATE }),
    }),
  ],
});
