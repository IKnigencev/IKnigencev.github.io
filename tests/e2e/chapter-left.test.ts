import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const waitForPath = (page: Page, path: string) =>
  page.waitForFunction((p) => location.pathname === p, path, { timeout: 5000 });

const leftPage = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>("#book .page")];
    const index = (window as any).__book.getCurrentPageIndex() as number;
    const left = index % 2 === 1 ? index : index - 1;
    const chapter = all[left]?.dataset.chapter ?? "";
    return { chapter, first: all.findIndex((el) => el.dataset.chapter === chapter) === left };
  });

const expectChapterOnLeft = async (page: Page, chapter: string) => {
  await waitForPath(page, `/${chapter}/`);
  await page.waitForTimeout(1200);
  expect(await leftPage(page)).toEqual({ chapter, first: true });
};

describe("глава открывается на левой странице", () => {
  for (const { id } of chapters) {
    it(`адрес /${id}/ открывает разворот, где «${id}» начинается слева`, async () => {
      await withPage(desktop, `/${id}/`, async (page) => {
        await ready(page);
        await expectChapterOnLeft(page, id);
      });
    });
  }

  it("полоса глав, оглавление, data-go и «назад» открывают главу слева", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.locator(".chapters a", { hasText: "Психология" }).click();
      await expectChapterOnLeft(page, "psihologiya");

      await page.evaluate(() => (window as any).__book.turnToPage(3));
      await page.waitForTimeout(1200);
      await page.locator('#book .toc a[data-go="proekty"]').click();
      await expectChapterOnLeft(page, "proekty");

      await page.locator('#book a[data-go="zametki"]').first().evaluate((el) => (el as HTMLElement).click());
      await expectChapterOnLeft(page, "zametki");

      await page.goBack();
      await expectChapterOnLeft(page, "proekty");
    });
  });
});
