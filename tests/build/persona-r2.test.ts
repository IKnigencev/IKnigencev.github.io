import { describe, expect, it } from "vitest";
import { PAGE_TAG, page } from "./helpers";

const html = page("index.html");

const dialog = (id: string) => {
  const start = html.indexOf(`<dialog class="sheet" id="${id}"`);
  return html.slice(start, html.indexOf("</dialog>", start));
};

const firstPageOf = (chapter: string) => {
  const blocks = [...html.matchAll(PAGE_TAG)].map((match, i, all) => html.slice(match.index, all[i + 1]?.index));
  return blocks.find((block) => block.includes(`data-chapter="${chapter}"`))!;
};

describe("формулировки по отзывам, круг 2", () => {
  it("первая страница «Психологии» называет, кто проводит встречи", () => {
    const first = firstPageOf("psihologiya");
    expect(first).toContain("Встречи провожу я, Иван Книженцев");
    expect(first).toContain("backend-разработчик");
  });

  it("строка про связь без формы стоит перед согласием", () => {
    for (const id of ["zayavka", "vstrecha"]) {
      const form = dialog(id);
      const hint = form.indexOf("Если не хотите оставлять данные в форме — напишите в");
      expect(hint).toBeGreaterThan(-1);
      expect(hint).toBeLessThan(form.indexOf('name="consent"'));
    }
  });

  it("подсказка контакта совпадает с подписью и упоминает номер", () => {
    expect(dialog("zayavka")).toContain("Telegram, email или телефон");
    for (const id of ["zayavka", "vstrecha"]) expect(dialog(id)).toContain("@ник, email или номер");
  });

  it("под кнопкой отправки сказано, как придёт ответ", () => {
    const after = (id: string, phrase: string) => {
      const form = dialog(id);
      const submit = form.indexOf('type="submit"');
      expect(submit).toBeGreaterThan(-1);
      expect(form.indexOf(phrase)).toBeGreaterThan(submit);
    };
    after("zayavka", "Отвечу по контакту, который вы указали");
    after("vstrecha", "Отвечу выбранным способом связи по контакту, который вы указали");
  });
});
