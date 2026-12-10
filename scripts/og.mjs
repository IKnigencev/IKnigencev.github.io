import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const page = fileURLToPath(new URL("./og.html", import.meta.url));
const publicDir = fileURLToPath(new URL("../public", import.meta.url));
const chaptersModule = pathToFileURL(fileURLToPath(new URL("../src/data/chapters.ts", import.meta.url))).href;
const { chapters } = await import(chaptersModule);

const LINE = "Иван Книженцев · Ruby & Go";
const cards = [
  { file: "og.png", kicker: "Иван", title: "Книженцев", line: "Senior Backend · Ruby & Go" },
  ...chapters.map((c) => ({ file: `og/${c.id}.png`, kicker: `Глава ${c.n}`, title: c.title, line: LINE })),
  { file: "og/obo-mne.png", kicker: "Контакты", title: "Обо мне", line: LINE },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const card of cards) {
    const params = new URLSearchParams({ kicker: card.kicker, title: card.title, line: card.line });
    await tab.goto(`${pathToFileURL(page).href}?${params}`);
    await tab.evaluate(() => document.fonts.ready);
    const out = join(publicDir, card.file);
    mkdirSync(dirname(out), { recursive: true });
    await tab.screenshot({ path: out, type: "png" });
    console.log(out);
  }
} finally {
  await browser.close();
}
