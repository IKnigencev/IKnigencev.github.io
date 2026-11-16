import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

type PageShape = { chapter: string; classes: string; id: string; head: string; blocks: string[] };

const MIN_MARKS = 3;

const shapes = (page: Page, withMarks: boolean) =>
  page.evaluate((withMarks) => {
    const signature = (el: Element) =>
      /^H[1-3]$/.test(el.tagName) ? `${el.tagName}:${el.textContent?.trim()}` : `${el.tagName}.${el.className}`;
    return [...document.querySelectorAll<HTMLElement>("#book .page")].map((page) => {
      const inner = page.querySelector(":scope > .page__in")!;
      const blocks = [...inner.children]
        .filter((el) => !el.matches(".page__head, .page__num, script"))
        .map((el) => (el.hasAttribute("data-split") ? "|" : signature(el)))
        .filter((block) => withMarks || block !== "|");
      return {
        chapter: page.dataset.chapter ?? "",
        classes: [...page.classList].filter((c) => c.startsWith("page") || c === "cover" || c === "endpaper").join(" "),
        id: page.id,
        head: inner.querySelector(":scope > .page__head")?.textContent ?? "",
        blocks,
      };
    });
  }, withMarks);

const splitByMarks = (source: PageShape[]): PageShape[] =>
  source.flatMap((shape) => {
    const groups: string[][] = [[]];
    for (const block of shape.blocks) block === "|" ? groups.push([]) : groups[groups.length - 1].push(block);
    return groups.map((blocks, half) => ({ ...shape, id: half === 0 ? shape.id : "", blocks }));
  });

const sourcePages = async () => {
  let source: PageShape[] = [];
  await withPage({ width: 390, height: 844 }, "/", async (page) => (source = await shapes(page, true)), { javaScriptEnabled: false });
  return source;
};

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });

describe("деление страниц по меткам", () => {
  it("в портрете страница с меткой делится по ней, атрибуты и колонтитул копируются", async () => {
    const source = await sourcePages();
    const marks = source.reduce((sum, shape) => sum + shape.blocks.filter((b) => b === "|").length, 0);
    expect(marks).toBeGreaterThanOrEqual(MIN_MARKS);
    expect(source.some((shape) => !shape.blocks.includes("|"))).toBe(true);

    await withPage({ width: 390, height: 844 }, "/", async (page) => {
      await ready(page);
      expect(await shapes(page, true)).toEqual(splitByMarks(source));
    });
  });

  it("в альбоме страницы не делятся", async () => {
    const source = await sourcePages();
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await ready(page);
      expect(await shapes(page, true)).toEqual(source);
    });
  });

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    it(`номера страниц идут подряд с титула на ${viewport.width}x${viewport.height}`, async () => {
      await withPage(viewport, "/", async (page) => {
        await ready(page);
        const numbers = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("#book .page")]
            .filter((el) => !el.matches(".cover, .endpaper"))
            .map((el, i) => ({ expected: String(i + 1), actual: el.querySelector(".page__num")?.textContent ?? String(i + 1) })),
        );
        expect(numbers.map((n) => n.actual)).toEqual(numbers.map((n) => n.expected));
      });
    });
  }
});

describe("запасная колонка", () => {
  const failingFlip = `(() => {
    const insert = Element.prototype.insertAdjacentHTML;
    Element.prototype.insertAdjacentHTML = function (position, html) {
      if (String(html).includes("stf__")) throw new Error("page-flip недоступен");
      return insert.call(this, position, html);
    };
  })();`;

  it("если книгу не удалось создать в портрете, колонка содержит все исходные страницы", async () => {
    const source = await sourcePages();
    await withPage({ width: 390, height: 844 }, "/", async (page) => {
      await page.waitForFunction(() => !document.documentElement.classList.contains("book-on"), null, { timeout: 5000 });
      expect(await shapes(page, true)).toEqual(source);
    }, { initScript: failingFlip });
  });
});
