import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { withPage } from "./setup";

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
  await page.waitForFunction(
    () => !document.documentElement.classList.contains("book-on") || document.documentElement.classList.contains("book-ready"),
    null,
    { timeout: 10000 },
  );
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

describe("размер книги не меняется при листании", () => {
  for (const screen of [...phones, { width: 700, height: 900 }, { width: 1024, height: 768 }, { width: 1440, height: 900 }]) {
    it(`${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await settle(page);
        const size = () => page.evaluate(() => {
          const book = document.querySelector<HTMLElement>("#book")!;
          return `${book.offsetWidth}x${book.offsetHeight}`;
        });
        const onCover = await size();
        await page.evaluate(() => (window as any).__book.turnToPage(3));
        await page.waitForTimeout(500);
        expect(await size()).toBe(onCover);
      });
    });
  }
});
