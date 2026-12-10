import { chapters } from "../data/chapters";
import { chapterPath } from "./book";

const KEY = "book-chapter";

export function rememberChapter(chapter: string): void {
  if (!chapters.some((c) => c.id === chapter)) return;
  try {
    localStorage.setItem(KEY, chapter);
  } catch {}
}

export function finishBook(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

export function showBookmark(): void {
  const el = document.querySelector<HTMLAnchorElement>(".continue-book");
  if (!el) return;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {}
  const chapter = chapters.find((c) => c.id === saved);
  if (!chapter) return;
  el.hidden = false;
  el.dataset.go = chapter.id;
  el.href = chapterPath(chapter.id);
  el.textContent = `Продолжить с главы ${chapter.n} — «${chapter.title}»`;
}
