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
