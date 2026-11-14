import { pagePath } from "./book";
type GoatCounter = { count: (event: { path: string; title?: string; event?: boolean }) => void };
type TrackerGlobal = { goatcounter?: GoatCounter; location?: { pathname: string }; __pendingEvents?: string[] };

const QUIET_CHAPTER = "/psihologiya";
const QUIET_CHAPTER_EVENTS = new Set(["form-meeting"]);

let queue: string[] = [];
const seenChapters = new Set<string>();

const env = () => globalThis as unknown as TrackerGlobal;

export function isAllowed(name: string, path: string): boolean {
  return !path.startsWith(QUIET_CHAPTER) || QUIET_CHAPTER_EVENTS.has(name);
}

export function track(name: string, path: string = env().location?.pathname ?? "/"): void {
  if (!isAllowed(name, path)) return;
  const counter = env().goatcounter;
  if (counter?.count) send(counter, name);
  else queue.push(name);
}

export function flushQueue(): void {
  const counter = env().goatcounter;
  const pending = queue;
  queue = [];
  if (counter?.count) pending.forEach((name) => send(counter, name));
}

export function drainPending(): void {
  const pending = env().__pendingEvents ?? [];
  env().__pendingEvents = [];
  pending.forEach((name) => track(name));
}

export function bindTrackedClicks(root: Document): void {
  root.addEventListener("click", (event) => {
    const target = (event.target as Element | null)?.closest<HTMLElement>("[data-track]");
    if (target?.dataset.track) track(target.dataset.track, pagePath(target));
  });
}

export function markChapterSeen(path: string): void {
  seenChapters.add(path);
}

export function resetChapterViews(): void {
  seenChapters.clear();
}

export function trackChapterView(path: string): void {
  if (seenChapters.has(path)) return;
  seenChapters.add(path);
  if (path.startsWith(QUIET_CHAPTER)) return;
  env().goatcounter?.count?.({ path });
}

function send(counter: GoatCounter, name: string): void {
  counter.count({ path: name, title: name, event: true });
}
