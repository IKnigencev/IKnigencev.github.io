import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { bookSettled, withPage } from "./setup";

const screens = [
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const openingScreens = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
  { width: 844, height: 390 },
];
const lowLandscape = [
  { width: 844, height: 390 },
  { width: 740, height: 360 },
];

const showResumeButtons = (page: Page) =>
  page.evaluate(() => {
    const button = (light = false) => {
      const link = document.createElement("a");
      link.className = light ? "btn btn--light" : "btn";
      link.href = "/resume.pdf";
      link.textContent = "Резюме в PDF";
      return link;
    };
    document.querySelector('#book .page[data-chapter="titul"] .actions')?.prepend(button());
    document.querySelector('#book .page--opener[data-chapter="razrabotka"] .actions > :first-child')?.after(button());
    document.querySelector('#book .page[data-chapter="konec"] .actions')?.append(button(true));
  });

const overflowingPages = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("#book .page")].flatMap((el, index) => {
      const inner = el.querySelector<HTMLElement>(".page__in");
      return inner && inner.scrollHeight > inner.clientHeight + 1 ? [index] : [];
    }),
  );

describe("переполнение страниц книги", () => {
  for (const screen of screens) {
    const label = `${screen.width}x${screen.height}`;

    for (const withResume of [false, true]) {
      it(`ни одна страница не переполнена на ${label}${withResume ? " с кнопкой «Резюме в PDF»" : ""}`, async () => {
        await withPage(screen, "/", async (page) => {
          await bookSettled(page);
          if (withResume) await showResumeButtons(page);
          const overflowing = await overflowingPages(page);
          expect(overflowing, `переполнены страницы ${overflowing.join(", ")} на экране ${label}`).toEqual([]);
        });
      });
    }
  }
});

describe("низкий альбомный экран показывает книгу колонкой", () => {
  for (const screen of lowLandscape) {
    const label = `${screen.width}x${screen.height}`;

    it(`на ${label} обложка целиком видна ниже шапки`, async () => {
      await withPage(screen, "/", async (page) => {
        await page.waitForTimeout(500);
        const box = await page.evaluate(() => ({
          cover: document.querySelector<HTMLElement>("#book .page.cover")!.getBoundingClientRect().toJSON(),
          coverInner: (() => {
            const inner = document.querySelector<HTMLElement>("#book .page.cover .page__in")!;
            return { scroll: inner.scrollHeight, client: inner.clientHeight };
          })(),
          firstWidth: document.querySelector<HTMLElement>("#book .page")!.getBoundingClientRect().width,
          header: document.querySelector<HTMLElement>("header.bar")!.getBoundingClientRect().toJSON(),
          scrollWidth: document.documentElement.scrollWidth,
        }));
        expect(box.cover.top).toBeGreaterThanOrEqual(box.header.bottom);
        expect(box.cover.bottom).toBeLessThanOrEqual(screen.height);
        expect(box.coverInner.scroll).toBeLessThanOrEqual(box.coverInner.client);
        expect(box.firstWidth).toBeGreaterThanOrEqual(320);
        expect(box.scrollWidth).toBeLessThanOrEqual(screen.width);
      });
    });

    for (const { id } of chapters) {
      it(`на ${label} заголовок «${id}» целиком виден ниже шапки`, async () => {
        await withPage(screen, `/${id}/`, async (page) => {
          await page.waitForTimeout(800);
          const box = await page.evaluate((id) => ({
            title: document.querySelector<HTMLElement>(`.page[data-chapter="${id}"] h1`)!.getBoundingClientRect().toJSON(),
            header: document.querySelector<HTMLElement>("header.bar")!.getBoundingClientRect().toJSON(),
            scrollWidth: document.documentElement.scrollWidth,
          }), id);
          expect(box.title.top).toBeGreaterThanOrEqual(Math.max(0, box.header.bottom));
          expect(box.title.bottom).toBeLessThanOrEqual(screen.height);
          expect(box.scrollWidth).toBeLessThanOrEqual(screen.width);
        });
      });
    }
  }
});

describe("раскрытие обложки не даёт горизонтальной прокрутки", () => {
  for (const screen of openingScreens) {
    const label = `${screen.width}x${screen.height}`;

    for (const progress of [0, 0.5, 1]) {
      it(`на ${label} при прогрессе раскрытия ${progress}`, async () => {
        await withPage(screen, "/", async (page) => {
          await bookSettled(page);
          await page.evaluate((p) => {
            const intro = document.querySelector<HTMLElement>(".intro");
            if (!intro) return;
            const stick = intro.querySelector<HTMLElement>(".intro__stick")!;
            scrollTo({ top: p * (intro.offsetHeight - stick.offsetHeight), behavior: "instant" });
          }, progress);
          await page.waitForTimeout(1500);
          const widths = await page.evaluate(() => ({
            scroll: document.documentElement.scrollWidth,
            client: document.documentElement.clientWidth,
          }));
          expect(widths.scroll).toBeLessThanOrEqual(widths.client);
        });
      });
    }
  }
});
