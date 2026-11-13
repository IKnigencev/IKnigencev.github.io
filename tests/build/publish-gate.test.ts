import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { forms } from "../../src/data/forms";
import { published } from "../../src/lib/notes";
import { notesFromDisk } from "./helpers";

describe.runIf(process.env.PUBLISH === "1")("publish gate", () => {
  it("has real Google Forms settings", () => {
    expect(JSON.stringify(forms)).not.toContain("PLACEHOLDER");
    for (const cfg of [forms.request, forms.meeting]) {
      expect(cfg.action).toMatch(/\/formResponse$/);
      for (const entry of Object.values(cfg.fields)) expect(entry).toMatch(/^entry\.\d+$/);
    }
    expect(forms.calendarUrl).toMatch(/^https:\/\/calendar\.(app\.google|google\.com)\//);
  });

  it("ships the resume", () => {
    expect(existsSync("dist/resume.pdf")).toBe(true);
  });

  it("has at least three published notes including development", () => {
    const notes = published(notesFromDisk());
    expect(notes.length).toBeGreaterThanOrEqual(3);
    expect(notes.some((n) => n.rubric === "razrabotka")).toBe(true);
  });

  it("is not built with drafts", () => {
    expect(process.env.SHOW_DRAFTS).toBeUndefined();
  });
});
