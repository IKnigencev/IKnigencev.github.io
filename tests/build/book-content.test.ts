import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { page } from "./helpers";

const html = page("index.html");
const PAGE_TAG = /<div[^>]*\sclass="page[\s"][^>]*>/g;

function withoutChapter(source: string, chapter: string): string {
  const starts = [...source.matchAll(PAGE_TAG)];
  let rest = source;
  for (let i = starts.length - 1; i >= 0; i--) {
    const [tag] = starts[i];
    if (!tag.includes(`data-chapter="${chapter}"`)) continue;
    const from = starts[i].index;
    const to = starts[i + 1]?.index ?? source.indexOf('<nav class="controls"', from);
    rest = rest.slice(0, from) + rest.slice(to);
  }
  return rest;
}

describe("содержимое книги", () => {
  it("содержит факты всех глав", () => {
    for (const text of [
      "Umbrellio",
      "Билайн (Callibri)",
      "Umbrellio · Билайн (Callibri) · УрФУ",
      "2M+",
      "p99",
      "ClickHouse",
      "Elasticsearch",
      "НЦРДО",
      "Заначка",
      "Вы здесь, чтобы",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("сохраняет смысл обещаний глав в оглавлении", () => {
    const toc = html.slice(html.indexOf('id="oglavlenie"'), html.indexOf("Вы здесь, чтобы"));
    const promise = (id: string) =>
      new RegExp(`data-go="${id}"[^>]*>[\\s\\S]*?<small>([\\s\\S]*?)</small>`).exec(toc)?.[1] ?? "";
    expect(promise("razrabotka")).toContain("AI-агент");
    expect(promise("proekty")).toContain("Заначка");
    expect(promise("proekty")).toContain("маркетплейс цифровых товаров");
    expect(promise("psihologiya")).toContain("психолога-консультанта");
    expect(promise("zametki")).toContain("агент");
  });

  it("подписывает оглавление на странице оглавления", () => {
    const tocPage = html.slice(html.indexOf('id="oglavlenie"'), html.indexOf('class="toc"'));
    expect(tocPage).toContain("Оглавление");
  });

  it("называет главу «Проекты» заголовком главы", () => {
    expect(html).toMatch(/<h[12][^>]*>Проекты<\/h[12]>/);
  });

  it("ссылается на конфиденциальность и RSS", () => {
    expect(html).toContain('href="/privacy/"');
    expect(html).toContain('href="/rss.xml"');
  });

  it("упоминает GGSEL только в главе «Проекты»", () => {
    const proekty = html.length - withoutChapter(html, "proekty").length;
    expect(proekty).toBeGreaterThan(0);
    expect(html).toContain("GGSEL");
    expect(withoutChapter(html, "proekty")).not.toContain("GGSEL");
  });

  it("не публикует запрещённое", () => {
    for (const text of ["Москва", "80.9", "agent-setup", "tel:"]) expect(html).not.toContain(text);
    expect(html.split("Глубок").length - 1).toBeLessThanOrEqual(1);
  });

  it("собрана из чётного числа страниц", () => {
    const pages = html.match(PAGE_TAG) ?? [];
    expect(pages.length).toBeGreaterThan(2);
    expect(pages.length % 2).toBe(0);
  });

  it("ставит левые страницы на нечётные индексы", () => {
    const pages = html.match(PAGE_TAG) ?? [];
    pages.forEach((tag, index) => {
      expect(tag, `страница ${index}`).toContain(index % 2 === 1 ? "page--left" : "page--right");
    });
  });

  it("выводит резюме, только если файл есть", () => {
    expect(html.includes('href="/resume.pdf"')).toBe(existsSync("public/resume.pdf"));
  });
});
