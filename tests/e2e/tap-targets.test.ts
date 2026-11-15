import type { Locator, Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const phone = { width: 390, height: 844 };
const touch = { hasTouch: true, isMobile: true };
const REACH = 21;

async function missedPoints(page: Page, link: Locator): Promise<string[]> {
  await link.scrollIntoViewIfNeeded();
  return link.evaluate((el, reach) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const points = [
      [cx - reach, cy],
      [cx + reach, cy],
      [cx, cy - reach],
      [cx, cy + reach],
    ];
    return points
      .filter(([x, y]) => document.elementFromPoint(x, y)?.closest("a") !== el)
      .map(([x, y]) => `${el.textContent?.trim()} ${Math.round(r.width)}x${Math.round(r.height)}: мимо в ${Math.round(x)},${Math.round(y)}`);
  }, REACH);
}

describe("области касания на телефоне не меньше 44×44", () => {
  it("ссылки заметки: «Заметки» в крошках и RSS", async () => {
    await withPage(phone, "/zametki/outbox-dvoynye-spisaniya/", async (page) => {
      const links = [page.locator(".note__running a"), page.locator('.note__end a[href="/rss.xml"]')];
      const missed: string[] = [];
      for (const link of links) missed.push(...(await missedPoints(page, link)));
      expect(missed).toEqual([]);
    }, touch);
  });

  it("RSS на развороте «Заметки»", async () => {
    await withPage(phone, "/zametki/", async (page) => {
      await page.waitForSelector("html.book-ready", { timeout: 10000 });
      const index = await page.evaluate(() => {
        const pages = [...document.querySelectorAll("#book .page")];
        return pages.findIndex((p) => p.querySelector('.folio a[href="/rss.xml"]'));
      });
      expect(index).toBeGreaterThanOrEqual(0);
      await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
      await page.waitForTimeout(500);
      const link = page.locator("#book .page").nth(index).locator('.folio a[href="/rss.xml"]');
      expect(await missedPoints(page, link)).toEqual([]);
    }, touch);
  });
});
