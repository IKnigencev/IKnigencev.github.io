import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

const BUILD_DATE = new Date().toISOString();

export default defineConfig({
  site: "https://iknigencev.github.io",
  integrations: [
    sitemap({
      filter: (page) => !page.includes("/404"),
      serialize: (item) => ({ ...item, lastmod: BUILD_DATE }),
    }),
  ],
});
