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
const TYPING_SELECTOR = "input, textarea, select, button, a, dialog, [contenteditable]";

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

export function isTypingTarget(el: { closest(selector: string): unknown } | null): boolean {
  return el !== null && Boolean(el.closest(TYPING_SELECTOR));
}

export function createGestureGate(quietMs = 220): (now: number) => boolean {
  let last = -Infinity;
  return (now) => {
    const isFirst = now - last > quietMs;
    last = now;
    return isFirst;
  };
}
