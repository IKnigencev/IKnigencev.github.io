import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { bookSettled, withPage } from "./setup";

const screens = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 844, height: 390 },
];
const phones = screens.slice(0, 3);
const SIDE_MARGIN = 16;

const settle = async (page: Page) => {
  await bookSettled(page);
  await page.waitForTimeout(500);
};
const scrollWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

describe("документ не шире экрана", () => {
  for (const screen of screens) {
    const label = `${screen.width}x${screen.height}`;
    for (const path of ["/", ...chapters.map((c) => `/${c.id}/`)]) {
      it(`${label}, ${path}`, async () => {
        await withPage(screen, path, async (page) => {
          await settle(page);
          expect(await scrollWidth(page)).toBeLessThanOrEqual(screen.width);
        });
      });
    }
  }
});

describe("книга на телефоне занимает ширину экрана, если хватает высоты", () => {
  for (const screen of phones) {
    it(`${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/razrabotka/", async (page) => {
        await settle(page);
        const box = await page.evaluate(() => {
          const stage = document.querySelector<HTMLElement>(".stage")!;
          const style = getComputedStyle(stage);
          const book = document.querySelector<HTMLElement>(".book-wrap")!;
          return {
            width: book.offsetWidth,
            height: book.offsetHeight,
            room: stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom),
          };
        });
        const fullWidth = box.width >= screen.width - 2 * SIDE_MARGIN;
        const fullHeight = box.height >= box.room - 2;
        expect(fullWidth || fullHeight, JSON.stringify(box)).toBe(true);
      });
    });
  }
});

describe("обрез страниц тонкий и приглушённый", () => {
  it("полосы не шире 8 px в начале и в конце книги и цвета бледные", async () => {
    await withPage({ width: 1440, height: 900 }, "/razrabotka/", async (page) => {
      await settle(page);
      const measure = () =>
        page.evaluate(() => {
          const book = document.getElementById("book")!;
          const side = (pseudo: "::before" | "::after") => {
            const s = getComputedStyle(book, pseudo);
            return { width: parseFloat(s.width), image: s.backgroundImage };
          };
          return [side("::before"), side("::after")];
        });
      const atStart = await measure();
      await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
      await page.waitForTimeout(200);
      const atEnd = await measure();
      for (const edge of [...atStart, ...atEnd]) {
        expect(edge.width).toBeLessThanOrEqual(8);
        expect(edge.image).toContain("rgb(227, 230, 221)");
        expect(edge.image).toContain("rgb(201, 206, 193)");
      }
    });
  });
});
