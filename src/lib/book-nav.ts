import { activeChapters, chapterLabel, chapterPath, chapterTitle, ENTRY_PATH, entryFromHash, entryFromPath } from "./book";
import { markChapterSeen, track, trackChapterView } from "./analytics";
import { chapters } from "../data/chapters";
import { openDialog } from "./dialogs";
import { introPageTop, scrollToIntroPage } from "./intro";

const ENTRY_PATHS = Object.values(ENTRY_PATH);
const CHAPTER_IDS: string[] = chapters.map((c) => c.id);
const CURRENT_LINE = 1 / 3;
const USER_SCROLL_EVENTS = ["wheel", "touchstart", "keydown"];
const BOOK_PAGE = ".intro .page, #book .page";

const WRITE_LINK_FOR_CHAPTER: Record<string, { dialog: string; href: string }> = {
  psihologiya: { dialog: "meeting", href: "/psihologiya/#vstrecha" },
};
const WRITE_LINK_DEFAULT = { dialog: "request", href: "/obo-mne/#zayavka" };

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return "";
  }
}

function pageOfHash(hash: string): HTMLElement | null {
  const id = decodeHash(hash);
  return id ? (document.getElementById(id)?.closest<HTMLElement>(BOOK_PAGE) ?? null) : null;
}

function firstPageOf(chapter: string): HTMLElement | null {
  const id = chapter === "oglavlenie" ? "titul" : chapter;
  return document.querySelector<HTMLElement>(`.intro .page[data-chapter="${id}"], #book .page[data-chapter="${id}"]`);
}

function entryPage(): HTMLElement | null {
  const hashEntry = entryFromHash(location.hash);
  if (hashEntry) return firstPageOf(hashEntry);
  const hashPage = pageOfHash(location.hash);
  if (hashPage) return hashPage;
  const entry = entryFromPath(location.pathname);
  return entry === "home" ? null : firstPageOf(entry);
}

function scrollToPage(page: HTMLElement, behavior: ScrollBehavior): void {
  if (!scrollToIntroPage(page, behavior)) page.scrollIntoView({ behavior });
}

function scrollToEntryWhileLayoutSettles(target: HTMLElement | null): void {
  const scrollToEntry = () => target && scrollToPage(target, "instant");
  scrollToEntry();
  let touched = false;
  const markTouched = () => (touched = true);
  for (const type of USER_SCROLL_EVENTS) addEventListener(type, markTouched, { once: true, passive: true });
  const rescroll = () => {
    if (!touched) scrollToEntry();
  };
  document.fonts?.ready.then(rescroll);
  addEventListener("load", rescroll, { once: true });
}

function addressInChapter(chapter: string, pathname: string, hash: string): string {
  const path = chapterPath(chapter);
  const keepsHash = pathname === path && !entryFromHash(hash) && pageOfHash(hash)?.dataset.chapter === chapter;
  return keepsHash ? path + hash : path;
}

function targetOfAnchor(anchor: HTMLAnchorElement): { page: HTMLElement; address: string } | null {
  const url = new URL(anchor.href, location.href);
  if (url.origin !== location.origin || !url.hash || !ENTRY_PATHS.includes(url.pathname)) return null;
  const page = firstPageOf(entryFromHash(url.hash) ?? "") ?? pageOfHash(url.hash);
  return page ? { page, address: addressInChapter(page.dataset.chapter ?? "", url.pathname, url.hash) } : null;
}

function focusHeading(page: HTMLElement): void {
  let target = page.querySelector<HTMLElement>("h1, h2");
  if (!target) {
    target = page;
    page.setAttribute("role", "group");
    page.setAttribute("aria-label", chapterLabel(page.dataset.chapter ?? ""));
  }
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
}

function followPointerOnCover(cover: HTMLElement): void {
  const coverInner = cover.querySelector<HTMLElement>(".page__in");
  if (!coverInner || !matchMedia("(hover: hover)").matches) return;
  let frame = 0;
  let pointer = { x: 0, y: 0 };
  addEventListener(
    "pointermove",
    (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = cover.getBoundingClientRect();
        if (rect.bottom <= 0) return;
        coverInner.style.setProperty("--mx", `${((pointer.x - rect.left) / rect.width) * 100}%`);
        coverInner.style.setProperty("--my", `${((pointer.y - rect.top) / rect.height) * 100}%`);
      });
    },
    { passive: true },
  );
}

export function trackBarHeight(): void {
  const bar = document.querySelector<HTMLElement>("header.bar");
  if (!bar) return;
  const write = () => document.documentElement.style.setProperty("--bar-h", `${bar.getBoundingClientRect().height}px`);
  write();
  new ResizeObserver(write).observe(bar);
}

function trackReading(book: HTMLElement): void {
  const box = book.getBoundingClientRect();
  const distance = box.height - innerHeight;
  document.documentElement.style.setProperty("--read", (distance > 0 ? clamp(-box.top / distance) : 0).toFixed(3));
}

export function initBookNav(): void {
  const pages = [...document.querySelectorAll<HTMLElement>(BOOK_PAGE)];
  const book = document.getElementById("book");
  if (!pages.length) return;
  const loadedPath = location.pathname;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const chapterNav = document.querySelector<HTMLElement>(".chapters");
  const chapterLinks = [...document.querySelectorAll<HTMLAnchorElement>(".chapters a[data-go]")];
  const chapterOf = (page: HTMLElement | null | undefined) => page?.dataset.chapter ?? "";
  const lastPages = new Map(pages.map((page) => [chapterOf(page), page]));
  const endedChapters = new Set<string>();
  let current = "";
  let pinned: string | null = null;
  let tracking = false;
  let ended = false;

  history.scrollRestoration = "manual";

  const pageAtLine = () => {
    const line = innerHeight * CURRENT_LINE;
    let found = pages[0];
    for (const page of pages) {
      if ((introPageTop(page) ?? page.getBoundingClientRect().top) > line) break;
      found = page;
    }
    return found;
  };

  const markChapters = (chapter: string) => {
    const active = activeChapters(chapter);
    for (const link of chapterLinks) {
      const isActive = active.includes(link.dataset.go ?? "");
      if (isActive) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
      if (isActive && chapterNav && chapterNav.scrollWidth > chapterNav.clientWidth) {
        chapterNav.scrollTo({
          left: link.offsetLeft - (chapterNav.clientWidth - link.offsetWidth) / 2,
          behavior: reduceMotion ? "auto" : "smooth",
        });
      }
    }
  };

  const writeLink = document.querySelector<HTMLAnchorElement>(".bar__write");
  const markWriteLink = (chapter: string) => {
    if (!writeLink) return;
    const target = WRITE_LINK_FOR_CHAPTER[chapter] ?? WRITE_LINK_DEFAULT;
    writeLink.dataset.dialog = target.dialog;
    writeLink.setAttribute("href", target.href);
  };

  const showChapter = (chapter: string) => {
    if (chapter === current) return;
    current = chapter;
    markChapters(chapter);
    markWriteLink(chapter);
    const address = addressInChapter(chapter, location.pathname, location.hash);
    if (!openDialog() && location.pathname + location.hash !== address) history.replaceState(history.state, "", address);
    document.title = chapterTitle(chapter);
    if (tracking) trackChapterView(chapterPath(chapter).split("#")[0]);
    document.dispatchEvent(new CustomEvent("book-chapter", { detail: { chapter } }));
  };

  const isShown = (page: HTMLElement) => {
    const { top, bottom } = page.getBoundingClientRect();
    return top < innerHeight && bottom <= innerHeight + 1;
  };

  const trackEnds = () => {
    for (const [chapter, page] of lastPages) {
      if (!CHAPTER_IDS.includes(chapter) || endedChapters.has(chapter) || !isShown(page)) continue;
      endedChapters.add(chapter);
      track(`chapter-end-${chapter}`);
    }
    if (!ended && isShown(pages[pages.length - 1])) {
      ended = true;
      track("book-end");
    }
  };

  const update = () => {
    const chapter = chapterOf(pageAtLine());
    if (pinned === chapter) pinned = null;
    showChapter(pinned ?? chapter);
    if (tracking && !pinned) trackEnds();
    if (book) trackReading(book);
  };

  let frame = 0;
  addEventListener(
    "scroll",
    () => {
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
    },
    { passive: true },
  );
  for (const type of USER_SCROLL_EVENTS) addEventListener(type, () => (pinned = null), { passive: true });

  const goTo = (page: HTMLElement, behavior: ScrollBehavior) => {
    pinned = chapterOf(page);
    showChapter(pinned);
    scrollToPage(page, behavior);
    focusHeading(page);
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLElement>("a[data-go]");
    const anchor = target?.closest<HTMLAnchorElement>("a[href]");
    const linkPage = link ? firstPageOf(link.dataset.go ?? "") : null;
    const destination = linkPage
      ? { page: linkPage, address: chapterPath(chapterOf(linkPage)) }
      : anchor && !link
        ? targetOfAnchor(anchor)
        : null;
    if (!destination) return;
    event.preventDefault();
    if (location.pathname + location.hash !== destination.address)
      history.pushState(history.state, "", destination.address);
    goTo(destination.page, reduceMotion ? "auto" : "smooth");
  });

  addEventListener("popstate", () => {
    openDialog()?.close();
    goTo(entryPage() ?? pages[0], "instant");
  });

  if (pages[0].classList.contains("cover")) followPointerOnCover(pages[0]);

  const startPage = entryPage();
  scrollToEntryWhileLayoutSettles(startPage);
  pinned = startPage ? chapterOf(startPage) : null;
  update();
  markChapterSeen(loadedPath);
  trackChapterView(location.pathname);
  tracking = true;
}
