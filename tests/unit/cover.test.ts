import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { coverQuestions } from "../../src/data/cover-questions";
import { DEFAULT_QUESTION, pickQuestion } from "../../src/lib/cover";

const CHAPTER_IDS = ["razrabotka", "ai", "zanachka", "psihologiya", "zametki", "kontakty", "obo-mne"];

describe("coverQuestions", () => {
  it("has six questions with weights summing to 10", () => {
    expect(coverQuestions).toHaveLength(6);
    expect(coverQuestions.reduce((sum, q) => sum + q.weight, 0)).toBe(10);
  });

  it("links every question to a known chapter", () => {
    for (const q of coverQuestions) expect(CHAPTER_IDS).toContain(q.chapter);
  });

  it("defaults to the development question", () => {
    expect(DEFAULT_QUESTION.chapter).toBe("razrabotka");
    expect(DEFAULT_QUESTION.text).toBe("Когда вы в последний раз исправили причину, а не симптом?");
  });
});

describe("pickQuestion", () => {
  it("gives the development question half of the visits", () => {
    expect(pickQuestion(() => 0)).toMatchObject({ chapter: "razrabotka", index: 0 });
    expect(pickQuestion(() => 0.49)).toMatchObject({ chapter: "razrabotka", index: 0 });
  });

  it("moves to the second question at 0.5", () => {
    expect(pickQuestion(() => 0.5).index).toBe(1);
  });

  it("returns the last question near 1", () => {
    const last = pickQuestion(() => 0.9999);
    expect(last.index).toBe(5);
    expect(last.text).toBe(coverQuestions[5].text);
  });
});

describe("chapters", () => {
  it("lists five numbered chapters in order", () => {
    expect(chapters.map((c) => [c.n, c.href])).toEqual([
      [1, "/razrabotka/"],
      [2, "/ai/"],
      [3, "/zanachka/"],
      [4, "/psihologiya/"],
      [5, "/zametki/"],
    ]);
  });
});
