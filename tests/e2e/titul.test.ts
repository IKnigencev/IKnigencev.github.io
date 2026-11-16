import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { contacts } from "../../src/data/contacts";
import { bookSettled, openBook, withPage } from "./setup";

const screens = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
];

describe("титул с оглавлением", () => {
  for (const screen of screens) {
    it(`содержимое титула внутри .page__in, имя и главы видны на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await openBook(page);
        const result = await page.evaluate(() => {
          const titul = document.querySelector<HTMLElement>('.page[data-chapter="titul"]')!;
          const inner = titul.querySelector<HTMLElement>(".page__in")!;
          const limit = inner.getBoundingClientRect().bottom + 1;
          const visible = (el: Element) => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
          };
          return {
            lowest: Math.max(...[...inner.children].filter(visible).map((el) => el.getBoundingClientRect().bottom)),
            limit,
            nameVisible: visible(titul.querySelector("h2")!),
            titles: [...titul.querySelectorAll(".toc--titul .t")].filter(visible).map((el) => el.textContent),
          };
        });
        expect(result.lowest).toBeLessThanOrEqual(result.limit);
        expect(result.nameVisible).toBe(true);
        expect(result.titles).toEqual(chapters.map((c) => c.title));
      });
    });
  }
});

describe("адреса на титуле", () => {
  for (const screen of screens) {
    it(`ник Telegram и email видны ссылками под кнопками на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await openBook(page);
        const result = await page.evaluate(() => {
          const titul = document.querySelector<HTMLElement>('.page[data-chapter="titul"]')!;
          const inner = titul.querySelector<HTMLElement>(".page__in")!;
          const row = titul.querySelector<HTMLElement>(".contact-links");
          const actions = titul.querySelector<HTMLElement>(".actions")!;
          const box = row?.getBoundingClientRect();
          return {
            links: [...(row?.querySelectorAll("a") ?? [])].map((a) => ({ text: a.textContent?.trim(), href: a.getAttribute("href") })),
            follows: row?.previousElementSibling === actions,
            below: box ? box.top >= actions.getBoundingClientRect().bottom - 1 : false,
            inside: box ? box.bottom <= inner.getBoundingClientRect().bottom + 1 : false,
          };
        });
        expect(result.links).toEqual([
          { text: contacts.telegram, href: contacts.telegramUrl },
          { text: contacts.email, href: `mailto:${contacts.email}` },
        ]);
        expect(result).toMatchObject({ follows: true, below: true, inside: true });
      });
    });
  }
});
