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
