import type { Page } from "playwright-core";
import { describe, expect, it } from "vitest";
import { withPage } from "./setup";

type Point = { x: number; y: number };
type Gesture = { from: Point; to: Point; moves?: number; moveGapMs?: number; holdMs?: number };

const phone = { width: 390, height: 844 };
const tablet = { width: 700, height: 900 };
const desktop = { width: 1440, height: 900 };
const touchOptions = { hasTouch: true, isMobile: true };

const ready = (page: Page) => page.waitForSelector("html.book-ready", { timeout: 10000 });

async function openContents(page: Page): Promise<void> {
  await ready(page);
  await page.evaluate(() => {
    const book = (window as any).__book;
    book.turnToPage(3);
    (window as any).__flips = [];
    book.on("flip", (event: { data: number }) => (window as any).__flips.push(event.data));
  });
}

async function swipe(page: Page, { from, to, moves = 1, moveGapMs = 0, holdMs = 0 }: Gesture): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= moves; i++) {
    if (moveGapMs) await pause(moveGapMs);
    const point = { x: from.x + ((to.x - from.x) * i) / moves, y: from.y + ((to.y - from.y) * i) / moves };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
  }
  if (holdMs) await pause(holdMs);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function flipsAfterSettling(page: Page): Promise<number[]> {
  await page.waitForTimeout(2500);
  return page.evaluate(() => (window as any).__flips);
}

describe.each([
  ["телефон", phone],
  ["планшет", tablet],
])("свайп на портрете (%s)", (_name, viewport) => {
  const right = viewport.width - 20;

  it("диагональный свайп вверх с задержкой пальца листает одну страницу", async () => {
    await withPage(viewport, "/", async (page) => {
      await openContents(page);
      await swipe(page, { from: { x: right, y: 500 }, to: { x: right - 100, y: 200 }, holdMs: 350 });
      expect(await flipsAfterSettling(page)).toEqual([4]);
      expect(new URL(page.url()).pathname).toBe("/");
    }, touchOptions);
  });

  it("диагональный свайп от левого края справа налево листает одну страницу", async () => {
    await withPage(viewport, "/", async (page) => {
      await openContents(page);
      await swipe(page, { from: { x: 120, y: 500 }, to: { x: 20, y: 200 }, holdMs: 350 });
      expect(await flipsAfterSettling(page)).toEqual([4]);
    }, touchOptions);
  });

  it("медленный свайп вверх листает вперёд", async () => {
    await withPage(viewport, "/", async (page) => {
      await openContents(page);
      await swipe(page, { from: { x: right - 40, y: 650 }, to: { x: right - 40, y: 350 }, moves: 10, moveGapMs: 40 });
      expect(await flipsAfterSettling(page)).toEqual([4]);
    }, touchOptions);
  });

  it("свайп вниз листает назад", async () => {
    await withPage(viewport, "/", async (page) => {
      await openContents(page);
      await swipe(page, { from: { x: viewport.width / 2, y: 350 }, to: { x: viewport.width / 2, y: 650 }, moves: 3 });
      expect(await flipsAfterSettling(page)).toEqual([2]);
    }, touchOptions);
  });

  it("горизонтальный свайп справа налево листает вперёд", async () => {
    await withPage(viewport, "/", async (page) => {
      await openContents(page);
      await swipe(page, { from: { x: right - 40, y: 500 }, to: { x: right - 240, y: 510 }, moves: 3 });
      expect(await flipsAfterSettling(page)).toEqual([4]);
    }, touchOptions);
  });
});

type Finger = { x: number; y: number; id: number };

async function pinch(page: Page, center: Point, releaseOneByOne: boolean): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const fingers = (spread: number): Finger[] => [
    { x: center.x, y: center.y - spread, id: 1 },
    { x: center.x, y: center.y + spread, id: 2 },
  ];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(20) });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(20 + i * 12) });
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
  if (releaseOneByOne) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [fingers(140)[1]] });
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

describe.each([
  ["360x640", { width: 360, height: 640 }],
  ["телефон", phone],
  ["планшет", tablet],
])("жест двумя пальцами (%s)", (_name, viewport) => {
  it.each([
    ["оба пальца отпущены вместе", false],
    ["пальцы отпущены по очереди", true],
  ])("не листает: %s", async (_case, releaseOneByOne) => {
    await withPage(viewport, "/", async (page) => {
      await openContents(page);
      await pinch(page, { x: viewport.width / 2, y: viewport.height / 2 }, releaseOneByOne);
      expect(await flipsAfterSettling(page)).toEqual([]);
      const x = viewport.width / 2;
      await swipe(page, { from: { x, y: viewport.height * 0.7 }, to: { x, y: viewport.height * 0.35 }, moves: 3 });
      expect(await flipsAfterSettling(page)).toEqual([4]);
    }, touchOptions);
  });
});

describe("подсказка листания", () => {
  it("на устройстве с касанием просит свайпнуть, на десктопе прокрутить", async () => {
    const hint = (page: Page) => page.locator("#hint").evaluate((el) => (el as HTMLElement).innerText.trim());
    await withPage(phone, "/", async (page) => {
      await ready(page);
      expect(await hint(page)).toBe("Листайте свайпом вверх");
    }, touchOptions);
    await withPage(desktop, "/", async (page) => {
      await ready(page);
      expect(await hint(page)).toBe("Прокрутите, чтобы листать");
    });
  });
});

describe("касание ссылки", () => {
  it("касание ссылки главы в оглавлении открывает главу", async () => {
    await withPage(phone, "/", async (page) => {
      await openContents(page);
      await page.waitForTimeout(500);
      const link = page.locator("#book .page").nth(3).locator("a[data-go]").first();
      const chapter = await link.getAttribute("data-go");
      await link.tap();
      await page.waitForFunction((c) => location.pathname === `/${c}/`, chapter, { timeout: 5000 });
    }, touchOptions);
  });
});

describe("мышь на десктопе", () => {
  it.each([10, 50, 150])("клик без перетаскивания в %i px от угла страницы не листает", async (offset) => {
    await withPage(desktop, "/", async (page) => {
      await openContents(page);
      await page.waitForTimeout(1500);
      const box = (await page.locator("#book .page").nth(4).boundingBox())!;
      await page.mouse.move(box.x + box.width - offset, box.y + box.height - offset);
      await page.waitForTimeout(100);
      await page.mouse.down();
      await page.mouse.up();
      expect(await flipsAfterSettling(page)).toEqual([]);
    });
  });

  it("перетаскивание угла страницы листает", async () => {
    await withPage(desktop, "/", async (page) => {
      await openContents(page);
      await page.waitForTimeout(1500);
      const box = (await page.locator("#book .page").nth(4).boundingBox())!;
      await page.mouse.move(box.x + box.width - 15, box.y + box.height - 15);
      await page.mouse.down();
      await page.mouse.move(box.x - box.width + 30, box.y + box.height - 40, { steps: 20 });
      await page.mouse.up();
      expect(await flipsAfterSettling(page)).toEqual([5]);
    });
  });
});

describe("без книги", () => {
  it("после снятия book-on касание и колесо не перехватываются", async () => {
    await withPage(phone, "/", async (page) => {
      await ready(page);
      const prevented = await page.evaluate(() => {
        document.documentElement.classList.remove("book-on");
        const stage = document.querySelector(".stage")!;
        const target = stage.querySelector(".page p") ?? stage;
        const touch = new Touch({ identifier: 1, target, clientX: 100, clientY: 300 });
        const start = new TouchEvent("touchstart", { touches: [touch], changedTouches: [touch], cancelable: true, bubbles: true });
        const wheel = new WheelEvent("wheel", { deltaY: 40, cancelable: true, bubbles: true });
        target.dispatchEvent(start);
        target.dispatchEvent(wheel);
        return { touch: start.defaultPrevented, wheel: wheel.defaultPrevented };
      });
      expect(prevented).toEqual({ touch: false, wheel: false });
    }, touchOptions);
  });
});
