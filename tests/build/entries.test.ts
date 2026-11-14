import { describe, expect, it } from "vitest";
import { ENTRY_META } from "../../src/data/site";
import { ENTRY_PATH, type BookEntry } from "../../src/lib/book";
import { PAGE_TAG, page, withoutChapter } from "./helpers";

const entries = Object.keys(ENTRY_PATH) as BookEntry[];
const file = (entry: BookEntry) => (entry === "home" ? "index.html" : `${entry}/index.html`);
const attr = (html: string, re: RegExp) => re.exec(html)?.[1];

const pageChapters = (html: string) =>
  [...html.matchAll(PAGE_TAG)].map(([tag]) => /data-chapter="([^"]*)"/.exec(tag)?.[1]);

describe.each(entries)("вход %s", (entry) => {
  const html = page(file(entry));
  const meta = ENTRY_META[entry];

  it("имеет собственный title до 60 знаков", () => {
    expect(attr(html, /<title>([^<]*)<\/title>/)).toBe(meta.title);
    expect(meta.title.length).toBeLessThanOrEqual(60);
  });

  it("имеет description 140–160 знаков", () => {
    expect(attr(html, /<meta name="description" content="([^"]*)"/)).toBe(meta.description);
    expect(meta.description.length).toBeGreaterThanOrEqual(140);
    expect(meta.description.length).toBeLessThanOrEqual(160);
  });

  it("указывает canonical на свой путь", () => {
    expect(attr(html, /<link rel="canonical" href="([^"]*)"/)).toBe(`https://iknigencev.github.io${ENTRY_PATH[entry]}`);
  });

  it("содержит ровно один h1", () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it("начинает книгу с первой страницы своей главы", () => {
    const chapters = pageChapters(html);
    const expected = entry === "home" ? 0 : chapters.indexOf(entry);
    expect(expected).toBeGreaterThanOrEqual(0);
    expect(attr(html, /data-start-index="(\d+)"/)).toBe(String(expected));
  });

  it("не упоминает GGSEL вне главы «Проекты»", () => {
    expect(meta.description).not.toContain("GGSEL");
    expect(withoutChapter(html, "proekty")).not.toContain("GGSEL");
  });
});

describe("JSON-LD", () => {
  const graph = (entry: BookEntry) =>
    JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(page(file(entry)))![1])["@graph"] as Record<
      string,
      any
    >[];

  it.each<BookEntry>(["home", "obo-mne"])("на %s граф сайта, профиля и человека", (entry) => {
    const g = graph(entry);
    expect(g.map((n) => n["@type"])).toEqual(["WebSite", "ProfilePage", "Person"]);
    expect(JSON.stringify(g)).not.toMatch(/worksFor|@gmail|telephone/);
  });

  it.each<BookEntry>(["razrabotka", "proekty", "psihologiya", "zametki"])("на %s WebPage и хлебные крошки", (entry) => {
    const g = graph(entry);
    expect(g.map((n) => n["@type"])).toEqual(["WebPage", "BreadcrumbList"]);
    expect(g[0].about).toEqual({ "@id": "https://iknigencev.github.io/#person" });
    expect(g[1].itemListElement).toHaveLength(2);
  });
});
