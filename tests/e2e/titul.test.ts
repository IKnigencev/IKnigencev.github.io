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

describe("кнопки титула", () => {
  for (const screen of screens) {
    it(`«Позвать в проект» и «Познакомиться» открывают формы и не скрываются на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await openBook(page);
        const result = await page.evaluate(() => {
          const actions = document.querySelector<HTMLElement>('.page[data-chapter="titul"] .actions')!;
          const buttons = [...actions.querySelectorAll<HTMLElement>("button.btn")];
          return {
            hasFit: actions.hasAttribute("data-fit"),
            buttons: buttons.map((b) => ({
              text: b.textContent?.trim(),
              dialog: b.dataset.dialog,
              topic: b.dataset.topic,
              track: Boolean(b.dataset.track),
              violet: b.classList.contains("btn--violet"),
              light: b.classList.contains("btn--light"),
              shown: b.getBoundingClientRect().height >= 44,
            })),
          };
        });
        expect(result.hasFit).toBe(false);
        expect(result.buttons).toEqual([
          { text: "Позвать в проект", dialog: "request", topic: "razrabotka", track: true, violet: true, light: false, shown: true },
          { text: "Познакомиться", dialog: "meeting", topic: undefined, track: true, violet: false, light: true, shown: true },
        ]);
        const links = await page.locator('.page[data-chapter="titul"] .contact-links a').evaluateAll((as) =>
          as.map((a) => (a as HTMLElement).dataset.track),
        );
        expect(links).toEqual(["tg-click-home", "email-click-home"]);
      });
    });
  }
});

describe("кнопки титула в момент раскрытия книги", () => {
  for (const screen of [...screens, { width: 1024, height: 768 }]) {
    it(`обе кнопки целиком в окне на ${screen.width}x${screen.height}`, async () => {
      await withPage(screen, "/", async (page) => {
        await bookSettled(page);
        await openBook(page);
        const boxes = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('.page[data-chapter="titul"] .actions button.btn')].map((b) => {
            const r = b.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, vw: innerWidth, vh: innerHeight };
          }),
        );
        expect(boxes).toHaveLength(2);
        for (const b of boxes) {
          expect(b.top).toBeGreaterThanOrEqual(0);
          expect(b.bottom).toBeLessThanOrEqual(b.vh);
          expect(b.left).toBeGreaterThanOrEqual(0);
          expect(b.right).toBeLessThanOrEqual(b.vw);
        }
      });
    });
  }
});
