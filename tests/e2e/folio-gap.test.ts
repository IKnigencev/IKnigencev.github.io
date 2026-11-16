import { describe, expect, it } from "vitest";
import { bookSettled, openBook, withPage } from "./setup";

const MIN_GAP = 32;
const screens = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
];

describe("отступ между содержимым страницы и колонтитулом", () => {
  for (const screen of screens) {
    it(`не меньше ${MIN_GAP} px на всех страницах на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await openBook(page);
        const result = await page.evaluate(() => {
          const gaps: { page: string; gap: number }[] = [];
          for (const inner of document.querySelectorAll<HTMLElement>(".intro .page__in, #book .page__in")) {
            const footer = inner.querySelector<HTMLElement>(":scope > .folio, :scope > .page__num");
            if (!footer || footer.hidden) continue;
            let block = footer.previousElementSibling as HTMLElement | null;
            while (block && (block.hidden || block.classList.contains("folio") || block.getBoundingClientRect().height === 0))
              block = block.previousElementSibling as HTMLElement | null;
            if (!block) continue;
            const footerTop = footer.getBoundingClientRect().top;
            const chapter = inner.closest<HTMLElement>(".page")!.dataset.chapter;
            gaps.push({ page: `${chapter}: ${block.textContent?.trim().slice(0, 30)}`, gap: Math.round(footerTop - block.getBoundingClientRect().bottom) });
          }
          return gaps;
        });
        expect(result.length).toBeGreaterThan(10);
        expect(result.filter((r) => r.gap < MIN_GAP)).toEqual([]);
      });
    });
  }
});
