import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { ENTRY_META } from "../../src/data/site";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const labelContains = (page: Page, text: string) =>
  page.waitForFunction((t) => document.getElementById("label")?.textContent?.includes(t), text, { timeout: 5000 });
const pathIs = (page: Page, path: string) =>
  page.waitForFunction((p) => location.pathname === p, path, { timeout: 5000 });
const firstIndexOf = (page: Page, chapter: string) =>
  page.evaluate(
    (c) => [...document.querySelectorAll<HTMLElement>("#book .page")].findIndex((el) => el.dataset.chapter === c),
    chapter,
  );
const SPREAD_RIGHT = "return i + (i % 2)";
const turnTo = (page: Page, index: number) => page.evaluate((i) => (window as any).__book.flip(i), index);

describe("шесть входов", () => {
  it("/psihologiya/ открывает «03 · Психология» и сохраняет адрес", async () => {
    await withPage(desktop, "/psihologiya/", async (page) => {
      await ready(page);
      await labelContains(page, "03 · Психология");
      expect(new URL(page.url()).pathname).toBe("/psihologiya/");
    });
  });

  it("/#proekty открывает «Проекты» и меняет адрес на /proekty/", async () => {
    await withPage(desktop, "/#proekty", async (page) => {
      await ready(page);
      await labelContains(page, "Проекты");
      await pathIs(page, "/proekty/");
      expect(new URL(page.url()).hash).toBe("");
    });
  });

  it("/#oglavlenie остаётся адресом оглавления", async () => {
    await withPage(desktop, "/#oglavlenie", async (page) => {
      await ready(page);
      await labelContains(page, "Оглавление");
      expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe("/#oglavlenie");
    });
  });

  it("листание с / до «Разработки» меняет адрес и заголовок вкладки", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await turnTo(page, await firstIndexOf(page, "razrabotka"));
      await pathIs(page, "/razrabotka/");
      expect(await page.title()).toBe(ENTRY_META.razrabotka.title);
    });
  });

  it("клик «04 Заметки» подсвечивает только её и ставит /zametki/", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.locator('.chapters a[data-go="zametki"]').click();
      await pathIs(page, "/zametki/");
      const current = await page.locator('.chapters a[aria-current="true"]').allTextContents();
      expect(current.map((t) => t.replace(/\s+/g, " ").trim())).toEqual(["04 Заметки"]);
      expect(await page.title()).toBe(ENTRY_META.zametki.title);
    });
  });

  it("ссылка /razrabotka/#ai в оглавлении открывает разворот с id ai", async () => {
    await withPage(desktop, "/#oglavlenie", async (page) => {
      await ready(page);
      await page.locator('a.toc__sub[href="/razrabotka/#ai"]').click();
      await page.waitForFunction((rightOf) => {
        const target = [...document.querySelectorAll("#book .page")].findIndex((el) => el.id === "ai");
        const index = (window as any).__book.getCurrentPageIndex();
        const right = new Function("i", rightOf)(index);
        return target > 0 && (right === target || right - 1 === target);
      }, SPREAD_RIGHT, { timeout: 5000 });
      await pathIs(page, "/razrabotka/");
    });
  });

  it("/razrabotka/#ai при загрузке открывает разворот с id ai", async () => {
    await withPage(desktop, "/razrabotka/#ai", async (page) => {
      await ready(page);
      const { index, target } = await page.evaluate(() => ({
        index: (window as any).__book.getCurrentPageIndex() as number,
        target: [...document.querySelectorAll("#book .page")].findIndex((el) => el.id === "ai"),
      }));
      expect(target).toBeGreaterThan(0);
      expect([index + (index % 2) - 1, index + (index % 2)]).toContain(target);
    });
  });

  it("подсветка в полосе следует за разворотом при листании средствами page-flip", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      const current = () =>
        page
          .locator('.chapters a[aria-current="true"]')
          .allTextContents()
          .then((t) => t.map((x) => x.replace(/\s+/g, " ").trim()));
      expect(await current()).toEqual(["01 Разработка"]);
      await turnTo(page, (await firstIndexOf(page, "psihologiya")) + 2);
      await pathIs(page, "/psihologiya/");
      expect(await current()).toEqual(["03 Психология"]);
    });
  });
});
