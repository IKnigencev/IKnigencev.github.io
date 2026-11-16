import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const settled = (page: Page) =>
  page.waitForFunction(() => (window as any).__book.getState() === "read", null, { timeout: 5000 });
const orientationIs = (page: Page, orientation: string) =>
  page.waitForFunction((o) => (window as any).__book.getOrientation() === o, orientation, { timeout: 5000 });

const visible = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("#book .page")]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ chapter: el.dataset.chapter ?? "", heading: el.querySelector("h1, h2, h3, .kicker")?.textContent?.trim() ?? "" })),
  );

describe("смена ориентации", () => {
  it("1440 → 390 → 1440 с внутренней страницы главы сохраняет главу и место", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(1300);
      await settled(page);
      const spread = await visible(page);
      expect(spread.every((p) => p.chapter === "razrabotka")).toBe(true);

      await page.setViewportSize(phone);
      await orientationIs(page, "portrait");
      await page.waitForTimeout(500);
      const single = await visible(page);
      expect(single).toHaveLength(1);
      expect(single[0].chapter).toBe("razrabotka");
      expect(spread.map((p) => p.heading)).toContain(single[0].heading);

      await page.setViewportSize(desktop);
      await orientationIs(page, "landscape");
      await page.waitForTimeout(500);
      expect(await visible(page)).toEqual(spread);
    });
  });

  it("на 390x844 /proekty/ открывает опенер «Проектов»", async () => {
    await withPage(phone, "/proekty/", async (page) => {
      await ready(page);
      await settled(page);
      const shown = await page.evaluate(() => {
        const el = document.querySelectorAll<HTMLElement>("#book .page")[(window as any).__book.getCurrentPageIndex()];
        return { chapter: el.dataset.chapter, opener: el.classList.contains("page--opener") };
      });
      expect(shown).toEqual({ chapter: "proekty", opener: true });
    });
  });
});

const lowLandscape = { width: 844, height: 390 };

const currentShown = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelectorAll<HTMLElement>("#book .page")[(window as any).__book.getCurrentPageIndex()];
    return { chapter: el.dataset.chapter ?? "", id: el.id, text: el.querySelector(".page__in")?.textContent?.replace(/\s+/g, " ").trim().slice(0, 80) ?? "" };
  });

describe("поворот телефона", () => {
  it("390x844 → 844x390 → 390x844: колонка с той же главой, потом снова книга", async () => {
    await withPage(phone, "/razrabotka/", async (page) => {
      await ready(page);
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(1200);
      }
      await settled(page);
      expect((await currentShown(page)).chapter).toBe("razrabotka");

      await page.setViewportSize(lowLandscape);
      await page.waitForFunction(() => !document.documentElement.classList.contains("book-on"), null, { timeout: 5000 });
      await page.waitForTimeout(500);
      const column = await page.evaluate(() => {
        const header = document.querySelector<HTMLElement>("header.bar")!.getBoundingClientRect().bottom;
        const seen = [...document.querySelectorAll<HTMLElement>("#book .page")]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.bottom > Math.max(header, 0) && r.top < innerHeight;
          })
          .map((el) => el.dataset.chapter);
        return {
          seen,
          pages: document.querySelectorAll("#book .page").length,
          stray: document.querySelectorAll("#book .stf__parent, #book .stf__wrapper, #book .stf__item").length,
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      expect(column.seen).toContain("razrabotka");
      expect(column.stray).toBe(0);
      expect(column.scrollWidth).toBeLessThanOrEqual(lowLandscape.width);
      let source = 0;
      await withPage(phone, "/", async (p) => (source = await p.locator("#book .page").count()), { javaScriptEnabled: false });
      expect(column.pages).toBe(source);

      await page.setViewportSize(phone);
      await page.waitForFunction(() => document.documentElement.classList.contains("book-ready"), null, { timeout: 10000 });
      await settled(page);
      expect((await currentShown(page)).chapter).toBe("razrabotka");
    });
  });
});

describe("портрет", () => {
  it("портрет → альбом → портрет возвращает ту же половину страницы", async () => {
    await withPage(phone, "/razrabotka/", async (page) => {
      await ready(page);
      const target = await page.evaluate(() => {
        const list = [...document.querySelectorAll<HTMLElement>("#book .page")];
        return list.findIndex((el, i) => i > 0 && !el.id && el.dataset.chapter === list[i - 1].dataset.chapter && el.className === list[i - 1].className && el.dataset.chapter === "razrabotka" && list[i - 1].id === "ai");
      });
      expect(target).toBeGreaterThan(0);
      await page.evaluate((i) => (window as any).__book.turnToPage(i), target);
      await page.waitForTimeout(300);
      const before = await currentShown(page);

      await page.setViewportSize(desktop);
      await orientationIs(page, "landscape");
      await page.waitForTimeout(500);
      await page.setViewportSize(phone);
      await orientationIs(page, "portrait");
      await page.waitForTimeout(500);
      expect(await currentShown(page)).toEqual(before);
    });
  });

  it("«назад» в браузере возвращает предыдущую главу", async () => {
    await withPage(phone, "/razrabotka/", async (page) => {
      await ready(page);
      await settled(page);
      await page.evaluate(() => document.querySelector<HTMLElement>('.chapters a[data-go="proekty"]')!.click());
      await page.waitForFunction(() => location.pathname === "/proekty/", null, { timeout: 5000 });
      await page.waitForTimeout(1300);
      await page.goBack();
      await page.waitForFunction(() => location.pathname === "/razrabotka/", null, { timeout: 5000 });
      await page.waitForTimeout(1500);
      await settled(page);
      expect((await currentShown(page)).chapter).toBe("razrabotka");
    });
  });

  it("прямой вход на /razrabotka/#ai открывает страницу ai", async () => {
    await withPage(phone, "/razrabotka/#ai", async (page) => {
      await ready(page);
      await settled(page);
      expect((await currentShown(page)).id).toBe("ai");
    });
  });

  it("прямой вход на /#oglavlenie открывает оглавление", async () => {
    await withPage(phone, "/#oglavlenie", async (page) => {
      await ready(page);
      await settled(page);
      const shown = await currentShown(page);
      expect(shown.chapter).toBe("oglavlenie");
      expect(shown.text).toContain("Оглавление");
    });
  });
});

describe("«назад» во время листания и поворота", () => {
  it("переход по истории выполняется после пересборки раскладки", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      await settled(page);
      await page.evaluate(() => document.querySelector<HTMLElement>('.chapters a[data-go="psihologiya"]')!.click());
      await page.waitForFunction(() => location.pathname === "/psihologiya/", null, { timeout: 5000 });
      await page.waitForTimeout(1300);
      await settled(page);
      await page.keyboard.press("ArrowRight");
      await page.goBack();
      await page.setViewportSize(phone);
      await orientationIs(page, "portrait");
      await page.waitForTimeout(2500);
      await settled(page);
      expect(new URL(page.url()).pathname).toBe("/razrabotka/");
      expect((await currentShown(page)).chapter).toBe("razrabotka");
    });
  });
});
