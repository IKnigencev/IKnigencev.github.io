import type { ChapterId } from "./chapters";

export type CoverQuestion = { text: string; chapter: ChapterId; weight: number };

export const coverQuestions: CoverQuestion[] = [
  { text: "Когда вы в последний раз исправили причину, а не симптом?", chapter: "razrabotka", weight: 5 },
  { text: "Сколько всего вы сохранили «на потом» и так и не открыли?", chapter: "zametki", weight: 1 },
  { text: "Какую часть вашей работы уже могла бы делать машина?", chapter: "razrabotka", weight: 1 },
  { text: "Сколько решений вы приняли сегодня, не замечая этого?", chapter: "psihologiya", weight: 1 },
  { text: "Что вы строите сейчас, и кого вам не хватает рядом?", chapter: "kontakty", weight: 1 },
  { text: "Какую книгу о себе вы бы написали?", chapter: "obo-mne", weight: 1 },
];
