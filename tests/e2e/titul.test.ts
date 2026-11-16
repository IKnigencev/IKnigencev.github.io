import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { bookSettled, scrollToPage, withPage } from "./setup";

const screens = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
];

describe("титул с оглавлением", () => {
  for (const screen of screens) {
    it(`содержимое титула внутри .page__in, имя и главы видны на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await scrollToPage(page, 2);
        const result = await page.evaluate(() => {
          const titul = document.querySelector<HTMLElement>('#book .page[data-chapter="titul"]')!;
          const inner = titul.querySelector<HTMLElement>(".page__in")!;
          const limit = inner.getBoundingClientRect().bottom + 1;
          const visible = (el: Element) => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
          };
          return {
            lowest: Math.max(...[...inner.children].filter(visible).map((el) => el.getBoundingClientRect().bottom)),
            limit,
            nameVisible: visible(titul.querySelector("h2")!),
            titles: [...titul.querySelectorAll(".toc--titul .t")].filter(visible).map((el) => el.textContent),
          };
        });
        expect(result.lowest).toBeLessThanOrEqual(result.limit);
        expect(result.nameVisible).toBe(true);
        expect(result.titles).toEqual(chapters.map((c) => c.title));
      });
    });
  }
});
