import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const screens = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 360, height: 640 },
];

const LONG_TITLE = "Очень длинное название заметки, которое занимает несколько строк даже на широкой странице книги";
const LONG_DESCRIPTION =
  "Длинное описание заметки: откуда берётся задача, как её решали, что пошло не так, какие выводы сделаны и что стоит проверить читателю у себя в проекте перед тем, как повторять.";
const LONG_MARGIN =
  "Длинная пометка на полях, которая продолжает мысль из текста, добавляет оговорку про ограничения подхода и ещё одну про то, когда он не подходит вовсе.";
const TOC_ROWS = 5;

async function injectLongNotes(page: Page) {
  await page.evaluate(
    ({ title, description, margin, rows }) => {
      const [left, right] = [...document.querySelectorAll<HTMLElement>('#book .page[data-chapter="zametki"]')];
      const toc = left.querySelector<HTMLOListElement>(".toc--notes")!;
      while (toc.children.length < rows) toc.append(toc.lastElementChild!.cloneNode(true));
      [...toc.children].forEach((row, i) => {
        row.querySelector(".t")!.textContent = title;
        if (i > 0) (row as HTMLElement).dataset.fit = String(2 + rows - 1 - i);
      });
      right.querySelector(".inlay__title")!.textContent = title;
      right.querySelector(".inlay__desc")!.textContent = description;
      right.querySelector(".margin-note p:last-child")!.textContent = margin;
      right.querySelector(".from-margins__quote")!.textContent = margin;
    },
    { title: LONG_TITLE, description: LONG_DESCRIPTION, margin: LONG_MARGIN, rows: TOC_ROWS },
  );
}

const turnTo = async (page: Page, index: number) => {
  await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
  await page.waitForTimeout(900);
};

const notesIndexes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#book .page")]
      .map((el, i) => (el.getAttribute("data-chapter") === "zametki" ? i : -1))
      .filter((i) => i >= 0),
  );

const visibleNotesPages = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#book .page[data-chapter="zametki"] .page__in')]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => {
        const num = el.querySelector(".page__num")!.getBoundingClientRect();
        return {
          overflow: el.scrollHeight - el.clientHeight,
          numBottom: Math.round(num.bottom),
          hidden: el.querySelectorAll("[data-fit][hidden]").length,
        };
      }),
  );

describe("глава «Заметки» с длинной заметкой", () => {
  for (const screen of screens) {
    it(`скрывает необязательные блоки по месту без переполнения на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/zametki/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        await page.waitForTimeout(900);
        const indexes = await notesIndexes(page);
        const targets = screen.width <= 720 ? indexes : [indexes[0]];
        const before = [];
        for (const index of targets) {
          await turnTo(page, index);
          before.push(...(await visibleNotesPages(page)));
        }

        await injectLongNotes(page);
        const after = [];
        for (const index of targets) {
          await turnTo(page, 0);
          await turnTo(page, index);
          after.push(...(await visibleNotesPages(page)));
        }

        for (const [i, state] of after.entries()) {
          expect(state.overflow, `страница ${i}: переполнение`).toBeLessThanOrEqual(1);
          expect(Math.abs(state.numBottom - before[i].numBottom), `страница ${i}: номер сдвинулся`).toBeLessThanOrEqual(1);
        }
        expect(after.some((state) => state.hidden > 0)).toBe(true);
      });
    });
  }
});
