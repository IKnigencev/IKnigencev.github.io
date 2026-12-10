import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOOK_END, PAGE_TAG, page, withoutChapter } from "./helpers";

const html = page("index.html");
describe("содержимое книги", () => {
  it("содержит факты всех глав", () => {
    for (const text of [
      "Umbrellio",
      "Билайн (Callibri)",
      "Umbrellio · Билайн (Callibri) · УрФУ",
      "2M+",
      "ClickHouse",
      "Elasticsearch",
      "НЦРДО",
      "Заначка",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("сохраняет смысл обещаний глав в оглавлении", () => {
    const toc = pageBlocks("titul").join("");
    const promise = (id: string) =>
      new RegExp(`data-go="${id}"[^>]*>[\\s\\S]*?<small[^>]*>([\\s\\S]*?)</small>`).exec(toc)?.[1] ?? "";
    expect(promise("razrabotka")).toContain("AI-агент");
    expect(promise("proekty")).toContain("Заначка");
    expect(promise("proekty")).toContain("маркетплейс цифровых товаров");
    expect(promise("psihologiya")).toContain("психолога-консультанта");
    expect(promise("zametki")).toContain("агент");
  });

  it("подписывает оглавление на титуле", () => {
    const [titul] = pageBlocks("titul");
    expect(titul).toContain('id="oglavlenie"');
    expect(titul.slice(0, titul.indexOf("toc--titul"))).toContain("Оглавление");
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

const pageBlocks = (chapter: string) =>
  [...html.matchAll(PAGE_TAG)]
    .map((match, i, all) => html.slice(match.index, all[i + 1]?.index ?? html.indexOf(BOOK_END, match.index)))
    .filter((block) => block.includes(`data-chapter="${chapter}"`));
const plain = (fragment: string) => fragment.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

describe("«Разработка» после перепаковки", () => {
  const razrabotka = pageBlocks("razrabotka");

  it("собирает стек одной строкой на опенере из технологий, уже названных в главе", () => {
    const stack = /Стек:\s*([^<]+)</.exec(razrabotka[0])?.[1];
    expect(stack).toBeDefined();
    const rest = plain(razrabotka.slice(1).join(" "));
    const technologies = stack!.split(",").map((t) => t.trim());
    expect(technologies.length).toBeGreaterThanOrEqual(6);
    for (const technology of technologies) expect(rest, technology).toContain(technology);
  });

  it("открывается лентой опыта вместо фразы с титула", () => {
    const opener = plain(razrabotka[0]);
    for (const place of ["Umbrellio", "с августа 2026", "Билайн (Callibri)", "2022–2026", "техлид группы с 2025", "УрФУ", "2022"])
      expect(opener).toContain(place);
    expect(opener).not.toContain("Четыре года коммерческой разработки");
    expect(razrabotka.some((block) => block.includes(">Образование<"))).toBe(false);
  });

  it("зовёт в проект только с опенера, а настроить агентов только в конце блока AI", () => {
    const withRequest = razrabotka.map((block) => block.includes('data-track="request-click-razrabotka"'));
    const withAgents = razrabotka.map((block) => block.includes('data-track="request-click-ai"'));
    expect(withRequest).toEqual(razrabotka.map((_, i) => i === 0));
    expect(withAgents).toEqual(razrabotka.map((_, i) => i === razrabotka.length - 1));
  });

  it("ставит метки стека только из текста своего кейса", () => {
    const cases = razrabotka.filter((block) => block.includes('class="tags"'));
    expect(cases.map((block) => [...block.matchAll(/<ul class="tags"[^>]*>([\s\S]*?)<\/ul>/g)].length)).toEqual([1, 1]);
    const tagsOf = (block: string) =>
      [.../<ul class="tags"[^>]*>([\s\S]*?)<\/ul>/.exec(block)![1].matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1]);
    expect(cases.map(tagsOf)).toEqual([
      ["Go", "Redis", "Kafka", "ClickHouse"],
      ["ClickHouse", "Elasticsearch", "PostgreSQL"],
    ]);
    for (const block of cases) {
      const caseText = plain(block.replace(/<ul class="tags"[^>]*>[\s\S]*?<\/ul>/, ""));
      for (const tag of tagsOf(block)) expect(caseText).toContain(tag);
    }
  });
});

describe("плотная раскладка книги", () => {
  const razrabotka = pageBlocks("razrabotka");

  it("держит velocity-проверки в роли Umbrellio, а не в результате кейса", () => {
    const role = razrabotka.find((block) => /<h2>(?:<img[^>]*>)?Umbrellio<\/h2>/.test(block))!;
    const result = razrabotka.find((block) => block.includes("<h2>Результат</h2>"))!;
    expect(plain(role)).toMatch(/velocity-проверки на Redis (<|&lt;) 5 мс/);
    expect(plain(result)).not.toContain("velocity");
  });

  it("возвращает институт в ленту опыта на опенере", () => {
    expect(plain(razrabotka[0])).toContain("Институт радиоэлектроники и информационных технологий");
  });

  it("собирает «Билайн (Callibri)» в один разворот", () => {
    const indexes = [...html.matchAll(PAGE_TAG)]
      .map((match, i, all) => ({ i, block: html.slice(match.index, all[i + 1]?.index) }))
      .filter(({ block }) => block.includes("Билайн (Callibri)") && block.includes('data-chapter="razrabotka"') && !block.includes("page--opener"))
      .map(({ i }) => Math.ceil(i / 2));
    expect(new Set(indexes).size).toBe(1);
  });

  it("ставит оглавление четырёх глав на титул без разворота «Вы здесь, чтобы…»", () => {
    const [titul] = pageBlocks("titul");
    const items = titul.match(/<ol class="toc toc--titul">[\s\S]*?<\/ol>/)?.[0].match(/<li>/g) ?? [];
    expect(items).toHaveLength(4);
    for (const href of ["/razrabotka/", "/proekty/", "/psihologiya/", "/zametki/"])
      expect(titul).toContain(`href="${href}"`);
    expect(titul).not.toContain("facts");
    expect(html).not.toContain("Вы здесь, чтобы");
    expect(pageBlocks("oglavlenie")).toHaveLength(0);
  });

  it("не показывает на обложке ссылку на главу и должность", () => {
    const [cover] = pageBlocks("oblozhka").filter((block) => block.includes("page--hard"));
    expect(cover).toContain('id="q"');
    expect(cover).toContain("cover__name");
    expect(cover).not.toContain("cover__pos");
    expect(cover).not.toContain("q-link");
  });

  it("описывает «Заначку» как хранилище и второй мозг, без рилсов", () => {
    const proekty = plain(pageBlocks("proekty").join(" "));
    expect(proekty).toContain("второй мозг");
    expect(proekty).toContain("Telegram-бота");
    expect(proekty).not.toContain("рилс");
  });

  it("обложка без лишних строк, статус на титуле, закладка в шапке", () => {
    const cover = pageBlocks("oblozhka").join("");
    expect(cover).not.toContain("cover__role");
    expect(cover).not.toContain("Готов к новым проектам");
    expect(cover).not.toContain("Продолжить с главы");
    const titul = pageBlocks("titul").join("");
    expect(titul).toContain("Готов к новым проектам — выхожу в течение недели");
    expect(titul).not.toMatch(/в течение недели[^<]*\d/);
    expect(titul).not.toContain("continue-book");
    expect(html).toContain('class="bar__action bar__continue"');
    expect(html).toContain('class="read-end"');
    const razrabotka = pageBlocks("razrabotka").join("");
    for (const icon of ["umbrellio", "beeline", "urfu"]) {
      expect(razrabotka).toContain(`/icons/${icon}.png`);
    }
  });
});
