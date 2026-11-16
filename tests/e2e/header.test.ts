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

describe.each(phones)("полоса глав на телефоне %s", (_name, viewport) => {
  it.each(paths)("на %s все пункты и «Написать» видны в пределах экрана", async (path) => {
    await withPage(viewport, path, async (page) => {
      await bookSettled(page);
      const problems = await page.evaluate(() => {
        const readingPosition = scrollY;
        scrollTo({ top: 0, behavior: "instant" });
        const nav = document.querySelector<HTMLElement>(".chapters")!;
        const write = [...document.querySelectorAll<HTMLElement>("header a")].find((a) => a.textContent?.trim() === "Написать")!;
        const items = [...nav.querySelectorAll<HTMLElement>("a"), write];
        const found: string[] = [];
        if (nav.scrollWidth > nav.clientWidth) found.push(`прокрутка полосы ${nav.scrollWidth} > ${nav.clientWidth}`);
        for (const el of items) {
          const r = el.getBoundingClientRect();
          const name = el.textContent?.trim();
          if (r.left < 0 || r.right > innerWidth) found.push(`${name}: ${Math.round(r.left)}..${Math.round(r.right)}`);
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (!hit || !el.contains(hit)) found.push(`${name}: не видна`);
        }
        scrollTo({ top: readingPosition, behavior: "instant" });
        return found;
      });
      expect(problems).toEqual([]);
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
