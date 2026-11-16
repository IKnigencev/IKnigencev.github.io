import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bookSettled, withPage } from "./setup";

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
        await bookSettled(page);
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

        expect(found.targets, `низкие области нажатия на ${label}`).toEqual([]);
        expect(found.fonts, `мелкий шрифт на ${label}`).toEqual([]);
      }, { reducedMotion: "reduce" });
    });

    it(`Tab с обложки сначала попадает на «К содержанию» на ${label}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await page.keyboard.press("Tab");
        const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
        expect(first).toBe("К содержанию");
      });
    });
  }

  it("обложка видна при принудительных цветах", async () => {
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await page.emulateMedia({ forcedColors: "active" });
      await bookSettled(page);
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
      const width = await page.evaluate(() => document.querySelector<HTMLElement>("#book .page")!.getBoundingClientRect().width);
      expect(width).toBeGreaterThanOrEqual(320);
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
