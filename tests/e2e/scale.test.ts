import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });

const razrabotkaParagraphSize = (page: Page) =>
  page.evaluate(() => {
    const paragraph = document.querySelector<HTMLElement>('.page[data-chapter="razrabotka"] .page__in > p:not([class])');
    return paragraph ? parseFloat(getComputedStyle(paragraph).fontSize) : 0;
  });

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

  it("после сужения окна до телефона страница принимает портретную пропорцию 0,6", async () => {
    await withPage({ width: 1024, height: 768 }, "/razrabotka/", async (page) => {
      await ready(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(() => (window as any).__book.getOrientation() === "portrait", null, { timeout: 5000 });
      await page.waitForTimeout(500);
      const ratios = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("#book .page")]
          .filter((el) => el.getClientRects().length > 0)
          .map((el) => el.offsetWidth / el.offsetHeight),
      );
      expect(ratios).toHaveLength(1);
      expect(ratios[0]).toBeCloseTo(0.6, 2);
      expect(await visiblePageHeight(page)).toBeGreaterThanOrEqual(600);
    });
  });
});
