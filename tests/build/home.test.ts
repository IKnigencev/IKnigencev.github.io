import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { coverQuestions } from "../../src/data/cover-questions";
import { DEFAULT_QUESTION } from "../../src/lib/cover";
import { FRESH_MIN, published } from "../../src/lib/notes";
import { notesFromDisk, page, showDrafts } from "./helpers";

const html = page("index.html");

describe("home page", () => {
  it("renders the default cover question and the positioning line", () => {
    expect(html).toContain(DEFAULT_QUESTION.text);
    expect(html).toContain("Senior Backend · Ruby &amp; Go");
  });

  it("ships every cover question with its weight for the client script", () => {
    for (const q of coverQuestions) {
      expect(html).toContain(q.text);
      expect(html).toContain(`"weight":${q.weight}`);
    }
  });

  it("lists all chapters in the table of contents", () => {
    for (const c of chapters) expect(html).toContain(c.title);
    expect(html).toContain('id="oglavlenie"');
  });

  it("offers the four routes", () => {
    expect(html).toContain("Вы здесь, чтобы");
    for (const href of ["/razrabotka/", "/razrabotka/#ai", "/psihologiya/", "/zametki/"]) {
      expect(html).toMatch(new RegExp(`data-track="route-[a-z]+"[^>]*href="${href}"|href="${href}"[^>]*data-track="route-`));
    }
  });

  it("describes the person in JSON-LD", () => {
    expect(html).toMatch(/"@type":"Person"/);
    expect(html).toContain('"@id":"https://iknigencev.github.io/#person"');
  });

  it("shows fresh chapters only when enough notes are published", () => {
    const enough = published(notesFromDisk(), showDrafts).length >= FRESH_MIN;
    expect(html.includes("data-fresh")).toBe(enough);
  });
});
