import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { page } from "./helpers";

const html = page("index.html");

describe("head главной", () => {
  it("предзагружает три нужных начертания: Tektur для обложки, Onest кириллицей для набора", () => {
    expect(html).toMatch(/<link rel="preload"[^>]*tektur-cyrillic[^>]*\.woff2/);
    expect(html).toMatch(/<link rel="preload"[^>]*tektur-latin[^>]*\.woff2/);
    expect(html).toMatch(/<link rel="preload"[^>]*onest-cyrillic[^>]*\.woff2/);
    expect(html).not.toMatch(/<link rel="preload"[^>]*onest-latin/);
  });

  it("задаёт единственный theme-color #0c1210", () => {
    expect(html.match(/<meta name="theme-color"/g)).toHaveLength(1);
    expect(html).toContain('<meta name="theme-color" content="#0c1210"');
  });

  it("не содержит старых шрифтов в HTML и CSS", () => {
    const cssFiles = readdirSync("dist/_astro").filter((f) => f.endsWith(".css"));
    expect(cssFiles.length).toBeGreaterThan(0);
    const css = cssFiles.map((f) => readFileSync(`dist/_astro/${f}`, "utf8")).join("\n");
    expect(`${html}\n${css}`).not.toMatch(/literata|golos/i);
  });
});

describe("og-превью по разделам", () => {
  const routes: Array<[string, string]> = [
    ["index.html", "/og.png"],
    ["razrabotka/index.html", "/og/razrabotka.png"],
    ["proekty/index.html", "/og/proekty.png"],
    ["psihologiya/index.html", "/og/psihologiya.png"],
    ["zametki/index.html", "/og/zametki.png"],
    ["obo-mne/index.html", "/og/obo-mne.png"],
  ];

  it("каждый раздел ссылается на свою картинку, и она собрана", () => {
    for (const [route, image] of routes) {
      expect(page(route)).toContain(`property="og:image" content="https://iknigencev.github.io${image}"`);
      expect(existsSync(join("dist", image))).toBe(true);
    }
  });

  it("заметка наследует картинку раздела «Заметки»", () => {
    const note = readdirSync("dist/zametki").filter((d) => d !== "index.html").map((d) => page(join("zametki", d, "index.html")));
    expect(note.length).toBeGreaterThan(0);
    for (const html of note) {
      expect(html).toContain('property="og:image" content="https://iknigencev.github.io/og/zametki.png"');
      expect(html).toContain('property="og:type" content="article"');
    }
  });
});
