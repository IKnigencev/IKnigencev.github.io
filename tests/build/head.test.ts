import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { page } from "./helpers";

const html = page("index.html");

describe("head главной", () => {
  it("предзагружает кириллические woff2 Tektur и Onest", () => {
    expect(html).toMatch(/<link rel="preload"[^>]*tektur-cyrillic[^>]*\.woff2/);
    expect(html).toMatch(/<link rel="preload"[^>]*onest-cyrillic[^>]*\.woff2/);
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
