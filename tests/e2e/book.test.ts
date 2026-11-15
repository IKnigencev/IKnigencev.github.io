import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 375, height: 667 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const label = (page: Page) => page.locator("#label").evaluate((el) => el.textContent ?? "");
const labelContains = (page: Page, text: string) =>
  page.waitForFunction((t) => document.getElementById("label")?.textContent?.includes(t), text, { timeout: 5000 });

describe("книга", () => {
  it("на 1440x900 закрыта, обложка по центру, вопрос виден сразу", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await ready(page);
        const box = await page.locator("#book .page").first().boundingBox();
        expect(box).not.toBeNull();
        const center = box!.x + box!.width / 2;
        expect(Math.abs(center - desktop.width / 2)).toBeLessThanOrEqual(desktop.width * 0.02);
        const opacity = await page.locator("#q").evaluate((el) => getComputedStyle(el).opacity);
        expect(opacity).toBe("1");
        await expect(page.locator("#q").isVisible()).resolves.toBe(true);
      },
      { reducedMotion: "reduce" },
    );
  });

  it("один жест колесом листает ровно одну страницу", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.mouse.move(desktop.width / 2, desktop.height / 2);
      for (let i = 0; i < 15; i++) await page.mouse.wheel(0, 60);
      await labelContains(page, "Титульный лист");
      await page.waitForTimeout(1500);
      expect(await label(page)).toContain("Титульный лист");
    });
  });

  it("колесо при курсоре над шапкой листает одну страницу", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.mouse.move(20, 20);
      for (let i = 0; i < 15; i++) await page.mouse.wheel(0, 60);
      await labelContains(page, "Титульный лист");
      await page.waitForTimeout(1500);
      expect(await page.evaluate(() => (window as any).__book.getCurrentPageIndex())).toBe(1);
    });
  });

  it("горизонтальная прокрутка полосы глав не перехватывается", async () => {
    await withPage(phone, "/", async (page) => {
      await ready(page);
      const prevented = await page.evaluate(() => {
        const nav = document.querySelector(".chapters")!;
        const sideways = new WheelEvent("wheel", { deltaX: 40, deltaY: 2, cancelable: true, bubbles: true });
        const down = new WheelEvent("wheel", { deltaX: 0, deltaY: 40, cancelable: true, bubbles: true });
        nav.dispatchEvent(sideways);
        nav.dispatchEvent(down);
        return { sideways: sideways.defaultPrevented, down: down.defaultPrevented };
      });
      expect(prevented).toEqual({ sideways: false, down: true });
    });
  });

  it("клик по странице не листает", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      const before = await page.evaluate(() => (window as any).__book.getCurrentPageIndex());
      await page.mouse.click(desktop.width / 2, desktop.height / 2);
      await page.waitForTimeout(1500);
      const after = await page.evaluate(() => (window as any).__book.getCurrentPageIndex());
      expect(after).toBe(before);
    });
  });

  it("клавиша ArrowDown листает", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.keyboard.press("ArrowDown");
      await labelContains(page, "Титульный лист");
      expect(await page.evaluate(() => (window as any).__book.getCurrentPageIndex())).toBeGreaterThan(0);
    });
  });

  it("колесо в строках (deltaMode 1) листает", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.evaluate(() =>
        document.querySelector(".stage")!.dispatchEvent(
          new WheelEvent("wheel", { deltaY: 3, deltaMode: 1, bubbles: true, cancelable: true }),
        ),
      );
      await labelContains(page, "Титульный лист");
    });
  });

  it("запасной вид не включается после создания книги, даже если кадры не рисуются", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await page.waitForFunction(() => Boolean((window as any).__book), null, { timeout: 10000 });
        await page.waitForTimeout(3500);
        expect(await page.evaluate(() => document.documentElement.classList.contains("book-on"))).toBe(true);
      },
      { initScript: "window.requestAnimationFrame = () => 0;" },
    );
  });

  it("клик с модификатором по ссылке главы не перехватывается", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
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
});

describe("задняя обложка", () => {
  it("текст задней обложки стоит по центру страницы", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.evaluate(() => (window as any).__book.turnToPage((window as any).__book.getPageCount() - 1));
      await page.waitForTimeout(1500);
      const offsets = await page.evaluate(() => {
        const cover = document.querySelector<HTMLElement>('#book .page[data-chapter="konec"]')!;
        const box = cover.getBoundingClientRect();
        const middle = box.left + box.width / 2;
        return [...cover.querySelectorAll<HTMLElement>(".cover__pos a, .cover__mail a")].map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const text = range.getBoundingClientRect();
          return text.left + text.width / 2 - middle;
        });
      });
      expect(offsets.length).toBe(2);
      for (const offset of offsets) expect(Math.abs(offset)).toBeLessThanOrEqual(2);
    });
  });

  it("закрытая задняя обложка после листания стоит на месте, без сдвига к центру", async () => {
    await withPage(desktop, "/obo-mne/", async (page) => {
      await ready(page);
      await page.waitForFunction(() => (window as any).__book.getState() === "read", null, { timeout: 5000 });
      await page.waitForTimeout(1000);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(
        () => (window as any).__book.getCurrentPageIndex() === (window as any).__book.getPageCount() - 1 && (window as any).__book.getState() === "read",
        null,
        { timeout: 5000 },
      );
      const left = () => page.evaluate(() => document.getElementById("book")!.getBoundingClientRect().left);
      const atFlipEnd = await left();
      await page.waitForTimeout(1000);
      expect(Math.abs((await left()) - atFlipEnd)).toBeLessThanOrEqual(1);
    });
  });
});
