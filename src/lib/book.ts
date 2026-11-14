import { chapters } from "../data/chapters";
import { BOOK_TAGLINE, ENTRY_META, HOME_TITLE } from "../data/site";

export type BookEntry = "home" | "razrabotka" | "proekty" | "psihologiya" | "zametki" | "obo-mne";

export const ENTRY_PATH: Record<BookEntry, string> = {
  home: "/",
  razrabotka: "/razrabotka/",
  proekty: "/proekty/",
  psihologiya: "/psihologiya/",
  zametki: "/zametki/",
  "obo-mne": "/obo-mne/",
};

const ENTRIES = Object.keys(ENTRY_PATH) as BookEntry[];
const HASH_ENTRIES: BookEntry[] = ["razrabotka", "proekty", "psihologiya", "zametki", "obo-mne"];
const SERVICE_LABELS: Record<string, string> = {
  oblozhka: BOOK_TAGLINE,
  titul: "Титульный лист",
  oglavlenie: "Оглавление",
  "obo-mne": "Обо мне",
  konec: "Конец",
};
const CHAPTER_LABELS: Record<string, string> = Object.fromEntries(
  chapters.map((c) => [c.id, `${String(c.n).padStart(2, "0")} · ${c.title}`]),
);
export const PAGE_TAG = /<div[^>]*\sclass="page[\s"][^>]*>/g;
const WHEEL_LINE_PX = 16;
const TYPING_SELECTOR = "input, textarea, select, dialog, [contenteditable]";
const ACTIVATABLE_SELECTOR = "button, a[href], summary, [role=button]";
const ACTIVATION_KEYS = [" ", "Enter"];

export function entryFromPath(pathname: string): BookEntry {
  const normalized = pathname.replace(/\/+$/, "") + "/";
  return ENTRIES.find((entry) => ENTRY_PATH[entry] === normalized) ?? "home";
}

export function entryFromHash(hash: string): BookEntry | "oglavlenie" | null {
  const id = hash.replace(/^#/, "");
  if (id === "oglavlenie") return "oglavlenie";
  return HASH_ENTRIES.find((entry) => entry === id) ?? null;
}

export function spreadChapter(
  right: string | undefined,
  left: string | undefined,
  rightIsEndpaper: boolean,
): string | undefined {
  return rightIsEndpaper && left ? left : right;
}

export function activeChapters(right?: string, left?: string): string[] {
  const chapters = [right, left]
    .filter((id): id is string => Boolean(id))
    .map((id) => (id === "titul" ? "oglavlenie" : id));
  return [...new Set(chapters)];
}

export function pagePath(el: { closest(selector: string): unknown } | null): string | undefined {
  const page = el?.closest(".page") as { dataset?: { chapter?: string } } | null | undefined;
  const chapter = page?.dataset?.chapter;
  return chapter ? chapterPath(chapter).split("#")[0] : undefined;
}

export function isTypingTarget(el: { closest(selector: string): unknown } | null): boolean {
  return el !== null && Boolean(el.closest(TYPING_SELECTOR));
}

export function keepsKeyForActivation(el: { closest(selector: string): unknown } | null, key: string): boolean {
  return ACTIVATION_KEYS.includes(key) && el !== null && Boolean(el.closest(ACTIVATABLE_SELECTOR));
}

export function keepsTouchForActivation(el: { closest(selector: string): unknown } | null): boolean {
  return el !== null && Boolean(el.closest(`${ACTIVATABLE_SELECTOR}, ${TYPING_SELECTOR}, label`));
}

export function swipeDirection(dx: number, dy: number, minDistance: number): number {
  const distance = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  if (Math.abs(distance) <= minDistance) return 0;
  return distance < 0 ? 1 : -1;
}

export function createGestureGate(quietMs = 220): (now: number) => boolean {
  let last = -Infinity;
  return (now) => {
    const isFirst = now - last > quietMs;
    last = now;
    return isFirst;
  };
}

export function chapterLabel(chapter: string): string {
  return CHAPTER_LABELS[chapter] ?? SERVICE_LABELS[chapter] ?? "";
}

export function chapterTitle(chapter: string | undefined): string {
  return HASH_ENTRIES.find((entry) => entry === chapter) ? ENTRY_META[chapter as BookEntry].title : HOME_TITLE;
}

export function chapterPath(chapter: string | undefined): string {
  if (chapter === "oglavlenie") return "/#oglavlenie";
  return HASH_ENTRIES.find((entry) => entry === chapter) ? ENTRY_PATH[chapter as BookEntry] : "/";
}

export function canTurn(rightIndex: number, direction: number, lastIndex: number): boolean {
  return direction < 0 ? rightIndex > 0 : rightIndex < lastIndex;
}

export function wheelDistance(
  event: { deltaX: number; deltaY: number; deltaMode: number },
  pageHeight: number,
): number {
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  if (event.deltaMode === 1) return delta * WHEEL_LINE_PX;
  if (event.deltaMode === 2) return delta * pageHeight;
  return delta;
}
