import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const NOTE = "/zametki/outbox-dvoynye-spisaniya/";

describe.each([
  ["1440x900", { width: 1440, height: 900 }],
  ["390x844", { width: 390, height: 844 }],
])("строки заметки на %s", (_name, viewport) => {
  it("абзацы выравнивают последнюю строку, заголовки балансируются", async () => {
    await withPage(viewport, NOTE, async (page) => {
      const wrong = await page.evaluate(() => {
        const style = (el: Element) => getComputedStyle(el).textWrapStyle;
        const paragraphs = [...document.querySelectorAll(".note__text p, .note__text li")].filter((el) => style(el) !== "pretty");
        const headings = [...document.querySelectorAll(".note h1, .note h2, .note h3")].filter((el) => style(el) !== "balance");
        return [...paragraphs, ...headings].map((el) => `${el.tagName}: ${style(el)}`);
      });
      expect(wrong).toEqual([]);
    });
  });
});
