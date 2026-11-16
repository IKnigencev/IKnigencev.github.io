import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { chapterLabel } from "../../src/lib/book";
import { BOOK_END, PAGE_TAG, page } from "./helpers";

const html = page("index.html");
const tags = [...html.matchAll(PAGE_TAG)];
const bookEnd = html.indexOf(BOOK_END, tags.at(-1)!.index);
let paperCount = 0;
const pages = tags.map((match, i) => {
  const [tag] = match;
  const body = html.slice(match.index + tag.length, tags[i + 1]?.index ?? bookEnd);
  const paper = !/\b(cover|endpaper)\b/.test(/class="([^"]*)"/.exec(tag)?.[1] ?? "");
  if (paper) paperCount++;
  return {
    index: i,
    chapter: /data-chapter="([^"]*)"/.exec(tag)?.[1] ?? "",
    side: tag.includes("page--left") ? "left" : "right",
    unnumbered: !paper || tag.includes('data-chapter="titul"'),
    bookNumber: paper ? paperCount : undefined,
    body,
  };
});
const text = (fragment: string) => fragment.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const head = (body: string) => /<p class="page__head"[^>]*>([\s\S]*?)<\/p>/.exec(body)?.[1];
const pageNumber = (body: string) => /<p class="page__num"[^>]*>([\s\S]*?)<\/p>/.exec(body)?.[1];
const openers = new Set(chapters.map((c) => pages.find((p) => p.chapter === c.id)!.index));

describe("колонтитулы и номера страниц", () => {
  it("нумерует бумажные страницы с титула, не считая обложки и форзацы", () => {
    const paper = pages.filter((p) => !p.unnumbered);
    expect(paper.length).toBeGreaterThan(10);
    expect(pages.find((p) => p.chapter === "titul")?.bookNumber).toBe(1);
    expect(text(pageNumber(pages.find((p) => p.chapter === "razrabotka")!.body) ?? "")).toBe("4");
    for (const p of paper) expect(text(pageNumber(p.body) ?? ""), `страница ${p.index}`).toBe(String(p.bookNumber));
  });

  it("ставит нечётные номера на правые страницы", () => {
    for (const p of pages.filter((p) => !p.unnumbered))
      expect(p.bookNumber! % 2, `страница ${p.index}`).toBe(p.side === "right" ? 1 : 0);
  });

  it("скрывает колонтитул, колонцифру и цифру опенера от экранных чтецов", () => {
    const apparatus = [...html.matchAll(/<p class="(?:page__head|page__num|opener-num)"[^>]*>/g)].map(([tag]) => tag);
    expect(apparatus.length).toBeGreaterThan(10);
    for (const tag of apparatus) expect(tag).toContain('aria-hidden="true"');
  });

  it("не нумерует обложки, форзацы и титул", () => {
    for (const p of pages.filter((p) => p.unnumbered)) expect(pageNumber(p.body), `страница ${p.index}`).toBeUndefined();
  });

  it("ставит контурную цифру главы на опенер и убирает с него колонтитул", () => {
    for (const c of chapters) {
      const opener = pages.find((p) => p.chapter === c.id)!;
      const digit = /<p class="opener-num"[^>]*>([\s\S]*?)<\/p>/.exec(opener.body)?.[1];
      expect(text(digit ?? ""), c.id).toBe(String(c.n).padStart(2, "0"));
      expect(head(opener.body), c.id).toBeUndefined();
    }
  });

  it("подписывает рядовые страницы: слева автор, справа глава", () => {
    const regular = pages.filter((p) => !p.unnumbered && !openers.has(p.index));
    for (const p of regular) {
      const expected = p.side === "left" ? "Иван Книженцев" : chapterLabel(p.chapter);
      expect(text(head(p.body) ?? ""), `страница ${p.index}`).toBe(expected);
    }
  });

  it("не повторяет колонтитул кикером", () => {
    for (const p of pages) {
      const kicker = /<p class="kicker"[^>]*>([\s\S]*?)<\/p>/.exec(p.body)?.[1];
      const pageHead = head(p.body);
      if (!kicker || !pageHead) continue;
      expect(text(pageHead), `страница ${p.index}`).not.toContain(text(kicker));
    }
  });
});
