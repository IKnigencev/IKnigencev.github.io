import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const screens = [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

describe("текст не выходит за край страницы", () => {
  for (const screen of screens) {
    const label = `${screen.width}x${screen.height}`;

    it(`на «Результат» последняя строка «−20%» целиком внутри .page__in на ${label}`, async () => {
      await withPage(screen, "/razrabotka/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        const index = await page.evaluate(() => {
          const heading = [...document.querySelectorAll("h2")].find((h) => h.textContent === "Результат")!;
          return [...document.querySelectorAll("#book .page")].indexOf(heading.closest(".page")!);
        });
        await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
        await page.waitForTimeout(1500);
        const result = await page.evaluate(() => {
          const heading = [...document.querySelectorAll("h2")].find((h) => h.textContent === "Результат")!;
          const pageIn = heading.closest(".page")!.querySelector<HTMLElement>(".page__in")!;
          const last = pageIn.querySelector<HTMLElement>(".facts li:last-child b")!;
          const range = document.createRange();
          range.selectNodeContents(last);
          const text = range.getBoundingClientRect();
          const percent = last.querySelector<HTMLElement>(".pct, :scope > *") ?? last;
          return {
            textWidth: text.width,
            textRight: text.right,
            innerRight: pageIn.getBoundingClientRect().right,
            percentFont: getComputedStyle(percent).fontFamily,
            content: last.textContent,
          };
        });
        expect(result.content).toBe("−20%");
        expect(result.textWidth).toBeGreaterThan(0);
        expect(result.textRight).toBeLessThanOrEqual(result.innerRight);
        expect(result.percentFont).toContain("Onest");
      });
    });
  }
});

describe("подпись города на титульном листе", () => {
  it("отделена от кнопок отступом на 360x640", async () => {
    await withPage({ width: 360, height: 640 }, "/", async (page) => {
      await page.waitForSelector("html.book-ready", { timeout: 10000 });
      await page.evaluate(() => (window as any).__book.turnToPage(2));
      await page.waitForTimeout(800);
      const gap = await page.evaluate(() => {
        const titul = document.querySelector<HTMLElement>('#book .page[data-chapter="titul"]')!;
        const actions = titul.querySelector<HTMLElement>(".actions")!.getBoundingClientRect();
        const folio = titul.querySelector<HTMLElement>(".folio > *")!.getBoundingClientRect();
        return folio.top - actions.bottom;
      });
      expect(gap).toBeGreaterThanOrEqual(8);
    });
  });
});
