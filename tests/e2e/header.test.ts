import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { bookSettled, openBook, waitForChapter, withPage } from "./setup";

const phones = [
  ["390x844", { width: 390, height: 844 }],
  ["360x640", { width: 360, height: 640 }],
] as const;

const paths = ["/", ...chapters.map((c) => c.href)];

const writeLink = (page: Page) => page.getByRole("link", { name: "Написать" }).first();

describe.each(phones)("шапка на телефоне %s", (_name, viewport) => {
  const menuButton = (page: Page) => page.locator("header .bar__chapter");

  it.each(paths)("на %s шапка в одну строку не выше 56 px, кнопка главы и «Написать» в экране", async (path) => {
    await withPage(viewport, path, async (page) => {
      await bookSettled(page);
      const problems = await page.evaluate(() => {
        const found: string[] = [];
        const bar = document.querySelector<HTMLElement>("header.bar")!;
        if (bar.getBoundingClientRect().height > 56) found.push(`высота шапки ${bar.getBoundingClientRect().height}`);
        const items = [
          bar.querySelector<HTMLElement>(".bar__brand")!,
          bar.querySelector<HTMLElement>(".bar__chapter")!,
          bar.querySelector<HTMLElement>(".bar__write")!,
        ];
        for (const el of items) {
          const r = el.getBoundingClientRect();
          const name = el.textContent?.trim();
          if (r.left < 0 || r.right > innerWidth) found.push(`${name}: ${Math.round(r.left)}..${Math.round(r.right)}`);
          if (r.height < 44) found.push(`${name}: высота ${r.height}`);
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!hit || !el.contains(hit)) found.push(`${name}: не видна`);
        }
        return found;
      });
      expect(problems).toEqual([]);
    });
  });

  it("кнопка раскрывает список глав с названиями и «Оглавлением», Escape закрывает", async () => {
    await withPage(viewport, "/", async (page) => {
      await bookSettled(page);
      const button = menuButton(page);
      expect(await button.getAttribute("aria-expanded")).toBe("false");
      expect(await page.locator("header .chapters").isVisible()).toBe(false);
      await button.click();
      expect(await button.getAttribute("aria-expanded")).toBe("true");
      const titles = await page.locator("header .chapters a").evaluateAll((links) =>
        links.map((a) => ({ text: a.textContent?.replace(/\s+/g, " ").trim(), visible: (a as HTMLElement).offsetHeight >= 44 })),
      );
      expect(titles.map((t) => t.text)).toEqual(["Оглавление", ...chapters.map((c) => `${String(c.n).padStart(2, "0")} ${c.title}`)]);
      expect(titles.every((t) => t.visible)).toBe(true);
      await page.keyboard.press("Escape");
      expect(await button.getAttribute("aria-expanded")).toBe("false");
      expect(await page.locator("header .chapters").isVisible()).toBe(false);
    });
  });

  it("клик вне шапки закрывает список, выбор главы закрывает и переходит к ней", async () => {
    await withPage(viewport, "/", async (page) => {
      await bookSettled(page);
      const button = menuButton(page);
      await button.click();
      await page.mouse.click(viewport.width / 2, viewport.height - 20);
      expect(await button.getAttribute("aria-expanded")).toBe("false");
      await button.click();
      await page.locator("header .chapters a[data-go='psihologiya']").click();
      expect(await button.getAttribute("aria-expanded")).toBe("false");
      await waitForChapter(page, "psihologiya");
      expect((await button.textContent())?.trim()).toBe("03 Психология");
    });
  });
});

describe("список глав на низком горизонтальном телефоне", () => {
  it("667x375: последняя глава прокручивается, нажимается и открывается", async () => {
    await withPage({ width: 667, height: 375 }, "/", async (page) => {
      await bookSettled(page);
      await page.locator("header .bar__chapter").click();
      const menu = await page.locator("header .chapters").evaluate((el) => ({
        bottom: el.getBoundingClientRect().bottom,
        vh: innerHeight,
        scrolls: el.scrollHeight > el.clientHeight,
        overflowY: getComputedStyle(el).overflowY,
      }));
      expect(menu.bottom).toBeLessThanOrEqual(menu.vh);
      expect(menu.overflowY).toBe("auto");
      const last = page.locator("header .chapters a[data-go='zametki']");
      await last.scrollIntoViewIfNeeded();
      await last.click();
      await waitForChapter(page, "zametki");
      expect(await page.locator("header .bar__chapter").getAttribute("aria-expanded")).toBe("false");
      expect((await page.locator("header .bar__chapter").textContent())?.trim()).toBe("04 Заметки");
    });
  });
});

describe.each([
  ["1440x900", { width: 1440, height: 900 }],
  ["390x844", { width: 390, height: 844 }],
])("«Написать» в шапке на %s", (_name, viewport) => {
  it("выделена акцентным цветом и контуром", async () => {
    await withPage(viewport, "/", async (page) => {
      const style = await writeLink(page).evaluate((el) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--accent)";
        el.parentElement!.append(probe);
        const accent = getComputedStyle(probe).color;
        probe.remove();
        const s = getComputedStyle(el);
        return { accent, color: s.color, border: s.borderTopColor, width: parseFloat(s.borderTopWidth) };
      });
      expect(style.color).toBe(style.accent);
      expect(style.border).toBe(style.accent);
      expect(style.width).toBeGreaterThanOrEqual(1);
    });
  });
});

describe("«Написать» в шапке открывает форму по текущей главе", () => {
  const openedDialog = (page: Page) => page.evaluate(() => document.querySelector("dialog[open]")?.id ?? null);

  it("на главе «Психология» открывает форму встречи", async () => {
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await bookSettled(page);
      await openBook(page);
      await page.evaluate(() =>
        document.querySelector('#book .page[data-chapter="psihologiya"]')!.scrollIntoView({ behavior: "instant" }),
      );
      await waitForChapter(page, "psihologiya");
      await writeLink(page).click();
      await page.waitForSelector("dialog[open]");
      expect(await openedDialog(page)).toBe("vstrecha");
    });
  });

  it("на остальных главах открывает общую заявку, после ухода с «Психологии» тоже", async () => {
    await withPage({ width: 1440, height: 900 }, "/", async (page) => {
      await bookSettled(page);
      await openBook(page);
      await page.evaluate(() =>
        document.querySelector('#book .page[data-chapter="psihologiya"]')!.scrollIntoView({ behavior: "instant" }),
      );
      await waitForChapter(page, "psihologiya");
      await page.evaluate(() =>
        document.querySelector('#book .page[data-chapter="razrabotka"]')!.scrollIntoView({ behavior: "instant" }),
      );
      await waitForChapter(page, "razrabotka");
      await writeLink(page).click();
      await page.waitForSelector("dialog[open]");
      expect(await openedDialog(page)).toBe("zayavka");
    });
  });

  it("на странице заметки ведёт на общую заявку", async () => {
    await withPage({ width: 1440, height: 900 }, "/zametki/outbox-dvoynye-spisaniya/", async (page) => {
      expect(await writeLink(page).getAttribute("href")).toBe("/obo-mne/#zayavka");
    });
  });
});
