import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const phones = [
  ["390x844", { width: 390, height: 844 }],
  ["360x640", { width: 360, height: 640 }],
] as const;

const sheets = [
  ["заявка", "/#zayavka", "zayavka"],
  ["анкета", "/psihologiya/#vstrecha", "vstrecha"],
] as const;

describe.each(phones)("окно формы на %s", (_name, viewport) => {
  it.each(sheets)("%s: кнопка отправки видна сразу, согласие прокручивается над ней", async (_form, path, id) => {
    await withPage(viewport, path, async (page) => {
      await page.waitForSelector(`dialog#${id}[open]`, { timeout: 10000 });
      await page.waitForTimeout(400);
      const result = await page.evaluate((dialogId) => {
        const dialog = document.getElementById(dialogId)!;
        const submit = dialog.querySelector<HTMLElement>('.form button[type="submit"]')!;
        const consent = dialog.querySelector<HTMLInputElement>('input[name="consent"]')!;
        const hits = (el: Element) => {
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return Boolean(hit && el.contains(hit));
        };
        const r = submit.getBoundingClientRect();
        const submitInside = r.top >= 0 && r.bottom <= innerHeight && hits(submit);
        consent.scrollIntoView({ block: "center" });
        return { submitInside, consentReachable: hits(consent), submitAfterScroll: hits(submit) };
      }, id);
      expect(result).toEqual({ submitInside: true, consentReachable: true, submitAfterScroll: true });
    });
  });
});

describe.each(phones)("кнопка «Закрыть» окна формы на %s", (_name, viewport) => {
  it.each(sheets)("%s: область касания не меньше 44×44, граница видна", async (_form, path, id) => {
    await withPage(viewport, path, async (page) => {
      await page.waitForSelector(`dialog#${id}[open]`, { timeout: 10000 });
      const close = await page.evaluate((dialogId) => {
        const button = document.querySelector<HTMLElement>(`#${dialogId} .sheet__close`)!;
        const box = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        return { width: box.width, height: box.height, borderWidth: parseFloat(style.borderTopWidth), borderStyle: style.borderTopStyle };
      }, id);
      expect(close.width).toBeGreaterThanOrEqual(44);
      expect(close.height).toBeGreaterThanOrEqual(44);
      expect(close.borderWidth).toBeGreaterThanOrEqual(1);
      expect(close.borderStyle).toBe("solid");
    });
  });
});
