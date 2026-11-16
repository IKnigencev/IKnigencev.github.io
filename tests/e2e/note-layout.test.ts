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

  it("заметка без пометок стоит по центру без сдвига", async () => {
    await withPage(desktop, NOTE, async (page) => {
      const gaps = await page.evaluate(() => {
        document.querySelector(".note__margin")!.remove();
        const card = document.querySelector(".note")!.getBoundingClientRect();
        return { left: card.left, right: innerWidth - card.right };
      });
      expect(Math.abs(gaps.left - gaps.right)).toBeLessThanOrEqual(1);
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

  it("блоки кода помещаются в колонку без горизонтальной прокрутки", async () => {
    await withPage(desktop, NOTE, async (page) => {
      const blocks = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".note__text pre")].map((pre) => ({
          scroll: pre.scrollWidth,
          client: pre.clientWidth,
        })),
      );
      expect(blocks.length).toBeGreaterThan(0);
      expect(blocks.filter((b) => b.scroll > b.client)).toEqual([]);
    });
  });
});

describe.each([
  ["1440x900", desktop],
  ["390x844", phone],
])("текст заметки на %s", (_name, viewport) => {
  it("заголовки без автоматических переносов и не шире колонки", async () => {
    await withPage(viewport, NOTE, async (page) => {
      const headings = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".note h1, .note h2, .note h3")].map((h) => ({
          text: h.textContent?.trim(),
          hyphens: getComputedStyle(h).hyphens,
          fits: h.scrollWidth <= h.clientWidth,
        })),
      );
      expect(headings.length).toBeGreaterThan(1);
      expect(headings.filter((h) => h.hyphens !== "manual" || !h.fits)).toEqual([]);
    });
  });
});

describe.each([
  ["1440x900", desktop],
  ["1920x1080", { width: 1920, height: 1080 }],
])("пометки на полях на %s", (_name, viewport) => {
  it("начинаются на уровне начала текста статьи", async () => {
    await withPage(viewport, NOTE, async (page) => {
      const tops = await page.evaluate(() => ({
        text: document.querySelector(".note__text")!.firstElementChild!.getBoundingClientRect().top,
        margin: document.querySelector(".note__margin-in p")!.getBoundingClientRect().top,
      }));
      expect(Math.abs(tops.margin - tops.text)).toBeLessThanOrEqual(8);
    });
  });

  it("связка «статья + поля» стоит по центру", async () => {
    await withPage(viewport, NOTE, async (page) => {
      const gaps = await page.evaluate(() => {
        const card = document.querySelector(".note")!.getBoundingClientRect();
        const margin = document.querySelector(".note__margin")!.getBoundingClientRect();
        return { left: card.left, right: innerWidth - Math.max(card.right, margin.right) };
      });
      expect(Math.abs(gaps.left - gaps.right)).toBeLessThanOrEqual(8);
    });
  });
});

describe.each([
  ["390x844", phone],
  ["360x640", { width: 360, height: 640 }],
  ["768x1024", { width: 768, height: 1024 }],
])("блоки кода на %s", (_name, viewport) => {
  it("переносятся по ширине и не прокручиваются по горизонтали", async () => {
    await withPage(viewport, NOTE, async (page) => {
      const blocks = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>(".note__text pre")].map((pre) => {
          const style = getComputedStyle(pre);
          return { wrap: style.whiteSpace, scroll: pre.scrollWidth, client: pre.clientWidth };
        }),
      );
      expect(blocks.length).toBeGreaterThan(0);
      expect(blocks.filter((b) => b.wrap !== "pre-wrap" || b.scroll > b.client)).toEqual([]);
    });
  });
});
