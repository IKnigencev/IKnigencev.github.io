import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { withPage } from "./setup";

const screens = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 1920, height: 1080 },
];
const spreads = [...chapters.map((c) => c.id), "obo-mne"];
const hundredths = (value: number) => Math.round(value * 100) / 100;

describe("корешок разворота без щели", () => {
  for (const screen of screens) {
    it(`левая страница доходит до правой на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        const gaps: string[] = [];
        for (const chapter of spreads) {
          await page.evaluate((id) => {
            const index = [...document.querySelectorAll<HTMLElement>("#book .page")].findIndex(
              (el) => el.dataset.chapter === id,
            );
            (window as any).__book.turnToPage(index);
          }, chapter);
          await page.waitForTimeout(700);
          const edges = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>("#book .page")]
              .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).display !== "none")
              .map((el) => el.getBoundingClientRect())
              .sort((a, b) => a.left - b.left)
              .map((r) => ({ left: r.left, right: r.right })),
          );
          expect(edges, chapter).toHaveLength(2);
          const [left, right] = edges;
          if (hundredths(left.right) < hundredths(right.left)) gaps.push(`${chapter}: ${left.right}…${right.left}`);
        }
        expect(gaps).toEqual([]);
      });
    });
  }
});
