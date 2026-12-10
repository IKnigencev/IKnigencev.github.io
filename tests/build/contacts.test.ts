import { describe, expect, it } from "vitest";
import { BOOK_END, PAGE_TAG, page } from "./helpers";

const html = page("index.html");

const chapterHtml = (chapter: string) =>
  [...html.matchAll(PAGE_TAG)]
    .map((match, i, all) => html.slice(match.index, all[i + 1]?.index ?? html.indexOf(BOOK_END, match.index)))
    .filter((block) => block.includes(`data-chapter="${chapter}"`))
    .join("\n");

const text = (fragment: string) => fragment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("первый контакт без форм", () => {
  it("на сайте нет ни одного диалога", () => {
    expect(html).not.toContain("<dialog");
    expect(html).not.toContain("data-dialog");
  });

  it("кнопки титула ведут в Telegram с предзаполненным текстом", () => {
    const titul = chapterHtml("titul");
    expect(titul).toContain('href="https://t.me/iknigencev?text=');
    expect(titul).toContain("Отвечу в течение двух дней");
  });

  it("глава «Психология» обещает необязательность, срок ответа и даёт кризисные контакты", () => {
    const psy = text(chapterHtml("psihologiya"));
    expect(psy).toContain("Ни к чему не обязывает");
    expect(psy).toContain("Отвечу в течение двух дней");
    expect(psy).toContain("112");
    expect(psy).toContain("+7 495 989-50-50");
    expect(psy).toContain("Отменить или перенести встречу можно простым сообщением, без объяснений");
  });

  it("конфиденциальность описывает Telegram и не обещает Google Таблицу", () => {
    const psy = text(chapterHtml("psihologiya"));
    expect(psy).toContain("Переписка живёт в Telegram");
    expect(psy).not.toContain("Google Таблиц");
    expect(chapterHtml("psihologiya")).toContain('href="/privacy/"');
  });

  it("шапка ведёт в Telegram, якорей диалогов не осталось", () => {
    expect(html).toContain('class="bar__action bar__write"');
    expect(html).not.toContain("#zayavka");
    expect(html).not.toContain("#vstrecha");
  });
});
