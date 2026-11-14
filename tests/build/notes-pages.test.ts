import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { published } from "../../src/lib/notes";
import { PAGE_TAG, notesFromDisk, page, showDrafts } from "./helpers";

function chapterPages(html: string, chapter: string): string[] {
  const starts = [...html.matchAll(PAGE_TAG)].map((m) => ({ index: m.index, tag: m[0] }));
  return starts
    .map((start, i) => ({ ...start, html: html.slice(start.index, starts[i + 1]?.index ?? html.indexOf('<nav class="controls"')) }))
    .filter((p) => p.tag.includes(`data-chapter="${chapter}"`))
    .map((p) => p.html);
}

const notesPages = () => chapterPages(page("zametki/index.html"), "zametki");

describe("глава «Заметки» в книге", () => {
  it("занимает ровно один разворот: опенер слева, продолжение справа", () => {
    const [left, right, ...rest] = notesPages();
    expect(rest).toHaveLength(0);
    expect(left).toMatch(/class="page page--left[^"]*page--opener/);
    expect(right).toContain("page--right");
  });
});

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
    const [, right] = notesPages();
    const empty = published(notesFromDisk()).length === 0;
    expect(right.includes("Первые главы пишутся")).toBe(empty);
    if (empty) expect(right).toContain('href="/rss.xml"');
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
