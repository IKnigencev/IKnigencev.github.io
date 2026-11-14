import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const screens = [
  { width: 1440, height: 900 },
  { width: 375, height: 667 },
];

const MIN_TARGET = 44;
const MIN_FONT = 12;

describe("размеры для доступности", () => {
  for (const screen of screens) {
    const label = `${screen.width}x${screen.height}`;

    it(`области нажатия и мелкий текст на ${label}`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        const pageCount = await page.locator("#book .page").count();
        const smallTargets = new Set<string>();
        const smallFonts = new Set<string>();

        for (let index = 0; index < pageCount; index++) {
          await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
          await page.waitForTimeout(200);
          const found = await page.evaluate(
            ({ minTarget, minFont }) => {
              const visible = (el: Element) => el.getClientRects().length > 0;
              const targets = [...document.querySelectorAll<HTMLElement>(".chapters a, .btn")]
                .filter(visible)
                .filter((el) => el.getBoundingClientRect().height < minTarget)
                .map((el) => `${el.className || el.tagName}: ${el.textContent?.trim()}`);
              const fonts = [...document.querySelectorAll<HTMLElement>(".kicker, .folio, .page__head, .page__num, .cover__pos, .toc small")]
                .filter(visible)
                .filter((el) => parseFloat(getComputedStyle(el).fontSize) < minFont)
                .map((el) => `${el.className}: ${getComputedStyle(el).fontSize}`);
              return { targets, fonts };
            },
            { minTarget: MIN_TARGET, minFont: MIN_FONT },
          );
          found.targets.forEach((item) => smallTargets.add(item));
          found.fonts.forEach((item) => smallFonts.add(item));
        }

        expect([...smallTargets], `низкие области нажатия на ${label}`).toEqual([]);
        expect([...smallFonts], `мелкий шрифт на ${label}`).toEqual([]);
      }, { reducedMotion: "reduce" });
    });

    it(`кнопки листания при фокусе не ниже 44 px на ${label}`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        for (const turn of ["-1", "1"]) {
          const height = await page.evaluate((value) => {
            const button = document.querySelector<HTMLElement>(`[data-turn="${value}"]`)!;
            button.focus();
            return button.getBoundingClientRect().height;
          }, turn);
          expect(height).toBeGreaterThanOrEqual(MIN_TARGET);
        }
      });
    });

    it(`Tab с обложки: сначала «К содержанию», затем кнопки листания на ${label}`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForSelector("html.book-ready", { timeout: 10000 });
        await page.keyboard.press("Tab");
        const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
        expect(first).toBe("К содержанию");

        const reached: string[] = [];
        for (let step = 0; step < 40 && reached.length < 2; step++) {
          await page.keyboard.press("Tab");
          const turn = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.turn);
          if (turn) reached.push(turn);
        }
        expect(reached).toEqual(["-1", "1"]);
      });
    });
  }

  it("ctrl+колесо над книгой не блокируется", async () => {
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await page.waitForSelector("html.book-ready", { timeout: 10000 });
      const prevented = await page.evaluate(() => {
        const stage = document.querySelector(".stage")!;
        const plain = new WheelEvent("wheel", { deltaY: 0, cancelable: true, bubbles: true });
        const zoom = new WheelEvent("wheel", { deltaY: 10, ctrlKey: true, cancelable: true, bubbles: true });
        const meta = new WheelEvent("wheel", { deltaY: 10, metaKey: true, cancelable: true, bubbles: true });
        stage.dispatchEvent(plain);
        stage.dispatchEvent(zoom);
        stage.dispatchEvent(meta);
        return { plain: plain.defaultPrevented, zoom: zoom.defaultPrevented, meta: meta.defaultPrevented };
      });
      expect(prevented).toEqual({ plain: true, zoom: false, meta: false });
    });
  });

  it("обложка видна при принудительных цветах", async () => {
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await page.emulateMedia({ forcedColors: "active" });
      await page.waitForSelector("html.book-ready", { timeout: 10000 });
      const colors = await page.evaluate(() =>
        [".cover__q", ".cover__name", ".cover__pos"].map((selector) => {
          const style = getComputedStyle(document.querySelector(selector)!);
          return { color: style.color, clip: style.backgroundClip };
        }),
      );
      for (const item of colors) {
        expect(item.color).not.toBe("rgba(0, 0, 0, 0)");
        expect(item.clip).not.toBe("text");
      }
    });
  });

  it("на невысоком горизонтальном экране страницы читаются в стопке", async () => {
    await withPage({ width: 667, height: 375 }, "/", async (page) => {
      await page.waitForSelector("#book .page");
      const state = await page.evaluate(() => ({
        bookOn: document.documentElement.classList.contains("book-on"),
        width: document.querySelector<HTMLElement>("#book .page")!.getBoundingClientRect().width,
      }));
      expect(state.bookOn).toBe(false);
      expect(state.width).toBeGreaterThanOrEqual(320);
    });
  });

  it("после закрытия диалога фокус на книге без рамки", async () => {
    await withPage({ width: 1440, height: 900 }, "/#zayavka", async (page) => {
      await page.waitForSelector("dialog[open]");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => document.activeElement?.id === "book");
      const outline = await page.evaluate(() => getComputedStyle(document.getElementById("book")!).outlineStyle);
      expect(outline).toBe("none");
    });
  });

  it("public/og.png имеет размер 1200×630", () => {
    const header = readFileSync("public/og.png");
    expect(header.subarray(1, 4).toString()).toBe("PNG");
    expect(header.readUInt32BE(16)).toBe(1200);
    expect(header.readUInt32BE(20)).toBe(630);
  });
});
