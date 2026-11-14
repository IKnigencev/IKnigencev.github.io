import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const phone = { width: 390, height: 844 };
const tablet = { width: 700, height: 900 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const index = (page: Page) => page.evaluate(() => (window as any).__book.getCurrentPageIndex() as number);
const settled = (page: Page) =>
  page.waitForFunction(() => (window as any).__book.getState() === "read", null, { timeout: 5000 });
const pressAndSettle = async (page: Page, key: string) => {
  const before = await index(page);
  await page.keyboard.press(key);
  await page.waitForFunction((b) => (window as any).__book.getCurrentPageIndex() !== b, before, { timeout: 5000 });
  await settled(page);
};

describe.each([
  ["телефон", phone],
  ["планшет", tablet],
])("портретная раскладка: листание назад (%s)", (_name, viewport) => {
  it("ArrowDown ×2, затем ArrowUp возвращает на предыдущую страницу", async () => {
    await withPage(viewport, "/proekty/", async (page) => {
      await ready(page);
      await pressAndSettle(page, "ArrowDown");
      const middle = await index(page);
      await pressAndSettle(page, "ArrowDown");
      expect(await index(page)).toBe(middle + 1);
      await pressAndSettle(page, "ArrowUp");
      expect(await index(page)).toBe(middle);
    });
  });

  it("клик «Оглавление» из «Проектов» открывает оглавление", async () => {
    await withPage(viewport, "/proekty/", async (page) => {
      await ready(page);
      await page.locator('.chapters a[data-go="oglavlenie"]').click();
      await page.waitForFunction(() => location.hash === "#oglavlenie", null, { timeout: 5000 });
      await settled(page);
      const chapter = await page.evaluate(() => {
        const book = (window as any).__book;
        return document.querySelectorAll<HTMLElement>("#book .page")[book.getCurrentPageIndex()].dataset.chapter;
      });
      expect(chapter).toBe("oglavlenie");
    });
  });

  it("«назад» после перехода по главе возвращает главу", async () => {
    await withPage(viewport, "/proekty/", async (page) => {
      await ready(page);
      const start = await index(page);
      await page.locator('.chapters a[data-go="psihologiya"]').click();
      await page.waitForFunction(() => location.pathname === "/psihologiya/", null, { timeout: 5000 });
      await settled(page);
      await page.goBack();
      await page.waitForFunction(() => location.pathname === "/proekty/", null, { timeout: 5000 });
      await page.waitForFunction((s) => (window as any).__book.getCurrentPageIndex() === s, start, { timeout: 5000 });
      await settled(page);
      expect(await index(page)).toBe(start);
    });
  });
});
