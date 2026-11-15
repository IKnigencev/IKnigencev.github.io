import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const NOTE = "/zametki/outbox-dvoynye-spisaniya/";
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };

describe("заметка на 1440", () => {
  it("связка «статья + поля» стоит по центру экрана", async () => {
    await withPage(desktop, NOTE, async (page) => {
      const gaps = await page.evaluate(() => {
        const card = document.querySelector(".note")!.getBoundingClientRect();
        const margin = document.querySelector(".note__margin")!.getBoundingClientRect();
        return { left: card.left, right: innerWidth - Math.max(card.right, margin.right) };
      });
      expect(Math.abs(gaps.left - gaps.right)).toBeLessThanOrEqual(8);
    });
  });

  it("пометки остаются рядом с текстом при прокрутке", async () => {
    await withPage(desktop, NOTE, async (page) => {
      await page.evaluate(() => {
        const text = document.querySelector(".note__text")!;
        scrollTo({ top: text.getBoundingClientRect().top + scrollY + text.clientHeight / 2, behavior: "instant" });
      });
      const box = await page.locator(".note__margin p").first().boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(0);
      expect(box!.y + box!.height).toBeLessThanOrEqual(desktop.height);
    });
  });
});
