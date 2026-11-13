import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { published } from "../../src/lib/notes";
import { notesFromDisk, page, showDrafts } from "./helpers";

describe.skipIf(showDrafts)("notes pages without drafts", () => {
  it("does not build a page for a draft", () => {
    expect(existsSync("dist/zametki/example-draft/index.html")).toBe(false);
  });

  it("keeps drafts out of RSS", () => {
    expect(existsSync("dist/rss.xml")).toBe(true);
    expect(page("rss.xml")).not.toContain("Пример черновика");
  });

  it("keeps drafts out of the sitemap", () => {
    expect(page("sitemap-0.xml")).not.toContain("example-draft");
  });

  it("shows the empty-state line only while nothing is published", () => {
    const emptyState = page("zametki/index.html").includes("Первые главы пишутся");
    expect(emptyState).toBe(published(notesFromDisk()).length === 0);
  });
});
