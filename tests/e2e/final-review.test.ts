import type { Page } from "playwright-core";
import { describe, expect, it, vi } from "vitest";
import { withPage } from "./setup";

const desktop = { width: 1440, height: 900 };
const phone = { width: 375, height: 667 };
const shortLandscape = { width: 667, height: 375 };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });
const stubCounter = `window.__calls = []; window.goatcounter = { count: (e) => window.__calls.push(e) };`;
const calls = (page: Page) => page.evaluate(() => (window as any).__calls as { path: string }[]);
const lastIndexOf = (page: Page, chapter: string) =>
  page.evaluate(
    (c) => [...document.querySelectorAll<HTMLElement>("#book .page")].map((el) => el.dataset.chapter).lastIndexOf(c),
    chapter,
  );
const pathIs = (page: Page, path: string) => page.waitForFunction((p) => location.pathname === p, path, { timeout: 5000 });

describe("последний разворот психологии", () => {
  it("«Познакомиться» на последней странице психологии тихо и берёт источник из страницы, даже если адрес другой", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await ready(page);
        const index = await lastIndexOf(page, "psihologiya");
        await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
        await pathIs(page, "/psihologiya/");
        await page.waitForTimeout(1200);
        await page.evaluate(() => history.replaceState(history.state, "", "/razrabotka/"));
        const config = await page.locator("#vstrecha form").evaluate((el) => JSON.parse((el as HTMLElement).dataset.config!));
        const bodies: string[] = [];
        await page.route(config.action, (route) => {
          bodies.push(route.request().postData() ?? "");
          return route.fulfill({ status: 200, body: "" });
        });
        await page.locator(`#book .page[data-chapter="psihologiya"] [data-dialog="meeting"]`).last().evaluate((el) => (el as HTMLElement).click());
        await page.waitForSelector("dialog#vstrecha[open]");
        expect((await calls(page)).map((c) => c.path)).not.toContain("form-open-meeting");
        await page.locator("#vstrecha input[name=name]").fill("А");
        await page.locator("#vstrecha input[name=contact]").fill("б");
        await page.locator("#vstrecha textarea[name=goal]").fill("в");
        await page.locator("#vstrecha input[name=consent]").check();
        await page.locator("#vstrecha button[type=submit]").click();
        await vi.waitUntil(() => bodies.length > 0, { timeout: 5000 });
        const source = new URLSearchParams(bodies[0]).get(config.fields.source);
        expect(source).toBe("/psihologiya/");
      },
      { initScript: stubCounter },
    );
  });

  it("после поворота адрес и подпись остаются у главы видимой страницы", async () => {
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      const index = await lastIndexOf(page, "psihologiya");
      await page.evaluate((i) => (window as any).__book.turnToPage(i), index);
      await pathIs(page, "/psihologiya/");
      await page.setViewportSize(phone);
      await page.waitForTimeout(1000);
      expect(new URL(page.url()).pathname).toBe("/psihologiya/");
      expect(await page.locator("#label").textContent()).toContain("Психология");
    });
  });
});

describe("сбой книги", () => {
  it("если PageFlip падает, показывается колоночный вид и записывается book-fallback", async () => {
    await withPage(
      desktop,
      "/",
      async (page) => {
        await page.waitForFunction(() => !document.documentElement.classList.contains("book-on"), null, { timeout: 2000 });
        expect(await page.evaluate(() => document.documentElement.classList.contains("book-ready"))).toBe(false);
        const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
        expect(overflow).not.toBe("hidden");
        expect(await page.locator("#book .page").last().isVisible()).toBe(true);
        const pending = await page.evaluate(() => (window as any).__calls.map((c: any) => c.path));
        expect(pending).toContain("book-fallback");
      },
      {
        initScript: `${stubCounter}
          const original = Element.prototype.insertAdjacentHTML;
          Element.prototype.insertAdjacentHTML = function (...args) {
            if (this.id === "book") throw new Error("сбой книги");
            return original.apply(this, args);
          };`,
      },
    );
  });
});

describe("вход без книги", () => {
  it("на 667x375 /psihologiya/ открывает главу, а не обложку", async () => {
    await withPage(shortLandscape, "/psihologiya/", async (page) => {
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => document.documentElement.classList.contains("book-on"))).toBe(false);
      const inView = await page.evaluate(() => {
        const h1 = document.querySelector<HTMLElement>('.page[data-chapter="psihologiya"] h1');
        const rect = h1!.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < innerHeight;
      });
      expect(inView).toBe(true);
    });
  });
});

describe("оглавление и диалог", () => {
  it("адрес #oglavlenie сохраняется после открытия и закрытия диалога", async () => {
    await withPage(desktop, "/#oglavlenie", async (page) => {
      await ready(page);
      await page.getByRole("link", { name: "Написать" }).click();
      await page.waitForSelector("dialog#zayavka[open]");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await page.waitForFunction(() => location.hash !== "#zayavka", null, { timeout: 3000 });
      expect(new URL(page.url()).pathname + new URL(page.url()).hash).toBe("/#oglavlenie");
    });
  });
});
