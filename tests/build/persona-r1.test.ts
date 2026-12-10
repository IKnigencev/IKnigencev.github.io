import { describe, expect, it } from "vitest";
import { BOOK_END, PAGE_TAG, page } from "./helpers";

const html = page("index.html");

const chapterHtml = (chapter: string) =>
  [...html.matchAll(PAGE_TAG)]
    .map((match, i, all) => html.slice(match.index, all[i + 1]?.index ?? html.indexOf(BOOK_END, match.index)))
    .filter((block) => block.includes(`data-chapter="${chapter}"`))
    .join("\n");

describe("формулировки по отзывам", () => {
  it("расшифровывает КПТ при первом упоминании", () => {
    expect(html).toContain("КПТ (когнитивно-поведенческая терапия)");
    expect(html.match(/КПТ/g)).toHaveLength(1);
  });

  it("на титульном листе рядом с Telegram есть ссылка на email", () => {
    expect(chapterHtml("titul")).toContain('href="mailto:knigencev.i@gmail.com"');
  });

  it("в главе «Психология» «Познакомиться» стоит на опенере и на последней странице", () => {
    const pages = chapterHtml("psihologiya").split(/(?=<div[^>]*\sclass="page[\s"])/).filter((block) => block.trim());
    const withButton = pages.map((block) => block.includes('href="https://t.me/iknigencev?text='));
    expect(withButton).toEqual(pages.map((_, i) => i === 0 || i === pages.length - 1));
  });

  it("заявка на проект и заявка про агентов называются по-разному", () => {
    expect(html).not.toContain(">Обсудить проект<");
    expect(html).toMatch(/Позвать в проект или на интервью/);
    expect(chapterHtml("razrabotka")).toContain("Настроить агентов");
  });
});
