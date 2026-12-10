import { telegramLink } from "./telegram";

export type Rubric = "razrabotka" | "ai" | "psihologiya" | "znaniya";
export type Cta = { label: string; href: string };
export type NoteMeta = {
  slug: string;
  title: string;
  date: Date;
  rubric: Rubric;
  draft: boolean;
  featured?: boolean;
  cta?: Cta;
  margin?: string[];
};
export type RubricCount = { rubric: Rubric; count: number };
export type BookNotesLayout<T extends NoteMeta> =
  | { view: "empty"; rubrics: RubricCount[] }
  | { view: "one"; note: T; rubrics: RubricCount[] }
  | { view: "list"; toc: T[]; fresh: T; aside: { note: T; margin: string } | null };

export const FRESH_MIN = 3;
export const BOOK_NOTES_MAX = 5;

export const RUBRIC_LABEL: Record<Rubric, string> = {
  razrabotka: "Разработка",
  ai: "AI",
  psihologiya: "Психология",
  znaniya: "Знания",
};

const DAY_MS = 86_400_000;
const WORDS_PER_MINUTE = 180;
const DAY_LABEL_LIMIT = 45;

const DEFAULT_CTA: Record<Rubric, Cta> = {
  razrabotka: { label: "Обсудить проект", href: telegramLink("Здравствуйте, Иван. Я по поводу работы или проекта: ") },
  ai: { label: "Настроить агентов", href: telegramLink("Здравствуйте, Иван. Хочу настроить агентов: ") },
  psihologiya: { label: "Познакомиться", href: telegramLink("Здравствуйте, Иван. Хочу прийти на встречу-знакомство: ") },
  znaniya: { label: "Узнать о Заначке", href: "/proekty/" },
};

const MONTHS_PREPOSITIONAL = [
  "январе", "феврале", "марте", "апреле", "мае", "июне",
  "июле", "августе", "сентябре", "октябре", "ноябре", "декабре",
];

export function published<T extends NoteMeta>(notes: T[], showDrafts = false): T[] {
  return notes
    .filter((n) => showDrafts || !n.draft)
    .sort((x, y) => y.date.getTime() - x.date.getTime() || y.slug.localeCompare(x.slug));
}

export function nextChapter<T extends NoteMeta>(current: T, notes: T[]): T | null {
  const list = published(notes.filter((n) => !n.draft || n.slug === current.slug), true);
  const position = list.findIndex((n) => n.slug === current.slug);
  const newer = list.slice(0, position).reverse().filter((n) => !n.draft);
  const older = list.slice(position + 1).filter((n) => !n.draft);
  return newer.find((n) => n.rubric === current.rubric) ?? newer[0] ?? older[0] ?? null;
}

export function relatedOther<T extends NoteMeta>(current: T, notes: T[]): T | null {
  const next = nextChapter(current, notes);
  return (
    published(notes).find((n) => n.rubric !== current.rubric && n.slug !== next?.slug) ?? null
  );
}

export function ctaFor(note: NoteMeta): Cta {
  return note.cta ?? DEFAULT_CTA[note.rubric];
}

export function chapterNumber(note: NoteMeta, notes: NoteMeta[]): number {
  return published(notes, note.draft).reverse().findIndex((n) => n.slug === note.slug) + 1;
}

export function notesSummary(notes: NoteMeta[], now: Date): { count: number; daysSinceLast: number | null } {
  const list = published(notes);
  return {
    count: list.length,
    daysSinceLast: list.length ? daysBetween(list[0].date, now) : null,
  };
}

export function bookNotesLayout<T extends NoteMeta>(notes: T[], max = BOOK_NOTES_MAX): BookNotesLayout<T> {
  const [fresh, ...rest] = notes;
  if (!fresh) return { view: "empty", rubrics: rubricCounts(notes) };
  if (rest.length === 0) return { view: "one", note: fresh, rubrics: rubricCounts(notes) };
  const aside = rest.flatMap((note) => (note.margin?.length ? [{ note, margin: note.margin[0] }] : []))[0] ?? null;
  return { view: "list", toc: rest.slice(0, max), fresh, aside };
}

function rubricCounts(notes: NoteMeta[]): RubricCount[] {
  return (Object.keys(RUBRIC_LABEL) as Rubric[]).map((rubric) => ({
    rubric,
    count: notes.filter((n) => n.rubric === rubric).length,
  }));
}

export function readingMinutes(text: string): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export function plural(n: number, forms: [string, string, string]): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const form =
    mod10 === 1 && mod100 !== 11
      ? forms[0]
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? forms[1]
        : forms[2];
  return `${n} ${form}`;
}

export function freshnessLabel(last: Date, now: Date): string {
  const days = daysBetween(last, now);
  if (days <= 0) return "сегодня";
  if (days <= DAY_LABEL_LIMIT) return `${plural(days, ["день", "дня", "дней"])} назад`;
  return `в ${MONTHS_PREPOSITIONAL[last.getMonth()]} ${last.getFullYear()}`;
}

function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / DAY_MS);
}
