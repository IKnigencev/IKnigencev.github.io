import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { published } from "../../src/lib/notes";
import { notesFromDisk } from "./helpers";

describe.runIf(process.env.PUBLISH === "1")("publish gate", () => {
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
