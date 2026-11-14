import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const historyLength = (page: Page) => page.evaluate(() => history.length);
const index = (page: Page) => page.evaluate(() => (window as any).__book.getCurrentPageIndex());
const waitForPath = (page: Page, path: string) =>
  page.waitForFunction((p) => location.pathname === p, path, { timeout: 5000 });

describe("история браузера и кнопка назад", () => {
  it("листание клавишей не добавляет записей в историю", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      const before = await historyLength(page);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(() => (window as any).__book.getCurrentPageIndex() > 0, null, { timeout: 5000 });
      await page.waitForTimeout(1200);
      expect(await historyLength(page)).toBe(before);
    });
  });

  it("клик по главе в полосе добавляет запись, «назад» возвращает на обложку", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      const before = await historyLength(page);
      await page.locator(".chapters a", { hasText: "Проекты" }).click();
      await waitForPath(page, "/proekty/");
      await page.waitForTimeout(1500);
      expect(await historyLength(page)).toBe(before + 1);

      await page.goBack();
      await waitForPath(page, "/");
      await page.waitForFunction(() => (window as any).__book.getCurrentPageIndex() === 0, null, { timeout: 5000 });
      await page.waitForTimeout(1500);
      expect(new URL(page.url()).pathname).toBe("/");
      expect(await historyLength(page)).toBe(before + 1);
      expect(await page.evaluate(() => (window as any).__book !== undefined)).toBe(true);

      await page.goForward();
      await waitForPath(page, "/proekty/");
      await page.waitForFunction(() => (window as any).__book.getCurrentPageIndex() > 0, null, { timeout: 5000 });
    });
  });

  it("переход из оглавления и по [data-go] добавляет запись", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.evaluate(() => (window as any).__book.turnToPage(3));
      await page.waitForTimeout(300);
      const before = await historyLength(page);
      await page.locator('#book a[data-go="psihologiya"]').first().evaluate((el) => (el as HTMLElement).click());
      await waitForPath(page, "/psihologiya/");
      await page.waitForTimeout(1500);
      expect(await historyLength(page)).toBe(before + 1);
      await page.goBack();
      await page.waitForFunction(() => (window as any).__book.getCurrentPageIndex() < 5, null, { timeout: 5000 });
      expect(await index(page)).toBeLessThan(5);
    });
  });

  it("«назад» при открытом диалоге закрывает его и показывает книгу по новому адресу", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.locator(".chapters a", { hasText: "Проекты" }).click();
      await waitForPath(page, "/proekty/");
      await page.waitForTimeout(1500);
      await page.locator('#book [data-dialog="request"], .chapters [data-dialog="request"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      expect(new URL(page.url()).hash).toBe("#zayavka");

      await page.goBack();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"), null, { timeout: 5000 });
      await page.waitForFunction(() => (window as any).__book.getCurrentPageIndex() === 0, null, { timeout: 5000 });
      await page.waitForTimeout(1500);
      const url = new URL(page.url());
      expect(url.pathname + url.hash).toBe("/");
      expect(await page.evaluate(() => document.getElementById("label")?.textContent ?? "")).not.toContain("Проекты");
    });
  });

  it("два быстрых «назад» подряд: книга на странице, соответствующей адресу", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.locator(".chapters a", { hasText: "Разработка" }).click();
      await waitForPath(page, "/razrabotka/");
      await page.waitForTimeout(1500);
      await page.locator(".chapters a", { hasText: "Психология" }).click();
      await waitForPath(page, "/psihologiya/");
      await page.waitForTimeout(1500);

      await page.goBack();
      await page.goBack();
      await waitForPath(page, "/");
      await page.waitForFunction(() => (window as any).__book.getState() === "read", null, { timeout: 8000 });
      await page.waitForTimeout(2500);
      expect(new URL(page.url()).pathname).toBe("/");
      expect(await index(page)).toBe(0);
      expect(await page.evaluate(() => (window as any).__book.getState())).toBe("read");
    });
  });
});
