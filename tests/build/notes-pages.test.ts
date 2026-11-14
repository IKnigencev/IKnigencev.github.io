import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { published } from "../../src/lib/notes";
import { notesFromDisk, page, showDrafts } from "./helpers";

describe.skipIf(showDrafts)("notes pages without drafts", () => {
  it("does not build a page for a draft", () => {
    expect(existsSync("dist/zametki/example-draft/index.html")).toBe(false);
  });

  it("keeps drafts out of RSS", () => {
    expect(existsSync("dist/rss.xml")).toBe(true);
    expect(page("rss.xml")).not.toContain("Пример черновика");
  });

  it("keeps drafts out of the sitemap", () => {
    expect(page("sitemap-0.xml")).not.toContain("example-draft");
  });

  it("shows the empty-state line only while nothing is published", () => {
    const emptyState = page("zametki/index.html").includes("Первые главы пишутся");
    expect(emptyState).toBe(published(notesFromDisk()).length === 0);
  });
});

describe.skipIf(!showDrafts)("страница заметки", () => {
  const slug = "example-draft";
  const html = () => page(`zametki/${slug}/index.html`);

  it("описывает заметку в BlogPosting с dateModified и хлебными крошками", () => {
    expect(html()).toContain('"dateModified"');
    expect(html()).toContain('"BreadcrumbList"');
  });

  it("выводит полосу глав и не включает режим книги", () => {
    expect(html()).toMatch(/<a[^>]*href="\/zametki\/"[^>]*data-go="zametki"/);
    expect(html()).not.toContain("book-on");
  });
});

describe("служебные страницы", () => {
  it("privacy и 404 выводят полосу глав и не включают режим книги", () => {
    for (const file of ["privacy/index.html", "404.html"]) {
      expect(page(file)).toMatch(/<a[^>]*href="\/zametki\/"[^>]*data-go="zametki"/);
      expect(page(file)).not.toContain("book-on");
    }
  });

  it("в собранном CSS нет устаревших переменных", () => {
    const dir = "dist/_astro";
    const css = readdirSync(dir)
      .filter((f) => f.endsWith(".css"))
      .map((f) => readFileSync(`${dir}/${f}`, "utf8"))
      .join("\n");
    expect(css).not.toContain("--font-serif");
    expect(css).not.toContain("--font-sans");
  });
});
