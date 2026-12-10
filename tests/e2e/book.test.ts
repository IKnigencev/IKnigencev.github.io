import { describe, expect, it } from "vitest";
import { bookSettled, scrollToPage, waitForChapter, withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 375, height: 667 };

describe("книга", () => {
  it("на 1440x900 вопрос на обложке виден сразу", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await bookSettled(page);
        const opacity = await page.locator("#q").evaluate((el) => getComputedStyle(el).opacity);
        expect(opacity).toBe("1");
        await expect(page.locator("#q").isVisible()).resolves.toBe(true);
      },
      { reducedMotion: "reduce" },
    );
  });

  it("клик с модификатором по ссылке главы не перехватывается", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const preventedByBook = await page.evaluate(() => {
        let prevented: boolean | null = null;
        addEventListener(
          "click",
          (e) => {
            prevented = e.defaultPrevented;
            e.preventDefault();
          },
          { once: true },
        );
        document
          .querySelector('.chapters a[data-go="oglavlenie"]')!
          .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
        return prevented;
      });
      expect(preventedByBook).toBe(false);
    });
  });

  it("касание, колесо и клавиши не перехватываются", async () => {
    await withPage(
      phone,
      "/",
      async (page) => {
        await bookSettled(page);
        const prevented = await page.evaluate(() => {
          const target = document.querySelector(".stage .page p")!;
          const touch = new Touch({ identifier: 1, target, clientX: 100, clientY: 300 });
          const events = {
            touchstart: new TouchEvent("touchstart", { touches: [touch], changedTouches: [touch], cancelable: true, bubbles: true }),
            touchmove: new TouchEvent("touchmove", { touches: [touch], changedTouches: [touch], cancelable: true, bubbles: true }),
            wheel: new WheelEvent("wheel", { deltaY: 40, cancelable: true, bubbles: true }),
            ctrlWheel: new WheelEvent("wheel", { deltaY: 10, ctrlKey: true, cancelable: true, bubbles: true }),
            keydown: new KeyboardEvent("keydown", { key: "PageDown", cancelable: true, bubbles: true }),
          };
          for (const event of Object.values(events)) target.dispatchEvent(event);
          return Object.fromEntries(Object.entries(events).map(([name, event]) => [name, event.defaultPrevented]));
        });
        expect(prevented).toEqual({ touchstart: false, touchmove: false, wheel: false, ctrlWheel: false, keydown: false });
      },
      { hasTouch: true, isMobile: true },
    );
  });

  it("без JS на 375x667 все страницы идут колонкой без горизонтальной прокрутки", async () => {
    await withPage(
      phone,
      "/",
      async (page) => {
        const pages = page.locator("#book .page");
        const count = await pages.count();
        expect(count).toBeGreaterThan(3);
        for (let i = 0; i < count; i++) {
          const item = pages.nth(i);
          expect(await item.isVisible(), `страница ${i} скрыта`).toBe(true);
          expect((await item.innerText()).trim().length, `страница ${i} без текста`).toBeGreaterThan(0);
        }
        const tops = await pages.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
        for (let i = 1; i < tops.length; i++) expect(tops[i]).toBeGreaterThan(tops[i - 1]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(phone.width);
      },
      { javaScriptEnabled: false },
    );
  });

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    it(`номера страниц идут подряд с титула на ${viewport.width}x${viewport.height}`, async () => {
      await withPage(viewport, "/", async (page) => {
        await bookSettled(page);
        const numbers = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>(".intro .page, #book .page")]
            .filter((el) => !el.matches(".cover, .endpaper"))
            .map((el, i) => ({ expected: String(i + 1), actual: el.querySelector(".page__num")?.textContent ?? String(i + 1) })),
        );
        expect(numbers.map((n) => n.actual)).toEqual(numbers.map((n) => n.expected));
      });
    });
  }
});

describe("аналитика при прокрутке", () => {
  it("считает показ глав по одному разу, концы глав и конец книги", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await bookSettled(page);
        const count = await page.locator("#book .page").count();
        for (let index = 0; index < count; index++) await scrollToPage(page, index);
        await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        await page.waitForFunction(() => (window as any).__calls.some((c: { path: string }) => c.path === "book-end"), null, {
          timeout: 5000,
        });
        const paths: string[] = await page.evaluate(() => (window as any).__calls.map((c: { path: string }) => c.path));
        expect(paths.filter((p) => p === "/razrabotka/")).toHaveLength(1);
        expect(paths).not.toContain("/psihologiya/");
        for (const chapter of ["razrabotka", "proekty", "zametki"]) expect(paths).toContain(`chapter-end-${chapter}`);
        expect(paths.filter((p) => p.startsWith("book-open"))).toEqual([]);
      },
      { initScript: "window.__calls = []; window.goatcounter = { count: (e) => window.__calls.push(e) };" },
    );
  });
});

describe("задняя обложка", () => {
  it("кнопки задней обложки стоят по центру страницы", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      const offset = await page.evaluate(() => {
        const cover = document.querySelector<HTMLElement>('#book .page[data-chapter="konec"]')!;
        cover.scrollIntoView({ behavior: "instant" });
        const box = cover.getBoundingClientRect();
        const buttons = [...cover.querySelectorAll<HTMLElement>(".btn")].map((el) => el.getBoundingClientRect());
        const left = Math.min(...buttons.map((b) => b.left));
        const right = Math.max(...buttons.map((b) => b.right));
        return (left + right) / 2 - (box.left + box.width / 2);
      });
      expect(Math.abs(offset)).toBeLessThanOrEqual(2);
    });
  });
});

describe("задний форзац", () => {
  for (const screen of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
    { width: 360, height: 640 },
    { width: 844, height: 390 },
  ]) {
    it(`без контактов и не выше половины окна на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        const result = await page.evaluate(() => {
          const back = document.querySelector<HTMLElement>('#book .page[data-chapter="konec"]')!;
          return {
            contactLinks: back.querySelectorAll('a[href^="https://t.me"], a[href^="mailto:"]').length,
            height: back.getBoundingClientRect().height,
            limit: innerHeight / 2,
          };
        });
        expect(result.contactLinks).toBe(0);
        expect(result.height).toBeLessThanOrEqual(result.limit);
      });
    });
  }
});

describe("закладка и дочитывание", () => {
  it("закладка в шапке продолжает чтение с прошлой главы", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await bookSettled(page);
        const bookmark = page.locator(".bar__continue");
        await expect(bookmark.isVisible()).resolves.toBe(true);
        expect(await bookmark.innerText()).toContain("Продолжить с главы 4");
        await bookmark.click();
        await waitForChapter(page, "zametki");
        expect(page.url()).toContain("/zametki/");
      },
      { initScript: `localStorage.setItem("book-chapter", "zametki");` },
    );
  });

  it("без закладки прошлого чтения шапка остаётся чистой", async () => {
    await withPage(desktop, "/", async (page) => {
      await bookSettled(page);
      await expect(page.locator(".bar__continue").isVisible()).resolves.toBe(false);
    });
  });

  it("дочитывание открывает строку на последней странице", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await bookSettled(page);
        await page.evaluate(() =>
          document.querySelector<HTMLElement>('#book .page[data-chapter="konec"]')?.scrollIntoView({ behavior: "instant" }),
        );
        await page.waitForFunction(() => "readEnd" in document.documentElement.dataset);
        expect(await page.locator(".read-end").innerText()).toContain("дочитали");
      },
      { reducedMotion: "reduce" },
    );
  });
});
