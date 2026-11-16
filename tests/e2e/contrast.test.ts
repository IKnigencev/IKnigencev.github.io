import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { bookSettled, withPage } from "./setup";

const MIN_CONTRAST = 4.5;
const BAR_SELECTORS = [".chapters a", ".chapters a i"];
const SELECTORS = [
  ".page .kicker",
  ".page .when",
  ".page .folio",
  ".page .page__head",
  ".page .page__num",
  ".page .toc small",
  ".page .toc__meta",
  ".page .facts span",
  ".chapters a",
  ".chapters a i",
  ".page .toc__sub",
];

type Sample = { selector: string; text: string; ratio: number };

async function measure(page: Page): Promise<Sample[]> {
  const targets = await page.evaluate((selectors) => {
    const visible = (el: Element) => {
      const textBox = document.createRange();
      textBox.selectNodeContents(el);
      const r = textBox.getBoundingClientRect();
      const pageOpacity = Number(getComputedStyle(el.closest(".page") ?? document.body).opacity);
      const headerBottom = el.closest("header") ? 0 : document.querySelector("header.bar")!.getBoundingClientRect().bottom;
      return (
        pageOpacity === 1 &&
        !el.closest(".intro:not([data-open])") &&
        r.top >= headerBottom &&
        r.width > 0 &&
        r.height > 0 &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.top >= 0 &&
        r.bottom <= innerHeight
      );
    };
    const found: {
      selector: string;
      text: string;
      rect: { x: number; y: number; width: number; height: number };
      color: number[];
      opacity: number;
    }[] = [];
    selectors.forEach((selector, s) => {
      const done = `contrastDone${s}`;
      for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        if (el.dataset[done] || !visible(el)) continue;
        el.dataset[done] = "";
        const text = document.createRange();
        text.selectNodeContents(el);
        const r = text.getBoundingClientRect();
        let opacity = 1;
        for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
        const m = getComputedStyle(el)
          .color.match(/[\d.]+/g)!
          .map(Number);
        el.dataset.contrastIndex = String(found.length);
        found.push({
          selector,
          text: (el.textContent ?? "").trim().slice(0, 40),
          rect: { x: r.x, y: r.y, width: r.width, height: r.height },
          color: [m[0], m[1], m[2], m[3] ?? 1],
          opacity,
        });
      }
    });
    document.documentElement.classList.add("contrast-probe");
    return found;
  }, SELECTORS);
  await page.addStyleTag({
    content:
      ".contrast-probe [data-contrast-index], .contrast-probe [data-contrast-index] * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration: none !important; background-clip: border-box !important; }",
  });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const png = (await page.screenshot()).toString("base64");
  const backgrounds = await page.evaluate(
    async ({ png, rects }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const scale = img.width / innerWidth;
      return rects.map((r) => {
        const x = Math.max(0, Math.floor(r.x * scale));
        const y = Math.max(0, Math.floor(r.y * scale));
        const w = Math.max(1, Math.min(img.width - x, Math.floor(r.width * scale)));
        const h = Math.max(1, Math.min(img.height - y, Math.floor(r.height * scale)));
        const data = ctx.getImageData(x, y, w, h).data;
        const sum = [0, 0, 0];
        let lightest = [0, 0, 0];
        let darkest = [255, 255, 255];
        for (let i = 0; i < data.length; i += 4) {
          for (let c = 0; c < 3; c++) sum[c] += data[i + c];
          if (data[i] + data[i + 1] + data[i + 2] > lightest[0] + lightest[1] + lightest[2])
            lightest = [data[i], data[i + 1], data[i + 2]];
          if (data[i] + data[i + 1] + data[i + 2] < darkest[0] + darkest[1] + darkest[2])
            darkest = [data[i], data[i + 1], data[i + 2]];
        }
        return { lightest, darkest };
      });
    },
    { png, rects: targets.map((t) => t.rect) },
  );
  await page.evaluate(() => {
    document.documentElement.classList.remove("contrast-probe");
    document.querySelectorAll("[data-contrast-index]").forEach((el) => el.removeAttribute("data-contrast-index"));
  });
  const luminance = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: number[], b: number[]) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  return targets.map((t, i) => {
    const alpha = t.color[3] * t.opacity;
    const worst = [backgrounds[i].lightest, backgrounds[i].darkest].map((bg) => {
      const blended = [0, 1, 2].map((c) => t.color[c] * alpha + bg[c] * (1 - alpha));
      return ratio(blended, bg);
    });
    return { selector: t.selector, text: t.text, ratio: Math.min(...worst) };
  });
}

const screens = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 375, height: 667 },
];

describe("контраст подписей", () => {
  for (const screen of screens) {
    it(`серые подписи книги не ниже 4,5:1 на ${screen.width}x${screen.height}`, async () => {
      const low: string[] = [];
      const measured = new Map<string, number>();
      let rendered: (string | number)[][] = [];
      await withPage(
        screen,
        "/",
        async (page) => {
          await bookSettled(page);
          await page.waitForFunction(
            () => getComputedStyle(document.querySelector(".book-wrap")!).opacity === "1",
            null,
            { timeout: 5000 },
          );
          const { height, step } = await page.evaluate(() => ({
            height: document.documentElement.scrollHeight,
            step: Math.floor(innerHeight / 2),
          }));
          for (let top = 0; top < height; top += step) {
            await page.evaluate((y) => {
              scrollTo({ top: y, behavior: "instant" });
              return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            }, top);
            for (const sample of await measure(page)) {
              measured.set(sample.selector, (measured.get(sample.selector) ?? 0) + 1);
              if (sample.ratio < MIN_CONTRAST)
                low.push(`${sample.selector} «${sample.text}»: ${sample.ratio.toFixed(2)}`);
            }
          }
          rendered = await page.evaluate(
            (selectors) =>
              selectors.map((selector) => [
                selector,
                [...document.querySelectorAll(selector)].filter((el) => el.getBoundingClientRect().height > 0).length,
              ]),
            SELECTORS,
          );
        },
        { reducedMotion: "reduce" },
      );
      expect([...new Set(low)]).toEqual([]);
      for (const [selector, count] of rendered as [string, number][]) {
        if (!count) continue;
        const expected = BAR_SELECTORS.includes(selector) ? Math.min(count, 1) : count;
        expect(measured.get(selector) ?? 0, selector).toBeGreaterThanOrEqual(expected);
      }
    });
  }
});
