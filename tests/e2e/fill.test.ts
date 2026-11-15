import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const screens = [
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];
const MIN_FILL = 0.75;
const MAX_FILL = 0.95;
const MIN_CHAPTER_END_FILL = 0.5;
const KNOWN_SPARSE = new Set([
  "razrabotka: Скоринг платежей в реальном времени",
  "razrabotka: Результат",
  "proekty: Заначка",
  "proekty: GGSEL",
  "psihologiya: Где я сейчас",
  "psihologiya: Как проходит встреча",
  "obo-mne: Обо мне",
]);

type Measured = { i: number; fill: number; key: string; opener: boolean; numbered: boolean; chapter: string };

describe("заполнение страниц", () => {
  for (const screen of screens) {
    const label = `${screen.width}x${screen.height}`;

    it(`на ${label} рядовые страницы заполнены от ${MIN_FILL} до ${MAX_FILL}, концы глав не меньше ${MIN_CHAPTER_END_FILL}`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        const pageCount = await page.locator("#book .page").count();
        const measured = new Map<number, Measured>();

        for (let index = 1; index < pageCount; index += 2) {
          await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
          await page.waitForTimeout(700);
          const visible: Measured[] = await page.evaluate(() =>
            [...document.querySelectorAll<HTMLElement>("#book .page")].flatMap((el, i) => {
              const inner = el.querySelector<HTMLElement>(".page__in");
              if (!inner || el.getClientRects().length === 0) return [];
              const box = inner.getBoundingClientRect();
              const style = getComputedStyle(inner);
              const head = inner.querySelector(".page__head")?.getBoundingClientRect();
              const num = inner.querySelector(".page__num")?.getBoundingClientRect();
              const top = head && head.height > 0 ? head.bottom : box.top + parseFloat(style.paddingTop);
              const bottom = num ? num.top : box.bottom - parseFloat(style.paddingBottom);
              const content = [...inner.children]
                .filter((child) => !child.matches(".page__head, .page__num, .folio, .colophon, script"))
                .map((child) => child.getBoundingClientRect())
                .filter((rect) => rect.height > 0);
              const used = content.length ? Math.max(...content.map((r) => r.bottom)) - Math.min(...content.map((r) => r.top)) : 0;
              const chapter = el.dataset.chapter ?? "";
              const heading = (el.querySelector(".chapter-title, h2, h3") ?? el.querySelector(".kicker"))?.textContent?.trim() ?? "";
              return [
                {
                  i,
                  fill: used / (bottom - top),
                  key: `${chapter}: ${heading}`,
                  opener: el.classList.contains("page--opener"),
                  numbered: Boolean(num),
                  chapter,
                },
              ];
            }),
          );
          for (const m of visible) measured.set(m.i, m);
        }

        const all = [...measured.values()].sort((a, b) => a.i - b.i);
        const lastPaper = Math.max(...all.filter((m) => m.numbered).map((m) => m.i));
        const checked = all.filter((m) => m.numbered && !m.opener && m.i !== lastPaper);
        const closesChapter = (m: Measured) => all.filter((o) => o.chapter === m.chapter).every((o) => o.i <= m.i);
        const problems = checked.flatMap((m) => {
          const min = KNOWN_SPARSE.has(m.key) ? 0 : closesChapter(m) ? MIN_CHAPTER_END_FILL : MIN_FILL;
          return m.fill < min || m.fill > MAX_FILL ? [`${m.i} (${m.key}: ${m.fill.toFixed(2)})`] : [];
        });

        expect(checked.length).toBeGreaterThanOrEqual(10);
        expect(problems, `заполнение вне границ на ${label}: ${problems.join(", ")}`).toEqual([]);
      });
    });
  }
});
