import { describe, expect, it } from "vitest";
import { PAGE_TAG, page } from "./helpers";

const html = page("index.html");

const dialog = (id: string) => {
  const start = html.indexOf(`<dialog class="sheet" id="${id}"`);
  return html.slice(start, html.indexOf("</dialog>", start));
};

const pageBlocks = [...html.matchAll(PAGE_TAG)].map((match, i, all) =>
  html.slice(match.index, all[i + 1]?.index ?? html.indexOf('<nav class="controls"', match.index)),
);
const chapterHtml = (chapter: string) => pageBlocks.filter((block) => block.includes(`data-chapter="${chapter}"`)).join("\n");
const text = (fragment: string) => fragment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("формулировки по отзывам, круг 3", () => {
  it("строка про обновление правил в кейсе Umbrellio читается одной фразой", () => {
    const razrabotka = text(chapterHtml("razrabotka"));
    expect(razrabotka).toContain("новое правило в работе за 5 мин вместо 1–2 дней");
    expect(razrabotka).not.toContain("новое правило в работе вместо 1–2 дней");
  });

  it("цифры на титульном листе привязаны к Umbrellio", () => {
    expect(text(chapterHtml("titul"))).toContain("через антифрод Umbrellio 2M+");
  });

  it("общая форма заявки называется нейтрально и подсказывает пример", () => {
    const form = dialog("zayavka");
    expect(form).toContain('aria-label="Проект, работа или вопрос"');
    expect(form).toMatch(/<h2[^>]*>Проект, работа или вопрос<\/h2>/);
    expect(form).toContain("Что нужно сделать или о чём поговорить");
    expect(form).toContain("Например: нужен backend на Go для платёжного сервиса, или вакансия Senior Ruby — пара фраз о задаче");
    expect(form).toContain("Например: команда из 8 человек, GitLab и Jira, хотим агентов для ревью");
  });

  it("строка про связь без формы стоит отдельным абзацем вне поля согласия", () => {
    for (const id of ["zayavka", "vstrecha"]) {
      const form = dialog(id);
      const hint = form.indexOf("Если не хотите оставлять данные в форме");
      const between = form.slice(hint, form.indexOf('name="consent"'));
      expect(between).toContain('<div class="field"');
      expect(form.slice(form.lastIndexOf("<p", hint), hint)).toContain("form-direct");
    }
  });

  it("страница и пункт оглавления про агентов называются одинаково, с командой", () => {
    expect(text(chapterHtml("razrabotka"))).toContain("AI-агенты для разработчика и команды");
    expect(text(chapterHtml("oglavlenie"))).toContain("AI-агенты для разработчика и команды");
  });

  it("подсказка листания для касания своя", () => {
    expect(html).toContain("Листайте свайпом вверх");
    expect(html).toContain("Прокрутите, чтобы листать");
  });

  it("анкета встречи разрешает писать о состоянии и подсказывает ожидания", () => {
    const form = dialog("vstrecha");
    expect(form).toContain("Достаточно пары слов о том, что беспокоит. Медицинские диагнозы и подробности писать не нужно — обсудим на встрече.");
    expect(form).toContain("Например: понять, подходит ли мне консультация");
  });

  it("перед перечнем «что это не» сказано, что это", () => {
    const psy = text(chapterHtml("psihologiya"));
    const line = psy.indexOf("Это знакомство и спокойный разговор о вашем запросе.");
    expect(line).toBeGreaterThan(-1);
    expect(line).toBeLessThan(psy.indexOf("не психотерапия"));
  });
});
