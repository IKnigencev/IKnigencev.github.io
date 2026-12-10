import { describe, expect, it } from "vitest";
import { BOOK_END, PAGE_TAG, page } from "./helpers";

const html = page("index.html");

const pageBlocks = [...html.matchAll(PAGE_TAG)].map((match, i, all) =>
  html.slice(match.index, all[i + 1]?.index ?? html.indexOf(BOOK_END, match.index)),
);
const chapterHtml = (chapter: string) =>
  pageBlocks.filter((block) => block.includes(`data-chapter="${chapter}"`)).join("\n");
const text = (fragment: string) => fragment.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("формулировки по отзывам, круг 3", () => {
  it("строка про обновление правил в кейсе Umbrellio читается одной фразой", () => {
    const razrabotka = text(chapterHtml("razrabotka"));
    expect(razrabotka).toContain("новое правило в работе за 5 мин вместо 1–2 дней");
    expect(razrabotka).not.toContain("новое правило в работе вместо 1–2 дней");
  });

  it("страница и пункт оглавления про агентов называются одинаково, с командой", () => {
    expect(text(chapterHtml("razrabotka"))).toContain("AI-агенты для разработчика и команды");
    expect(text(chapterHtml("titul"))).toContain("AI-агенты для разработчика и команды");
  });

  it("перед перечнем «что это не» сказано, что это", () => {
    const psy = text(chapterHtml("psihologiya"));
    const line = psy.indexOf("Это знакомство и спокойный разговор о вашем запросе.");
    expect(line).toBeGreaterThan(-1);
    expect(line).toBeLessThan(psy.indexOf("не психотерапия"));
  });
});
