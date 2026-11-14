import { describe, expect, it } from "vitest";
import { PAGE_TAG, page } from "./helpers";

const html = page("index.html");

const dialog = (id: string) => {
  const start = html.indexOf(`<dialog class="sheet" id="${id}"`);
  return html.slice(start, html.indexOf("</dialog>", start));
};

const chapterHtml = (chapter: string) =>
  [...html.matchAll(PAGE_TAG)]
    .map((match, i, all) => html.slice(match.index, all[i + 1]?.index ?? html.indexOf('<nav class="controls"', match.index)))
    .filter((block) => block.includes(`data-chapter="${chapter}"`))
    .join("\n");

describe("формулировки по отзывам", () => {
  it("расшифровывает КПТ при первом упоминании", () => {
    expect(html).toContain("КПТ (когнитивно-поведенческая терапия)");
    expect(html.match(/КПТ/g)).toHaveLength(1);
  });

  it("подсказывает формат контакта в обеих формах", () => {
    for (const id of ["zayavka", "vstrecha"]) expect(dialog(id)).toContain("@ник в Telegram или email");
  });

  it("анкета встречи мягко просит не писать подробности", () => {
    expect(dialog("vstrecha")).toContain("Достаточно пары слов, подробности обсудим на встрече");
  });

  it("согласие в обеих формах предлагает написать напрямую со ссылками на контакты", () => {
    for (const id of ["zayavka", "vstrecha"]) {
      const form = dialog(id);
      const phrase = form.indexOf("Если не хотите оставлять данные в форме — напишите в");
      expect(phrase).toBeGreaterThan(-1);
      const tail = form.slice(phrase, phrase + 600);
      expect(tail).toContain('href="https://t.me/iknigencev"');
      expect(tail).toContain('href="mailto:knigencev.i@gmail.com"');
    }
  });

  it("на титульном листе рядом с Telegram есть ссылка на email", () => {
    expect(chapterHtml("titul")).toContain('href="mailto:knigencev.i@gmail.com"');
  });

  it("в главе «Психология» кнопка «Познакомиться» есть на странице о ходе встречи", () => {
    const meetingPage = chapterHtml("psihologiya")
      .split(/(?=<div[^>]*\sclass="page[\s"])/)
      .find((block) => block.includes("Как проходит встреча"))!;
    expect(meetingPage).toContain('data-dialog="meeting"');
  });

  it("кнопка заявки зовёт в проект или на интервью, а заявка про агентов называется иначе", () => {
    expect(html).not.toContain(">Обсудить проект<");
    expect(html).toMatch(/Позвать в проект или на интервью|Обсудить проект или работу/);
    expect(dialog("zayavka")).toContain("data-topic-titles");
  });
});
