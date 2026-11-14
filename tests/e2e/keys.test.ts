import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const index = (page: Page) => page.evaluate(() => (window as any).__book.getCurrentPageIndex());
const focusOn = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => (el as HTMLElement).focus());

const interactive = [
  { name: "ссылке главы", selector: ".chapters a" },
  { name: "ссылке обложки", selector: "#q-link" },
];

describe("клавиши на интерактивных элементах", () => {
  for (const { name, selector } of interactive) {
    for (const key of ["Space", "Enter"]) {
      it(`${key} на ${name} не листает книгу`, async () => {
        await withPage(desktop, "/", async (page) => {
          await ready(page);
          await focusOn(page, selector);
          await page.evaluate(() =>
            addEventListener("click", (e) => (e.preventDefault(), e.stopPropagation()), { capture: true, once: true }),
          );
          await page.keyboard.press(key);
          await page.waitForTimeout(1500);
          expect(await index(page)).toBe(0);
        });
      });
    }

    it(`стрелка вправо на ${name} листает книгу`, async () => {
      await withPage(desktop, "/", async (page) => {
        await ready(page);
        await focusOn(page, selector);
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction(() => (window as any).__book.getCurrentPageIndex() > 0, null, { timeout: 5000 });
      });
    });
  }

  it("Space на кнопке в диалоге-триггере не листает книгу", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      const before = await index(page);
      await focusOn(page, '#book .page[data-chapter="razrabotka"] [data-dialog="request"]');
      await page.keyboard.press("Space");
      await page.waitForSelector("dialog#zayavka[open]");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(1500);
      expect(await index(page)).toBe(before);
    });
  });
});
