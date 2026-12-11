import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { published } from "../../src/lib/notes";
import { BOOK_END, PAGE_TAG, notesFromDisk, page, showDrafts } from "./helpers";

function chapterPages(html: string, chapter: string): string[] {
  const starts = [...html.matchAll(PAGE_TAG)].map((m) => ({ index: m.index, tag: m[0] }));
  return starts
    .map((start, i) => ({ ...start, html: html.slice(start.index, starts[i + 1]?.index ?? html.indexOf(BOOK_END, start.index)) }))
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

  it("при двух и более заметках выводит оглавление, рекомендованную главу и пометку «На полях»", () => {
    const notes = published(notesFromDisk(), showDrafts);
    const [left, right] = notesPages();
    expect(notes.length).toBeGreaterThanOrEqual(2);
    for (const note of notes.slice(1, 6)) expect(left).toContain(`href="/zametki/${note.slug}/"`);
    expect(left).not.toContain(`href="/zametki/${notes[0].slug}/"`);
    expect(right).toContain("Начать отсюда");
    expect(right).toContain(`href="/zametki/${notes[0].slug}/"`);
    expect(right).toContain("На полях");
    expect(right).toContain("С полей");
    expect(left).toContain('href="/rss.xml"');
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

  it("lastmod в sitemap для заметки — её дата, а не дата сборки", () => {
    const xml = page("sitemap-0.xml");
    for (const n of notesFromDisk()) {
      if (n.draft && !showDrafts) continue;
      const m = xml.match(new RegExp(`zametki/${n.slug}/</loc><lastmod>([^<]+)`));
      expect(m, n.slug).not.toBeNull();
      expect(m![1].slice(0, 10)).toBe(n.date.toISOString().slice(0, 10));
    }
  });

  it("keeps drafts out of the sitemap", () => {
    expect(page("sitemap-0.xml")).not.toContain("example-draft");
  });

  it("выводит опубликованные заметки списком вместо пустого состояния", () => {
    const html = page("zametki/index.html");
    expect(html).not.toContain("Первые главы пишутся");
    for (const note of published(notesFromDisk())) expect(html).toContain(`href="/zametki/${note.slug}/"`);
  });

  it("собирает страницу каждой опубликованной заметки", () => {
    for (const note of published(notesFromDisk())) {
      expect(page(`zametki/${note.slug}/index.html`)).toContain('"BlogPosting"');
    }
  });
});

describe.skipIf(!showDrafts)("страница заметки", () => {
  const slug = "example-draft";
  const html = () => page(`zametki/${slug}/index.html`);

  it("описывает заметку в BlogPosting с dateModified и хлебными крошками", () => {
    expect(html()).toContain('"dateModified"');
    expect(html()).toContain('"BreadcrumbList"');
  });

  it("выводит полосу глав", () => {
    expect(html()).toMatch(/<a[^>]*href="\/zametki\/"[^>]*data-go="zametki"/);
  });
});

describe("служебные страницы", () => {
  it("privacy и 404 выводят полосу глав", () => {
    for (const file of ["privacy/index.html", "404.html"]) {
      expect(page(file)).toMatch(/<a[^>]*href="\/zametki\/"[^>]*data-go="zametki"/);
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

describe.skipIf(showDrafts)("номер главы заметки", () => {
  it("на странице заметки совпадает с номером в оглавлении «Заметок», кроме свежей главы", () => {
    const toc = page("zametki/index.html");
    const notes = published(notesFromDisk());
    expect(notes.length).toBeGreaterThanOrEqual(2);
    for (const note of notes.slice(1, 6)) {
      const inToc = toc.match(new RegExp(`href="/zametki/${note.slug}/"[^>]*>\\s*<span class="toc__n"[^>]*>\\s*(\\d+)\\s*</span>`))?.[1];
      const onPage = page(`zametki/${note.slug}/index.html`).match(/Глава (\d+)/)?.[1];
      expect(onPage, note.slug).toBeDefined();
      expect(Number(inToc), note.slug).toBe(Number(onPage));
    }
  });
});

describe.skipIf(showDrafts)("шапка на странице заметки", () => {
  it("подсвечивает главу «Заметки»", () => {
    const note = published(notesFromDisk())[0];
    const links = [...page(`zametki/${note.slug}/index.html`).matchAll(/<a[^>]*data-go="([^"]+)"[^>]*>/g)];
    const current = links.filter((m) => m[0].includes('aria-current="true"')).map((m) => m[1]);
    expect(current).toEqual(["zametki"]);
  });
});

describe("типографика заметок", () => {
  it("склеивает предлоги неразрывным пробелом в свёрстанном тексте", () => {
    expect(page("zametki/outbox-dvoynye-spisaniya/index.html")).toContain("в ");
  });
});

describe.skipIf(showDrafts)("конец заметки", () => {
  it("ведёт обратно в оглавление заметок ссылкой «Все заметки»", () => {
    for (const note of published(notesFromDisk())) {
      const end = page(`zametki/${note.slug}/index.html`).split('class="note__end')[1] ?? "";
      expect(end, note.slug).toMatch(/<a[^>]*href="\/zametki\/"[^>]*>\s*Все заметки/);
    }
  });
});
