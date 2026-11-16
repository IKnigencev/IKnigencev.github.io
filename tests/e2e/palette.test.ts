import { describe, expect, it } from "vitest";
import { bookSettled, withPage } from "./setup";

const VIOLETS = ["#6f5bd8", "#6551cf", "#a99cff"];

describe("сиреневый только на кнопках действий и фокусе", () => {
  it("номера глав, ссылки и счётчики на бумаге и в шапке не сиреневые", async () => {
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await bookSettled(page);
      const found = await page.evaluate((violets) => {
        const toRgb = (hex: string) => {
          const probe = document.createElement("span");
          probe.style.color = hex;
          document.body.append(probe);
          const value = getComputedStyle(probe).color;
          probe.remove();
          return value;
        };
        const forbidden = violets.map(toRgb);
        const selectors = [
          ".page .toc .num",
          ".page a:not(.btn)",
          ".page .opener-num",
          ".page .toc__n",
          "header .chapters a i",
          "header .chapters a",
        ];
        const bad: string[] = [];
        for (const selector of selectors) {
          for (const el of document.querySelectorAll<HTMLElement>(selector)) {
            const s = getComputedStyle(el);
            const colors = [s.color, s.webkitTextStrokeColor, s.borderLeftColor];
            if (colors.some((c) => forbidden.includes(c))) bad.push(`${selector}: ${el.textContent?.trim().slice(0, 30)}`);
          }
        }
        return { bad, checked: document.querySelectorAll(".page .toc .num").length };
      }, VIOLETS);
      expect(found.checked).toBeGreaterThan(0);
      expect(found.bad).toEqual([]);
    });
  });
});
