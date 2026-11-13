import type { ChapterId } from "../data/chapters";
import { coverQuestions } from "../data/cover-questions";

export const DEFAULT_QUESTION = coverQuestions[0];

const TOTAL_WEIGHT = coverQuestions.reduce((sum, q) => sum + q.weight, 0);

export function pickQuestion(random: () => number = Math.random): { text: string; chapter: ChapterId; index: number } {
  let point = random() * TOTAL_WEIGHT;
  const index = coverQuestions.findIndex((q) => (point -= q.weight) < 0);
  const safeIndex = index === -1 ? coverQuestions.length - 1 : index;
  const { text, chapter } = coverQuestions[safeIndex];
  return { text, chapter, index: safeIndex };
}
