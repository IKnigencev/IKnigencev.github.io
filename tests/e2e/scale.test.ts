import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });

const razrabotkaParagraphSize = (page: Page) =>
  page.evaluate(() => {
    const paragraph = document.querySelector<HTMLElement>('.page[data-chapter="razrabotka"] .page__in > p:not([class])');
    return paragraph ? parseFloat(getComputedStyle(paragraph).fontSize) : 0;
  });

const settled = (page: Page) =>
  page.waitForFunction(() => (window as any).__book.getState() === "read", null, { timeout: 5000 });

const currentIndex = (page: Page) => page.evaluate(() => (window as any).__book.getCurrentPageIndex() as number);

const visibleChapters = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("#book .page")]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => el.dataset.chapter ?? ""),
  );

const visiblePageHeight = (page: Page) =>
  page.evaluate(() => {
    const visible = [...document.querySelectorAll<HTMLElement>("#book .page")].filter((el) => el.getClientRects().length > 0);
    return Math.max(0, ...visible.map((el) => el.offsetHeight));
  });

describe("размер книги и кегль", () => {
  it("на 1920x1080 книга шире 1100 px", async () => {
    await withPage({ width: 1920, height: 1080 }, "/", async (page) => {
      await ready(page);
      const width = await page.evaluate(() => document.querySelector<HTMLElement>(".book-wrap")!.offsetWidth);
      expect(width).toBeGreaterThan(1100);
    });
  });

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ]) {
    it(`на ${viewport.width}x${viewport.height} кегль абзаца «Разработки» от 14 до 16.5 px`, async () => {
      await withPage(viewport, "/razrabotka/", async (page) => {
        await ready(page);
        const size = await razrabotkaParagraphSize(page);
        expect(size).toBeGreaterThanOrEqual(14);
        expect(size).toBeLessThanOrEqual(16.5);
      });
    });
  }

  it("на 390x844 страница не ниже 600 px, кегль абзаца не меньше 14 px", async () => {
    await withPage({ width: 390, height: 844 }, "/razrabotka/", async (page) => {
      await ready(page);
      await page.waitForFunction(() => (window as any).__book.getState() === "read", null, { timeout: 5000 });
      expect(await visiblePageHeight(page)).toBeGreaterThanOrEqual(600);
      expect(await razrabotkaParagraphSize(page)).toBeGreaterThanOrEqual(14);
    });
  });

  it("при смене ширины окна в обе стороны видна та же глава и пропорция страницы меняется", async () => {
    const phone = { width: 390, height: 844 };
    const desktop = { width: 1440, height: 900 };
    await withPage(phone, "/razrabotka/", async (page) => {
      await ready(page);
      await settled(page);
      const startIndex = await currentIndex(page);
      for (const [viewport, orientation, ratio] of [
        [desktop, "landscape", 440 / 616],
        [phone, "portrait", 0.6],
        [desktop, "landscape", 440 / 616],
      ] as const) {
        await page.setViewportSize(viewport);
        await page.waitForFunction(
          ({ orientation, ratio, pages }) =>
            (window as any).__book.getOrientation() === orientation &&
            [...document.querySelectorAll<HTMLElement>("#book .page")]
              .filter((el) => el.getClientRects().length > 0)
              .every((el, _, visible) => visible.length === pages && Math.abs(el.offsetWidth / el.offsetHeight - ratio) < 0.01),
          { orientation, ratio, pages: orientation === "portrait" ? 1 : 2 },
          { timeout: 5000 },
        );
        await settled(page);
        expect(await visibleChapters(page)).toContain("razrabotka");
        if (orientation === "portrait") expect(await currentIndex(page)).toBe(startIndex);
        else expect(await visibleChapters(page)).toHaveLength(2);
      }
      expect(await visiblePageHeight(page)).toBeGreaterThanOrEqual(600);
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

describe("книга не наезжает на шапку и подпись", () => {
  for (const screen of screens) {
    for (const path of ["/", "/razrabotka/"]) {
      it(`${screen.width}x${screen.height}, ${path}`, async () => {
        await withPage(screen, path, async (page) => {
          await ready(page);
          await page.waitForFunction(() => document.getAnimations().every((a) => a.playState === "finished"), null, { timeout: 5000 });
          const box = await page.evaluate(() => {
            const rect = (selector: string) => document.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
            return { book: rect("#book"), header: rect("header.bar"), controls: rect(".controls"), label: rect("#label") };
          });
          expect(box.book.top - box.header.bottom).toBeGreaterThanOrEqual(8);
          expect(box.controls.top - box.book.bottom).toBeGreaterThanOrEqual(0);
          expect(box.label.top - box.book.bottom).toBeGreaterThanOrEqual(8);
        });
      });
    }
  }
});
