import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { bookSettled, withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

const openValue = (page: Page) =>
  page.evaluate(() => {
    const intro = document.querySelector<HTMLElement>(".intro");
    return intro ? Number(getComputedStyle(intro).getPropertyValue("--open")) : null;
  });

const waitForOpen = (page: Page) =>
  page.waitForFunction(
    () => Number(getComputedStyle(document.querySelector(".intro")!).getPropertyValue("--open")) === 1,
    null,
    { timeout: 4000 },
  );

const scrollThroughIntro = (page: Page) =>
  page.evaluate(() => {
    const intro = document.querySelector<HTMLElement>(".intro")!;
    scrollBy({ top: intro.offsetHeight - intro.querySelector<HTMLElement>(".intro__stick")!.offsetHeight, behavior: "instant" });
  });

const isInWindow = (page: Page, selector: string) =>
  page.evaluate((s) => {
    const box = document.querySelector(s)!.getBoundingClientRect();
    const header = document.querySelector("header.bar")!.getBoundingClientRect();
    return box.top < innerHeight && box.bottom > header.bottom && box.width > 0;
  }, selector);

const renderedSeam = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ y: number; released: boolean; leftShift: number; widthShift: number; gap: number }>((resolve) =>
        requestAnimationFrame(() => {
          const intro = document.querySelector<HTMLElement>(".intro")!;
          const titul = document.querySelector('.intro .page[data-chapter="titul"]')!.getBoundingClientRect();
          const first = document.querySelector("#book .page")!.getBoundingClientRect();
          resolve({
            y: scrollY,
            released: intro.getBoundingClientRect().bottom <= innerHeight + 1,
            leftShift: Math.abs(titul.left - first.left),
            widthShift: Math.abs(titul.width - first.width),
            gap: Math.abs(first.top - titul.bottom),
          });
        }),
      ),
  );

const introRun = (page: Page) =>
  page.evaluate(() => {
    const intro = document.querySelector<HTMLElement>(".intro")!;
    return intro.offsetHeight - intro.querySelector<HTMLElement>(".intro__stick")!.offsetHeight;
  });

type Viewport = { width: number; height: number };

const wheelThroughIntro = async (page: Page, screen: Viewport, step: number, resizeTo?: Viewport) => {
  let run = await introRun(page);
  let resizeAt = resizeTo ? run / 2 : Infinity;
  await page.mouse.move(screen.width / 2, screen.height / 2);
  const released = [];
  for (let i = 0; i < 400; i++) {
    await page.mouse.wheel(0, step);
    const frame = await renderedSeam(page);
    if (frame.released) released.push(frame);
    if (frame.y > run + 400) break;
    if (resizeTo && frame.y >= resizeAt) {
      await page.setViewportSize(resizeTo);
      run = await introRun(page);
      resizeAt = Infinity;
    }
  }
  return released;
};

const expectSeamless = (released: Awaited<ReturnType<typeof renderedSeam>>[]) => {
  expect(released.length).toBeGreaterThan(0);
  for (const frame of released) {
    expect(frame.leftShift, `left на scrollY ${frame.y}`).toBeLessThanOrEqual(2);
    expect(frame.widthShift, `width на scrollY ${frame.y}`).toBeLessThanOrEqual(2);
    expect(frame.gap, `зазор на scrollY ${frame.y}`).toBeLessThanOrEqual(2);
  }
};

describe("раскрытие обложки", () => {
  for (const screen of [desktop, phone]) {
    const label = `${screen.width}x${screen.height}`;

    it(`на ${label} сначала видна закрытая обложка, после прокрутки вступления книга раскрыта`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        expect(await page.evaluate(() => scrollY)).toBe(0);
        expect(await openValue(page)).toBe(0);
        expect(await isInWindow(page, ".intro .page.cover")).toBe(true);

        await scrollThroughIntro(page);
        await page.waitForTimeout(2000);
        expect(await openValue(page)).toBe(1);
        expect(await isInWindow(page, '.intro .page[data-chapter="titul"]')).toBe(true);
      });
    });
  }

  it("при reduced motion вступления нет, обложка первая страница ленты", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await bookSettled(page);
        const result = await page.evaluate(() => ({
          intro: Boolean(document.querySelector(".intro")),
          firstIsCover: document.querySelector("#book .page")!.classList.contains("cover"),
        }));
        expect(result).toEqual({ intro: false, firstIsCover: true });
      },
      { reducedMotion: "reduce" },
    );
  });

  it("на 1440 лента идёт одной колонкой, а раскрытый титул становится её первой страницей", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const ribbon = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>("#book .page")].map((el) => {
          const box = el.getBoundingClientRect();
          return { left: Math.round(box.left), width: box.width };
        }),
      );
      expect(new Set(ribbon.map((p) => p.left)).size).toBe(1);
      expect(Math.max(...ribbon.map((p) => p.width))).toBeLessThanOrEqual(760);

      await scrollThroughIntro(page);
      await waitForOpen(page);
      await page.waitForTimeout(100);
      const end = await page.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const titul = box(document.querySelector('.intro .page[data-chapter="titul"]')!);
        const first = box(document.querySelector("#book .page")!);
        return {
          transform: getComputedStyle(document.querySelector(".intro__book")!).transform,
          filter: getComputedStyle(document.querySelector(".intro__book")!).filter,
          leftShift: Math.abs(titul.left - first.left),
          widthShift: Math.abs(titul.width - first.width),
          seam: first.top - titul.bottom,
        };
      });
      expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(end.transform);
      expect(end.filter).toBe("none");
      expect(end.leftShift).toBeLessThanOrEqual(2);
      expect(end.widthShift).toBeLessThanOrEqual(2);
      expect(Math.abs(end.seam)).toBeLessThanOrEqual(2);
    });
  });

  it("клик по обложке доигрывает раскрытие", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const box = (await page.locator(".intro .page.cover").boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(2000);
      expect(await openValue(page)).toBe(1);
    });
  });

  it("Enter на обложке доигрывает раскрытие", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      await page.locator(".intro__face--front").focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(2000);
      expect(await openValue(page)).toBe(1);
    });
  });

  it("пункт «Оглавление» в шапке показывает раскрытый титул", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      await page.locator('.chapters a[data-go="oglavlenie"]').click();
      await waitForOpen(page);
      await page.waitForTimeout(1500);
      expect(await isInWindow(page, '.intro .page[data-chapter="titul"]')).toBe(true);
      expect(await openValue(page)).toBe(1);
    });
  });

  it("вход по адресу главы сразу показывает опенер главы 01, вступление над ним раскрыто", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await bookSettled(page);
      const first = await page.evaluate(() => {
        const header = document.querySelector("header.bar")!.getBoundingClientRect().bottom;
        const page = [...document.querySelectorAll<HTMLElement>(".intro .page, #book .page")].find((el) => {
          const box = el.getBoundingClientRect();
          return el.checkVisibility({ visibilityProperty: true }) && box.bottom > header + 1 && box.top < innerHeight;
        })!;
        return { chapter: page.dataset.chapter, opener: page.classList.contains("page--opener") };
      });
      expect(first).toEqual({ chapter: "razrabotka", opener: true });
      expect(await openValue(page)).toBe(1);
    });
  });
  for (const [screen, step] of [
    [desktop, 60],
    [desktop, 600],
    [phone, 120],
    [phone, 600],
  ] as const) {
    it(`на ${screen.width}x${screen.height} при прокрутке колесом по ${step} px вступление отпускает уже раскрытую книгу без зазора`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        expectSeamless(await wheelThroughIntro(page, screen, step));
      });
    });
  }

  for (const [screen, resized] of [
    [phone, { width: 390, height: 760 }],
    [desktop, { width: 1440, height: 780 }],
  ] as const) {
    it(`если высота окна меняется с ${screen.height} на ${resized.height} посреди вступления, книга отпускается без зазора`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        expectSeamless(await wheelThroughIntro(page, screen, 120, resized));
      });
    });
  }

  for (const screen of [phone, { width: 360, height: 640 }]) {
    it(`на ${screen.width}x${screen.height} закрытая книга сохраняет книжные пропорции`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        const ratio = await page.evaluate(() => {
          const page = document.querySelector<HTMLElement>(".intro .page.cover")!;
          return page.offsetHeight / page.offsetWidth;
        });
        expect(ratio).toBeGreaterThanOrEqual(1.3);
        expect(ratio).toBeLessThanOrEqual(1.5);
      });
    });
  }
});
