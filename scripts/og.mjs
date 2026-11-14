import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";

const page = fileURLToPath(new URL("./og.html", import.meta.url));
const out = fileURLToPath(new URL("../public/og.png", import.meta.url));

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await tab.goto(`file://${page}`);
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: out, type: "png" });
} finally {
  await browser.close();
}
