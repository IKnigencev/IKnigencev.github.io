import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

type Rules = {
  forbidden: string[];
  patterns: string[];
  maxCount: Record<string, number>;
  required: Record<string, string[]>;
};

const SCOPE_SEPARATOR = "::";
const publish = process.env.PUBLISH === "1";

function loadRules(): Rules | null {
  if (process.env.CONTENT_GUARD) return JSON.parse(process.env.CONTENT_GUARD);
  if (existsSync("content-guard.local.json")) return JSON.parse(readFileSync("content-guard.local.json", "utf8"));
  return null;
}

const rules = loadRules();

const toText = (html: string) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");

function htmlFiles(dir = "dist"): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? htmlFiles(join(dir, e.name)) : /\.(html|xml)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
}

function scopedText(html: string, scope: string): string {
  const attr = scope.replace(/^\[|\]$/g, "");
  const blocks = html.match(new RegExp(`<section[^>]*\\b${attr}\\b[^>]*>[\\s\\S]*?</section>`, "gi")) ?? [];
  return blocks.map(toText).join(" ");
}

type Doc = { path: string; text: string; html?: string };

const searchable = (d: Doc) => `${d.text} ${d.html ?? ""}`;
const isPage = (d: Doc) => d.path.endsWith(".html");

function documents(): Doc[] {
  const docs: Doc[] = htmlFiles().map((file) => {
    const html = readFileSync(file, "utf8");
    return { path: relative("dist", file), text: toText(html), html };
  });
  if (existsSync("dist/resume.pdf")) {
    const text = execFileSync("pdftotext", ["dist/resume.pdf", "-"], { encoding: "utf8" });
    const info = execFileSync("pdfinfo", ["dist/resume.pdf"], { encoding: "utf8" });
    docs.push({ path: "resume.pdf", text: `${text} ${info}`.replace(/\s+/g, " ") });
  }
  return docs;
}

function violations(r: Rules, docs: Doc[] = documents()): string[] {
  const found: string[] = [];
  r.forbidden.forEach((word, i) => {
    for (const d of docs) if (searchable(d).includes(word)) found.push(`forbidden #${i} in ${d.path}`);
  });
  r.patterns.forEach((pattern, i) => {
    const [scope, regex] = pattern.includes(SCOPE_SEPARATOR) ? pattern.split(SCOPE_SEPARATOR) : [null, pattern];
    for (const d of docs) {
      const text = scope ? (d.html ? scopedText(d.html, scope) : "") : searchable(d);
      if (new RegExp(regex).test(text)) found.push(`pattern #${i} in ${d.path}`);
    }
  });
  Object.entries(r.maxCount).forEach(([word, max], i) => {
    for (const d of docs.filter(isPage)) {
      if (d.text.split(word).length - 1 > max) found.push(`maxCount #${i} in ${d.path}`);
    }
  });
  Object.entries(r.required).forEach(([file, words], i) => {
    const doc = docs.find((d) => d.path === file);
    words.forEach((word, j) => {
      if (!doc?.text.includes(word)) found.push(`required #${i}.${j} in ${file}`);
    });
  });
  return found;
}

describe("content guard", () => {
  it("finds forbidden words in attributes, JSON-LD and RSS", () => {
    const html = '<meta content="ЗАПРЕТ-1"><script type="application/ld+json">{"x":"ЗАПРЕТ-2"}</script><p>ok</p>';
    const docs: Doc[] = [
      { path: "a.html", text: toText(html), html },
      { path: "rss.xml", text: toText("<title>ЗАПРЕТ-3</title>"), html: "<title>ЗАПРЕТ-3</title>" },
    ];
    const found = violations({ forbidden: ["ЗАПРЕТ-1", "ЗАПРЕТ-2", "ЗАПРЕТ-3"], patterns: [], maxCount: {}, required: {} }, docs);
    expect(found).toEqual(["forbidden #0 in a.html", "forbidden #1 in a.html", "forbidden #2 in rss.xml"]);
  });

  it("counts maxCount per page, not across the site", () => {
    const doc = (path: string, html: string): Doc => ({ path, text: toText(html), html });
    const docs = [doc("a.html", "<p>слово</p>"), doc("b.html", "<p>слово</p>"), doc("c.html", "<p>слово слово</p>")];
    const found = violations({ forbidden: [], patterns: [], maxCount: { слово: 1 }, required: {} }, docs);
    expect(found).toEqual(["maxCount #0 in c.html"]);
  });

  it.runIf(publish && !rules)("has rules when publishing", () => {
    expect.fail("CONTENT_GUARD or content-guard.local.json is required with PUBLISH=1");
  });

  it.runIf(Boolean(rules))("finds nothing forbidden on the built site", () => {
    const found = violations(rules!);
    expect(found, found.join("\n")).toEqual([]);
  });
});
