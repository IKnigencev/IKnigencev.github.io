import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { bookSettled, withPage } from "./setup";


const razrabotkaParagraphSize = (page: Page) =>
  page.evaluate(() => {
    const paragraph = document.querySelector<HTMLElement>('.page[data-chapter="razrabotka"] .page__in > p:not([class])');
    return paragraph ? parseFloat(getComputedStyle(paragraph).fontSize) : 0;
  });

describe("размер книги и кегль", () => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ]) {
    it(`на ${viewport.width}x${viewport.height} кегль абзаца «Разработки» от 14 до 16.5 px`, async () => {
      await withPage(viewport, "/razrabotka/", async (page) => {
        await bookSettled(page);
        const size = await razrabotkaParagraphSize(page);
        expect(size).toBeGreaterThanOrEqual(14);
        expect(size).toBeLessThanOrEqual(16.5);
      });
    });
  }

  it("на 390x844 кегль абзаца не меньше 14 px", async () => {
    await withPage({ width: 390, height: 844 }, "/razrabotka/", async (page) => {
      await bookSettled(page);
      expect(await razrabotkaParagraphSize(page)).toBeGreaterThanOrEqual(14);
    });
  });
});

const screens = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

describe("книга не наезжает на шапку", () => {
  for (const screen of screens) {
    for (const path of ["/", "/razrabotka/"]) {
      it(`${screen.width}x${screen.height}, ${path}`, async () => {
        await withPage(screen, path, async (page) => {
          await bookSettled(page);
          const gap = await page.evaluate((path) => {
            const first = document.querySelector<HTMLElement>(path === "/" ? "#book .page" : '#book .page[data-chapter="razrabotka"]')!;
            return first.getBoundingClientRect().top - document.querySelector<HTMLElement>("header.bar")!.getBoundingClientRect().bottom;
          }, path);
          expect(gap).toBeGreaterThanOrEqual(path === "/" ? 8 : -1);
        });
      });
    }
  }
});
