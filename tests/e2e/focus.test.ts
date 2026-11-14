import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const outlineOfActive = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const style = getComputedStyle(el);
    return { tag: el.tagName, tabindex: el.getAttribute("tabindex"), style: style.outlineStyle, width: style.outlineWidth };
  });

describe("рамка фокуса", () => {
  it("заголовок, получивший фокус после листания клавишей, без рамки", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(() => document.activeElement?.getAttribute("tabindex") === "-1", null, { timeout: 5000 });
      const outline = await outlineOfActive(page);
      expect(outline.tag).toMatch(/^H[12]$/);
      expect(outline.style === "none" || outline.width === "0px").toBe(true);
    });
  });

  it("на развороте без заголовка фокус переходит на видимую страницу без рамки", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.keyboard.press("End");
      await page.waitForFunction(() => document.activeElement !== document.body, null, { timeout: 5000 });
      const focused = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return {
          isPage: el.classList.contains("page"),
          visible: el.getClientRects().length > 0,
          label: el.getAttribute("aria-label"),
          outline: style.outlineStyle === "none" || style.outlineWidth === "0px",
        };
      });
      expect(focused).toEqual({ isPage: true, visible: true, label: "Конец", outline: true });
    });
  });

  it("у ссылки и кнопки рамка фокуса остаётся", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      await page.keyboard.press("Tab");
      const link = await outlineOfActive(page);
      expect(link.style).toBe("solid");
      await page.locator('#book [data-dialog="request"]').first().evaluate((el) => (el as HTMLElement).focus());
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      const button = await outlineOfActive(page);
      expect(button.style).toBe("solid");
    });
  });
});
