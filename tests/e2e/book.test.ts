import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 375, height: 667 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const label = (page: Page) => page.locator("#label").evaluate((el) => el.textContent ?? "");
const labelContains = (page: Page, text: string) =>
  page.waitForFunction((t) => document.getElementById("label")?.textContent?.includes(t), text, { timeout: 5000 });

describe("книга", () => {
  it("на 1440x900 закрыта, обложка по центру, вопрос виден сразу", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await ready(page);
        const box = await page.locator("#book .page").first().boundingBox();
        expect(box).not.toBeNull();
        const center = box!.x + box!.width / 2;
        expect(Math.abs(center - desktop.width / 2)).toBeLessThanOrEqual(desktop.width * 0.02);
        const opacity = await page.locator("#q").evaluate((el) => getComputedStyle(el).opacity);
        expect(opacity).toBe("1");
        await expect(page.locator("#q").isVisible()).resolves.toBe(true);
      },
      { reducedMotion: "reduce" },
    );
  });

  it("один жест колесом листает ровно одну страницу", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.mouse.move(desktop.width / 2, desktop.height / 2);
      for (let i = 0; i < 15; i++) await page.mouse.wheel(0, 60);
      await labelContains(page, "Титульный лист");
      await page.waitForTimeout(1500);
      expect(await label(page)).toContain("Титульный лист");
    });
  });

  it("клик по странице не листает", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      const before = await page.evaluate(() => (window as any).__book.getCurrentPageIndex());
      await page.mouse.click(desktop.width / 2, desktop.height / 2);
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => (window as any).__book.getCurrentPageIndex());
      expect(after).toBe(before);
    });
  });

  it("клавиша ArrowDown листает", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.keyboard.press("ArrowDown");
      await labelContains(page, "Титульный лист");
      expect(await page.evaluate(() => (window as any).__book.getCurrentPageIndex())).toBeGreaterThan(0);
    });
  });

  it("без JS на 375x667 все страницы идут колонкой без горизонтальной прокрутки", async () => {
    await withPage(
      phone,
      "/",
      async (page) => {
        const pages = page.locator("#book .page");
        const count = await pages.count();
        expect(count).toBeGreaterThan(3);
        for (let i = 0; i < count; i++) {
          const item = pages.nth(i);
          expect(await item.isVisible(), `страница ${i} скрыта`).toBe(true);
          expect((await item.innerText()).trim().length, `страница ${i} без текста`).toBeGreaterThan(0);
        }
        const tops = await pages.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
        for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(phone.width);
      },
      { javaScriptEnabled: false },
    );
  });
});
