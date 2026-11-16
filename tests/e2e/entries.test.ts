import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { chapterTitle, type BookEntry } from "../../src/lib/book";
import { bookSettled, pageAtLine, waitForChapter, withPage } from "./setup";

const desktop = { width: 1440, height: 900 };

const pathIs = (page: Page, path: string) =>
  page.waitForFunction((p) => location.pathname === p, path, { timeout: 5000 });
const currentLinks = (page: Page) =>
  page
    .locator('.chapters a[aria-current="true"]')
    .allTextContents()
    .then((texts) => texts.map((t) => t.replace(/\s+/g, " ").trim()));
const AI_AT_TOP = () => {
  const ai = document.getElementById("ai")!;
  const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const scrollMargin = parseFloat(getComputedStyle(ai).scrollMarginTop) || 0;
  return Math.abs(ai.getBoundingClientRect().top - scrollPadding - scrollMargin) < 2;
};
const address = (page: Page) => page.evaluate(() => location.pathname + location.hash);
const addressIs = (page: Page, value: string) =>
  page.waitForFunction((v) => location.pathname + location.hash === v, value, { timeout: 5000 });
const historyLength = (page: Page) => page.evaluate(() => history.length);

const ENTRIES: { path: string; chapter: string; entry: BookEntry; link: string[] }[] = [
  { path: "/", chapter: "oblozhka", entry: "home", link: [] },
  { path: "/razrabotka/", chapter: "razrabotka", entry: "razrabotka", link: ["01 Разработка"] },
  { path: "/proekty/", chapter: "proekty", entry: "proekty", link: ["02 Проекты"] },
  { path: "/psihologiya/", chapter: "psihologiya", entry: "psihologiya", link: ["03 Психология"] },
  { path: "/zametki/", chapter: "zametki", entry: "zametki", link: ["04 Заметки"] },
  { path: "/obo-mne/", chapter: "obo-mne", entry: "obo-mne", link: [] },
];

describe("шесть входов", () => {
  for (const { path, chapter, entry, link } of ENTRIES) {
    it(`${path} открывает главу «${chapter}», подсвечивает её пункт и ставит заголовок вкладки`, async () => {
      await withPage(desktop, path, async (page) => {
        await bookSettled(page);
        await waitForChapter(page, chapter);
        expect(new URL(page.url()).pathname).toBe(path);
        expect(await currentLinks(page)).toEqual(link);
        expect(await page.title()).toBe(chapterTitle(entry === "home" ? undefined : entry));
      });
    });
  }

  it("на 390x844 /proekty/ открывает опенер «Проектов»", async () => {
    await withPage({ width: 390, height: 844 }, "/proekty/", async (page) => {
      await bookSettled(page);
      await waitForChapter(page, "proekty");
      expect(await pageAtLine(page)).toEqual({ chapter: "proekty", opener: true });
    });
  });

  it("/#proekty открывает «Проекты» и меняет адрес на /proekty/", async () => {
    await withPage(desktop, "/#proekty", async (page) => {
      await bookSettled(page);
      await waitForChapter(page, "proekty");
      await pathIs(page, "/proekty/");
      expect(new URL(page.url()).hash).toBe("");
    });
  });

  it("/#oglavlenie остаётся адресом оглавления", async () => {
    await withPage(desktop, "/#oglavlenie", async (page) => {
      await bookSettled(page);
      await waitForChapter(page, "titul");
      expect(await currentLinks(page)).toEqual(["Оглавление"]);
      expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe("/#oglavlenie");
    });
  });

  it("прокрутка с / до «Психологии» меняет адрес и заголовок без новой записи в истории", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const before = await historyLength(page);
      await page.evaluate(() => {
        (window as any).__chapters = [];
        document.addEventListener("book-chapter", (e) => (window as any).__chapters.push((e as CustomEvent).detail.chapter));
        document.querySelector('#book .page[data-chapter="psihologiya"]')?.scrollIntoView({ behavior: "instant" });
      });
      await pathIs(page, "/psihologiya/");
      expect(await historyLength(page)).toBe(before);
      expect(await page.evaluate(() => (window as any).__chapters)).toEqual(["psihologiya"]);
      expect(await currentLinks(page)).toEqual(["03 Психология"]);
      expect(await page.title()).toBe(chapterTitle("psihologiya"));
    });
  });

  it("клик «02 Проекты» добавляет запись в истории, «назад» возвращает адрес и главу", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const before = await historyLength(page);
      await page.locator('.chapters a[data-go="proekty"]').click();
      await pathIs(page, "/proekty/");
      await waitForChapter(page, "proekty");
      expect(await historyLength(page)).toBe(before + 1);
      expect(await currentLinks(page)).toEqual(["02 Проекты"]);

      await page.goBack();
      await pathIs(page, "/");
      await waitForChapter(page, "oblozhka");
      expect(await currentLinks(page)).toEqual([]);
      expect(await page.title()).toBe(chapterTitle(undefined));
    });
  });

  it("ссылка /razrabotka/#ai в оглавлении прокручивает к странице с id ai", async () => {
    await withPage(desktop, "/#oglavlenie", async (page) => {
      await bookSettled(page);
      const before = await historyLength(page);
      await page.locator('a.toc__sub[href="/razrabotka/#ai"]').click();
      await addressIs(page, "/razrabotka/#ai");
      await page.waitForFunction(AI_AT_TOP, null, { timeout: 5000 });
      await waitForChapter(page, "razrabotka");
      expect(await historyLength(page)).toBe(before + 1);
      expect(await address(page)).toBe("/razrabotka/#ai");
      expect(await currentLinks(page)).toEqual(["01 Разработка"]);
    });
  });

  it("/razrabotka/#ai при загрузке показывает страницу с id ai вверху окна", async () => {
    await withPage(desktop, "/razrabotka/#ai", async (page) => {
      await page.waitForLoadState("load");
      await bookSettled(page);
      expect(await page.evaluate(AI_AT_TOP)).toBe(true);
      expect(await address(page)).toBe("/razrabotka/#ai");
      expect(await currentLinks(page)).toEqual(["01 Разработка"]);
    });
  });

  it("адрес /razrabotka/#ai остаётся, пока читатель в главе, и сменяется при уходе из неё", async () => {
    await withPage(desktop, "/razrabotka/#ai", async (page) => {
      await page.waitForLoadState("load");
      await bookSettled(page);
      await page.evaluate(() => scrollBy({ top: 200, behavior: "instant" }));
      await bookSettled(page);
      await waitForChapter(page, "razrabotka");
      expect(await address(page)).toBe("/razrabotka/#ai");
      await page.evaluate(() =>
        document.querySelector('#book .page[data-chapter="proekty"]')!.scrollIntoView({ behavior: "instant" }),
      );
      await waitForChapter(page, "proekty");
      await addressIs(page, "/proekty/");
    });
  });

  it("назад к записи /razrabotka/#ai возвращает адрес с #ai и раздел AI вверху окна", async () => {
    await withPage(desktop, "/razrabotka/#ai", async (page) => {
      await page.waitForLoadState("load");
      await bookSettled(page);
      await page.locator(".chapters a", { hasText: "02 Проекты" }).click();
      await addressIs(page, "/proekty/");
      await waitForChapter(page, "proekty");
      await page.waitForFunction(
        () => {
          const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
          const opener = document.querySelector<HTMLElement>('#book .page[data-chapter="proekty"]')!;
          const scrollMargin = parseFloat(getComputedStyle(opener).scrollMarginTop) || 0;
          return Math.abs(opener.getBoundingClientRect().top - scrollPadding - scrollMargin) < 2;
        },
        null,
        { timeout: 5000 },
      );
      await page.goBack();
      await addressIs(page, "/razrabotka/#ai");
      await page.waitForFunction(AI_AT_TOP, null, { timeout: 5000 });
      await waitForChapter(page, "razrabotka");
      await bookSettled(page);
      expect(await address(page)).toBe("/razrabotka/#ai");
    });
  });
});
