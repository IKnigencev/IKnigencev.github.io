import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 375, height: 667 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const label = (page: Page) => page.evaluate(() => document.getElementById("label")?.textContent ?? "");
const openIds = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.id));

describe("формы в диалогах", () => {
  it("«Обсудить проект» открывает заявку с темой razrabotka и не листает книгу при вводе", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      const opener = page.locator('#book [data-dialog="request"][data-topic="razrabotka"]').first();
      await opener.evaluate((el) => el.setAttribute("data-test-opener", ""));
      const before = await label(page);
      await opener.evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      expect(await page.locator("#zayavka select[name=topic]").inputValue()).toBe("razrabotka");
      expect(new URL(page.url()).hash).toBe("#zayavka");

      const textarea = page.locator("#zayavka textarea[name=message]");
      await textarea.focus();
      await page.keyboard.type("а б");
      await page.keyboard.press("ArrowLeft");
      expect(await textarea.inputValue()).toBe("а б");
      await page.mouse.move(720, 450);
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(1300);
      expect(await label(page)).toBe(before);

      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await page.waitForFunction(() => document.activeElement?.hasAttribute("data-test-opener"), null, { timeout: 3000 });
      expect(new URL(page.url()).hash).toBe("");
    });
  });

  it("тема кнопки попадает в поле темы", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      await page.locator('#book [data-dialog="request"][data-topic="ai"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      expect(await page.locator("#zayavka select[name=topic]").inputValue()).toBe("ai");
    });
  });

  it("клавиши книги не работают, пока открыт диалог, даже при фокусе вне него", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      const before = await label(page);
      await page.evaluate(() => {
        const dialog = document.getElementById("zayavka") as HTMLDialogElement;
        dialog.show();
        (document.activeElement as HTMLElement | null)?.blur();
      });
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("PageDown");
      await page.waitForTimeout(1300);
      expect(await label(page)).toBe(before);
    });
  });

  it("клик по фону и кнопка «Закрыть» закрывают диалог", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      await page.locator('#book [data-dialog="request"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      await page.mouse.click(10, 10);
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await page.locator('#book [data-dialog="request"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      await page.getByRole("button", { name: "Закрыть" }).click();
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    });
  });

  it("выделение текста с выходом на фон не закрывает диалог", async () => {
    await withPage(desktop, "/razrabotka/#zayavka", async (page) => {
      await ready(page);
      await page.waitForSelector("dialog#zayavka[open]");
      const box = (await page.locator("#zayavka textarea[name=message]").boundingBox())!;
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.down();
      await page.mouse.move(10, 10, { steps: 5 });
      await page.mouse.up();
      await page.waitForTimeout(200);
      expect(await openIds(page)).toEqual(["zayavka"]);
    });
  });

  it("после закрытия диалога, открытого по хешу, фокус не остаётся на body", async () => {
    await withPage(desktop, "/razrabotka/#zayavka", async (page) => {
      await ready(page);
      await page.waitForSelector("dialog#zayavka[open]");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await page.waitForFunction(() => document.activeElement?.id === "book", null, { timeout: 3000 });
    });
  });

  it("«Написать» в полосе глав открывает заявку", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      await page.getByRole("link", { name: "Написать" }).click();
      await page.waitForSelector("dialog#zayavka[open]");
      expect(new URL(page.url()).pathname).toBe("/");
    });
  });

  it("/psihologiya/#vstrecha открывает анкету сразу и сохраняет хеш", async () => {
    await withPage(desktop, "/psihologiya/#vstrecha", async (page) => {
      await ready(page);
      await page.waitForSelector("dialog#vstrecha[open]");
      expect(await openIds(page)).toEqual(["vstrecha"]);
      expect(new URL(page.url()).hash).toBe("#vstrecha");
      expect(new URL(page.url()).pathname).toBe("/psihologiya/");
    });
  });

  it("/obo-mne/#zayavka и /razrabotka/#zayavka открывают заявку", async () => {
    for (const path of ["/obo-mne/#zayavka", "/razrabotka/#zayavka"]) {
      await withPage(desktop, path, async (page) => {
        await ready(page);
        await page.waitForSelector("dialog#zayavka[open]");
        expect(new URL(page.url()).pathname).toBe(path.replace("#zayavka", ""));
      });
    }
  });

  it("на 375×667 диалог помещается по ширине, а страница не прокручивается", async () => {
    await withPage(phone, "/razrabotka/#zayavka", async (page) => {
      await ready(page);
      await page.waitForSelector("dialog#zayavka[open]");
      const metrics = await page.evaluate(() => {
        const dialog = document.getElementById("zayavka")!.getBoundingClientRect();
        return {
          right: dialog.right,
          left: dialog.left,
          bottom: dialog.bottom,
          scrollWidth: document.documentElement.scrollWidth,
          scrollY: scrollY,
        };
      });
      expect(metrics.left).toBeGreaterThanOrEqual(0);
      expect(metrics.right).toBeLessThanOrEqual(375);
      expect(metrics.bottom).toBeLessThanOrEqual(667);
      expect(metrics.scrollWidth).toBeLessThanOrEqual(375);
      await page.mouse.move(180, 300);
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(200);
      expect(await page.evaluate(() => scrollY)).toBe(0);
    });
  });
});

describe("одна форма заявки для двух кнопок", () => {
  it("«Настроить агентов» открывает форму с темой «AI-агенты» и своим заголовком", async () => {
    await withPage(desktop, "/razrabotka/", async (page) => {
      await ready(page);
      const heading = page.locator("#zayavka h2");
      const messageHint = page.locator("#zayavka-forma-message-hint");
      await page.locator('#book [data-dialog="request"][data-topic="razrabotka"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      const requestTitle = await heading.textContent();
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));

      await page.locator('#book [data-dialog="request"][data-topic="ai"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      expect(await page.locator("#zayavka select[name=topic]").inputValue()).toBe("ai");
      const agentsTitle = await heading.textContent();
      expect(agentsTitle).not.toBe(requestTitle);
      expect(agentsTitle).toContain("агент");
      expect(await messageHint.textContent()).toContain("хотим агентов для ревью");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));

      await page.locator('#book [data-dialog="request"][data-topic="razrabotka"]').first().evaluate((el) => (el as HTMLElement).click());
      await page.waitForSelector("dialog#zayavka[open]");
      expect(await heading.textContent()).toBe(requestTitle);
      expect(await page.locator("#zayavka").getAttribute("aria-label")).toBe("Проект, работа или вопрос");
      expect(await messageHint.textContent()).toContain("вакансия Senior Ruby");
    });
  });
});
