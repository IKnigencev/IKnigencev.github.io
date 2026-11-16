import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { bookSettled, waitForChapter, withPage } from "./setup";

const desktop = { width: 1440, height: 900 };

const historyLength = (page: Page) => page.evaluate(() => history.length);
const waitForPath = (page: Page, path: string) =>
  page.waitForFunction((p) => location.pathname === p, path, { timeout: 5000 });

describe("история браузера и кнопка назад", () => {
  it("прокрутка не добавляет записей в историю", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const before = await historyLength(page);
      await page.mouse.move(720, 450);
      for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 900);
      await page.waitForFunction(() => location.pathname !== "/", null, { timeout: 5000 });
      expect(await historyLength(page)).toBe(before);
    });
  });

  it("клик по главе в полосе добавляет запись, «назад» и «вперёд» возвращают адрес и главу", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const before = await historyLength(page);
      await page.locator(".chapters a", { hasText: "Проекты" }).click();
      await waitForPath(page, "/proekty/");
      await waitForChapter(page, "proekty");
      expect(await historyLength(page)).toBe(before + 1);

      await page.goBack();
      await waitForPath(page, "/");
      await waitForChapter(page, "oblozhka");
      expect(await historyLength(page)).toBe(before + 1);

      await page.goForward();
      await waitForPath(page, "/proekty/");
      await waitForChapter(page, "proekty");
    });
  });

  it("переход из оглавления по [data-go] добавляет запись, «назад» возвращает к оглавлению", async () => {
    await withPage(desktop, "/#oglavlenie", async (page) => {
      await bookSettled(page);
      const before = await historyLength(page);
      await page.locator('#book a[data-go="psihologiya"]').first().click();
      await waitForPath(page, "/psihologiya/");
      await waitForChapter(page, "psihologiya");
      expect(await historyLength(page)).toBe(before + 1);
      await page.goBack();
      await page.waitForFunction(() => location.pathname + location.hash === "/#oglavlenie", null, { timeout: 5000 });
      await waitForChapter(page, "oglavlenie");
    });
  });

  it("«назад» при открытом диалоге закрывает его и показывает книгу по новому адресу", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      await page.locator(".chapters a", { hasText: "Проекты" }).click();
      await waitForChapter(page, "proekty");
      await page.locator('.bar__actions [data-dialog="request"]').evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      expect(new URL(page.url()).hash).toBe("#zayavka");

      await page.goBack();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"), null, { timeout: 5000 });
      await waitForChapter(page, "oblozhka");
      const url = new URL(page.url());
      expect(url.pathname + url.hash).toBe("/");
      expect(await page.locator('.chapters a[aria-current="true"]').count()).toBe(0);
    });
  });

  it("два быстрых «назад» подряд: книга на главе, соответствующей адресу", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      await page.locator(".chapters a", { hasText: "Разработка" }).click();
      await waitForPath(page, "/razrabotka/");
      await page.locator(".chapters a", { hasText: "Психология" }).click();
      await waitForPath(page, "/psihologiya/");

      await page.goBack();
      await page.goBack();
      await waitForPath(page, "/");
      await waitForChapter(page, "oblozhka");
      await page.waitForTimeout(1000);
      expect(new URL(page.url()).pathname).toBe("/");
    });
  });
});
