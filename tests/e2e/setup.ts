import { chromium, type Browser, type Page } from "playwright-core";
import { afterAll } from "vitest";
import { BASE_URL } from "./global-setup";

type Viewport = { width: number; height: number };
type Options = {
  javaScriptEnabled?: boolean;
  reducedMotion?: "reduce" | "no-preference";
  initScript?: string;
  hasTouch?: boolean;
  isMobile?: boolean;
};

let browserPromise: Promise<Browser> | undefined;

function sharedBrowser(): Promise<Browser> {
  browserPromise ??= chromium.launch({ channel: "chrome" });
  return browserPromise;
}

afterAll(async () => {
  if (!browserPromise) return;
  const browser = await browserPromise;
  browserPromise = undefined;
  await browser.close();
});

export async function withPage(
  viewport: Viewport,
  path: string,
  fn: (page: Page) => Promise<void>,
  opts: Options = {},
): Promise<void> {
  const browser = await sharedBrowser();
  const context = await browser.newContext({
    viewport,
    javaScriptEnabled: opts.javaScriptEnabled ?? true,
    reducedMotion: opts.reducedMotion ?? "no-preference",
    hasTouch: opts.hasTouch ?? false,
    isMobile: opts.isMobile ?? false,
  });
  try {
    if (opts.initScript) await context.addInitScript(opts.initScript);
    const page = await context.newPage();
    await page.goto(`${BASE_URL}${path}`);
    await fn(page);
  } finally {
    await context.close();
  }
}

export async function bookSettled(page: Page): Promise<void> {
  await page.evaluate(() =>
    document.fonts.ready.then(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))),
  );
}

export function pageAtLine(page: Page): Promise<{ chapter?: string; opener: boolean }> {
  return page.evaluate(() => {
    const line = innerHeight / 3;
    const pages = [...document.querySelectorAll<HTMLElement>("#book .page")];
    const found = pages.filter((p) => p.getBoundingClientRect().top <= line).at(-1);
    return { chapter: found?.dataset.chapter, opener: Boolean(found?.classList.contains("page--opener")) };
  });
}

export async function waitForChapter(page: Page, chapter: string): Promise<void> {
  await page.waitForFunction(
    (c) => {
      const line = innerHeight / 3;
      const pages = [...document.querySelectorAll<HTMLElement>("#book .page")];
      return pages.filter((p) => p.getBoundingClientRect().top <= line).at(-1)?.dataset.chapter === c;
    },
    chapter,
    { timeout: 5000 },
  );
}

export async function scrollToPage(page: Page, index: number): Promise<void> {
  await page.evaluate((i) => {
    document.querySelectorAll("#book .page")[i].scrollIntoView({ behavior: "instant" });
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, index);
}
