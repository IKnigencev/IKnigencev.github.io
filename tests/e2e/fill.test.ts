import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const MIN_FILL = 0.5;

describe("заполнение страниц", () => {
  it(`на 1440x900 содержимое рядовой страницы занимает не меньше ${MIN_FILL} рабочего поля`, async () => {
    await withPage(desktop, "/", async (page) => {
      await page.waitForSelector("html.book-ready", { timeout: 10000 });
      const pageCount = await page.locator("#book .page").count();
      const fills = new Map<number, number>();

      for (let index = 1; index < pageCount; index += 2) {
        await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
        await page.waitForTimeout(700);
        const measured = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>("#book .page")].flatMap((el, i) => {
            const inner = el.querySelector<HTMLElement>(".page__in");
            if (!inner || el.getClientRects().length === 0) return [];
            const box = inner.getBoundingClientRect();
            const style = getComputedStyle(inner);
            const head = inner.querySelector(".page__head")?.getBoundingClientRect();
            const num = inner.querySelector(".page__num")?.getBoundingClientRect();
            const top = head ? head.bottom : box.top + parseFloat(style.paddingTop);
            const bottom = num ? num.top : box.bottom - parseFloat(style.paddingBottom);
            const content = [...inner.children]
              .filter((child) => !child.matches(".page__head, .page__num, .folio, .colophon, script"))
              .map((child) => child.getBoundingClientRect())
              .filter((rect) => rect.height > 0);
            if (content.length === 0) return [{ i, fill: 0 }];
            const used = Math.max(...content.map((r) => r.bottom)) - Math.min(...content.map((r) => r.top));
            return [{ i, fill: used / (bottom - top) }];
          }),
        );
        for (const { i, fill } of measured) fills.set(i, fill);
      }

      const regular = await page.evaluate(() => {
        const all = [...document.querySelectorAll<HTMLElement>("#book .page")];
        const chapters = all.map((el) => el.dataset.chapter);
        const opensSection = (el: HTMLElement) =>
          el.classList.contains("page--opener") || Boolean(el.querySelector(".chapter-title"));
        const closesChapter = (i: number) => chapters.lastIndexOf(chapters[i]) === i;
        return all
          .map((el, i) => ({ el, i, chapter: chapters[i] ?? "" }))
          .filter(({ el, i }) => el.querySelector(".page__num") && !opensSection(el) && !closesChapter(i))
          .map(({ i, chapter }) => ({ i, chapter }));
      });
      const sparse = regular
        .filter(({ i }) => (fills.get(i) ?? 0) < MIN_FILL)
        .map(({ i, chapter }) => `${i} (${chapter}: ${(fills.get(i) ?? 0).toFixed(2)})`);

      expect(regular.length).toBeGreaterThanOrEqual(10);
      expect(sparse, `недозаполнены страницы ${sparse.join(", ")}`).toEqual([]);
    });
  });
});
