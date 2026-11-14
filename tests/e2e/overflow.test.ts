import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const screens = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

describe("переполнение страниц книги", () => {
  for (const screen of screens) {
    const label = `${screen.width}x${screen.height}`;

    it(`ни одна страница не переполнена на ${label}`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        const pageCount = await page.locator("#book .page").count();
        const overflowing: number[] = [];

        for (let index = 0; index < pageCount; index++) {
          await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
          await page.waitForTimeout(700);
          const overflows = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>(".page__in")]
              .filter((el) => el.getClientRects().length > 0)
              .some((el) => el.scrollHeight > el.clientHeight + 1),
          );
          if (overflows) overflowing.push(index);
        }

        expect(overflowing, `переполнены страницы ${overflowing.join(", ")} на экране ${label}`).toEqual([]);
      });
    });
  }
});
