import { describe, expect, it } from "vitest";
import { coverQuestions } from "../../src/data/cover-questions";
import { DEFAULT_QUESTION } from "../../src/lib/cover";
import { page } from "./helpers";

const html = page("index.html");

describe("главная", () => {
  it("показывает вопрос по умолчанию и строку позиционирования", () => {
    expect(html).toContain(DEFAULT_QUESTION.text);
    expect(html).toContain("Senior Backend · Ruby &amp; Go");
  });

  it("передаёт скрипту все вопросы обложки с весами", () => {
    for (const q of coverQuestions) {
      expect(html).toContain(q.text);
      expect(html).toContain(`"weight":${q.weight}`);
    }
  });

  it("содержит ровно один h1 с фамилией", () => {
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>(?:(?!<\/h1>)[\s\S])*Книженцев(?:(?!<\/h1>)[\s\S])*<\/h1>/);
  });

  it("выводит полосу глав с путями и data-go", () => {
    for (const href of ["/razrabotka/", "/proekty/", "/psihologiya/", "/zametki/"]) {
      expect(html).toMatch(new RegExp(`<a[^>]*href="${href}"[^>]*data-go="[a-z-]+"`));
    }
    expect(html).toMatch(/<a[^>]*href="\/#oglavlenie"[^>]*data-go="oglavlenie"/);
  });

  it("не грузит скрипты с CDN и GSAP", () => {
    expect(html).not.toMatch(/unpkg\.com|cdnjs|gsap/i);
  });

  it("не ставит инлайновых стилей на страницы книги", () => {
    const pages = html.match(/<div[^>]*class="page[\s"][^>]*>/g) ?? [];
    expect(pages.length).toBeGreaterThan(0);
    for (const tag of pages) expect(tag).not.toMatch(/\sstyle=/);
  });

  it("описывает человека в JSON-LD", () => {
    expect(html).toMatch(/"@type":"Person"/);
    expect(html).toContain('"@id":"https://iknigencev.github.io/#person"');
  });
});
