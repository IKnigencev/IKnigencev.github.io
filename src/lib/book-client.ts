import { PageFlip } from "page-flip/dist/js/page-flip.module.js";
import {
  activeChapters,
  canTurn,
  chapterLabel,
  chapterPath,
  chapterTitle,
  createGestureGate,
  ENTRY_PATH,
  entryFromHash,
  entryFromPath,
  isTypingTarget,
  keepsKeyForActivation,
  keepsTouchForActivation,
  spreadChapter,
  swipeDirection,
  wheelDistance,
} from "./book";
import { markChapterSeen, track, trackChapterView } from "./analytics";
import { chapters } from "../data/chapters";
import { openDialog } from "./dialogs";
import { createLayouts, numberPages, type Layout } from "./split-pages";

declare global {
  interface Window {
    __book?: PageFlip;
    __bookFallback?: number;
    __pendingEvents?: string[];
  }
}

const ENTRY_PATHS = Object.values(ENTRY_PATH);
const NEXT_KEYS = ["ArrowRight", "ArrowDown", "PageDown", " "];
const PREV_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];
const WHEEL_MIN_DELTA = 8;
const SWIPE_MIN_DISTANCE = 40;
const CHAPTER_IDS: string[] = chapters.map((c) => c.id);
const PORTRAIT_QUERY = "(max-width: 720px)";
const LOW_LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 500px)";
const PAGE_FLIP_CLASSES = ["stf__item", "--left", "--right", "--soft", "--hard", "--simple"];
const LANDSCAPE_PAGE = { width: 440, height: 616 };
const PORTRAIT_PAGE = { width: 360, height: 600 };

const pageSize = (portrait: boolean) => (portrait ? PORTRAIT_PAGE : LANDSCAPE_PAGE);
const orientationLock = (portrait: boolean) => ({ minWidth: portrait ? Number.MAX_SAFE_INTEGER : 1 });

type FlipSource = "wheel" | "touch" | "key" | "nav" | "drag";

function decodeHash(hash: string): string {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return "";
  }
}

function scrollToEntry(): void {
  const hashEntry = entryFromHash(location.hash);
  const hashPage = document.getElementById(decodeHash(location.hash))?.closest<HTMLElement>(".page");
  const startEntry = entryFromPath(location.pathname);
  const chapter = hashEntry ?? (hashPage ? null : startEntry === "home" ? null : startEntry);
  const target = chapter ? document.querySelector<HTMLElement>(`.page[data-chapter="${chapter}"]`) : hashPage;
  target?.scrollIntoView({ behavior: "instant" });
}

function scrollToEntryWhileLayoutSettles(): void {
  scrollToEntry();
  let touched = false;
  const markTouched = () => (touched = true);
  for (const type of ["wheel", "touchstart", "keydown"]) addEventListener(type, markTouched, { once: true, passive: true });
  const rescroll = () => {
    if (!touched) scrollToEntry();
  };
  document.fonts?.ready.then(rescroll);
  addEventListener("load", rescroll, { once: true });
}

function allowProgrammaticBackFlips(flip: PageFlip): void {
  const settings = flip.getSettings();
  const withoutCornerCheck =
    <T extends unknown[]>(action: (...args: T) => void) =>
    (...args: T) => {
      settings.disableFlipByClick = false;
      try {
        action(...args);
      } finally {
        settings.disableFlipByClick = true;
      }
    };
  flip.flipPrev = withoutCornerCheck(flip.flipPrev.bind(flip));
  flip.flip = withoutCornerCheck(flip.flip.bind(flip));
}

type PointerInternals = {
  isUserTouch: boolean;
  isUserMove: boolean;
  userStop(pos: unknown, isSwipe?: boolean): void;
};

function ignoreClicksWithoutDrag(flip: PageFlip): void {
  const pointer = flip as unknown as PointerInternals;
  const userStop = pointer.userStop.bind(flip);
  pointer.userStop = (pos, isSwipe) => {
    if (pointer.isUserTouch && !pointer.isUserMove) {
      pointer.isUserTouch = false;
      return;
    }
    userStop(pos, isSwipe);
  };
}

function fallBackToColumns(root: HTMLElement): void {
  root.classList.remove("book-on");
  (window.__pendingEvents = window.__pendingEvents || []).push("book-fallback");
  document.dispatchEvent(new Event("book-fallback"));
}

export function initBook(): void {
  const root = document.documentElement;
  const book = document.getElementById("book");
  const stage = document.querySelector<HTMLElement>(".stage");
  if (!book || !stage) return;
  if (!root.classList.contains("book-on")) {
    scrollToEntryWhileLayoutSettles();
    return;
  }
  document.addEventListener("book-fallback", scrollToEntryWhileLayoutSettles, { once: true });
  clearTimeout(window.__bookFallback);

  const loadedPath = location.pathname;
  const layouts = createLayouts([...book.querySelectorAll<HTMLElement>(".page")]);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const label = document.getElementById("label");
  const labelText = label?.querySelector<HTMLElement>("[data-label-text]");
  const labelPosition = label?.querySelector<HTMLElement>("[data-label-position]");
  const hint = document.getElementById("hint");
  const chapterNav = document.querySelector<HTMLElement>(".chapters");
  const chapterLinks = [...document.querySelectorAll<HTMLAnchorElement>(".chapters a[data-go]")];

  const portraitLayout = matchMedia(PORTRAIT_QUERY);
  let portraitPages = portraitLayout.matches;
  let layout: Layout = portraitPages ? layouts.portrait() : layouts.landscape();
  let pages = layout.pages;
  let lastIndex = pages.length - 1;
  const indexOf = (source: number, half = 0) => {
    const exact = layout.sourceOf.findIndex((s, i) => s === source && layout.halfOf[i] === half);
    return exact >= 0 ? exact : Math.max(layout.sourceOf.indexOf(source), 0);
  };
  for (const page of book.querySelectorAll<HTMLElement>(".page")) if (!pages.includes(page)) page.remove();
  const restoreSourcePages = () => {
    const sources = layouts.landscape().pages;
    for (const page of sources) {
      page.classList.remove(...PAGE_FLIP_CLASSES);
      page.removeAttribute("style");
    }
    book.classList.remove("stf__parent", "is-closed-front", "is-closed-back");
    book.removeAttribute("style");
    book.replaceChildren(...sources);
    numberPages(sources);
    return sources;
  };
  let flip: PageFlip;
  try {
    flip = new PageFlip(book, {
      ...pageSize(portraitLayout.matches),
      size: "stretch",
      minWidth: 260,
      maxWidth: 640,
      minHeight: 364,
      maxHeight: 896,
      showCover: true,
      usePortrait: true,
      mobileScrollSupport: false,
      maxShadowOpacity: 0.45,
      disableFlipByClick: true,
      flippingTime: reduceMotion ? 1 : 1000,
      drawShadow: true,
      startPage: indexOf(Number(book.dataset.startIndex) || 0),
    });
    flip.loadFromHTML(pages);
    Object.assign(flip.getSettings(), orientationLock(portraitPages));
    numberPages(pages);
    allowProgrammaticBackFlips(flip);
    ignoreClicksWithoutDrag(flip);
  } catch {
    restoreSourcePages();
    fallBackToColumns(root);
    return;
  }

  const bookIsOn = () => root.classList.contains("book-on");
  let laidOut = false;
  new ResizeObserver(() => {
    if (!bookIsOn()) return;
    flip.update();
    if (laidOut) return;
    laidOut = true;
    requestAnimationFrame(() => root.classList.add("book-ready"));
  }).observe(book);

  const isPortrait = () => flip.getOrientation() === "portrait";
  const firstPageOf = (chapter: string) => pages.findIndex((page) => page.dataset.chapter === chapter);
  const landscapeSpreadOf = (index: number) => {
    const right = Math.min(index + (index % 2), lastIndex);
    return { right, left: right - 1 };
  };
  const spreadOf = (index: number) => (isPortrait() ? { right: index, left: -1 } : landscapeSpreadOf(index));
  type Position = { source: number; half: number };
  const positionOf = (index: number): Position => ({ source: layout.sourceOf[index] ?? 0, half: layout.halfOf[index] ?? 0 });
  let shownSources: number[] = [];
  let lastPortraitPosition: Position | null = null;
  const rememberShown = (index: number) => {
    if (portraitPages) {
      lastPortraitPosition = positionOf(index);
      shownSources = [lastPortraitPosition.source];
    } else {
      const { left, right } = landscapeSpreadOf(index);
      shownSources = [left, right].filter((i) => i >= 0 && i <= lastIndex).map((i) => layout.sourceOf[i]);
    }
  };

  const pageOfElementId = (hash: string) => {
    const id = decodeHash(hash);
    const page = id ? document.getElementById(id)?.closest<HTMLElement>(".page") : null;
    return page ? pages.indexOf(page) : -1;
  };
  const pageOfAnchor = (anchor: HTMLAnchorElement) => {
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin || !url.hash || !ENTRY_PATHS.includes(url.pathname)) return -1;
    return pageOfElementId(url.hash);
  };

  let focusAfterFlip = false;
  let flipSource: FlipSource | null = null;
  let tracking = false;
  let opened = false;
  let ended = false;
  const endedChapters = new Set<string>();
  let pinnedChapter: string | null = null;
  let pushTargetRight: number | null = null;
  let popstatePending = false;

  const setClosed = (index: number | null) => {
    const landscape = !isPortrait();
    book.classList.toggle("is-closed-front", landscape && index === 0);
    book.classList.toggle("is-closed-back", landscape && index === lastIndex);
  };

  const markChapters = (active: string[]) => {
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

  const showPosition = (index: number) => {
    const { right, left } = spreadOf(index);
    const rightChapter = pages[right]?.dataset.chapter;
    const leftChapter = pages[left]?.dataset.chapter;
    const chapter = spreadChapter(rightChapter, leftChapter, pages[right]?.classList.contains("endpaper") ?? false) ?? "";
    if (labelText) labelText.textContent = chapterLabel(chapter);
    if (labelPosition) labelPosition.textContent = `, страница ${index + 1} из ${pages.length}`;
    label?.classList.toggle("is-tagline", chapter === "oblozhka");
    const active = activeChapters(rightChapter, leftChapter);
    if (pinnedChapter && !active.includes(pinnedChapter)) pinnedChapter = null;
    markChapters(pinnedChapter ? [pinnedChapter] : active);
    const dialogId = openDialog()?.id;
    const path = dialogId ? `${chapterPath(chapter).split("#")[0]}#${dialogId}` : chapterPath(chapter);
    if (!popstatePending && location.pathname + location.hash !== path) {
      if (pushTargetRight === right) history.pushState(history.state, "", path);
      else history.replaceState(history.state, "", path);
    }
    pushTargetRight = null;
    document.title = chapterTitle(chapter);
  };

  const labelledPage = (page: HTMLElement) => {
    page.setAttribute("role", "group");
    page.setAttribute("aria-label", chapterLabel(page.dataset.chapter ?? ""));
    return page;
  };

  const focusHeading = (index: number) => {
    const { right, left } = spreadOf(index);
    const spreadPages = [index, left, right].map((i) => pages[i]).filter((page): page is HTMLElement => Boolean(page));
    const visiblePages = spreadPages.filter((page) => page.getClientRects().length > 0);
    const heading = visiblePages.map((page) => page.querySelector<HTMLElement>("h1, h2")).find((el): el is HTMLElement => Boolean(el));
    const target = heading ?? (visiblePages[0] ? labelledPage(visiblePages[0]) : null);
    if (!target) return;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  };

  const targetAfter = (index: number, direction: number): number | null => {
    if (!isPortrait() || !pages[1]?.classList.contains("endpaper")) return null;
    if (direction > 0 && index === 0) return 2;
    if (direction < 0 && index === 2) return 0;
    return null;
  };

  let pendingKeyTurn = 0;
  const queueKeyTurn = (direction: number) => {
    if (pendingKeyTurn === -direction) {
      pendingKeyTurn = 0;
      return;
    }
    if (pendingKeyTurn === direction) flip.getRender().finishAnimation();
    pendingKeyTurn = direction;
  };

  const closeBackWhenHeadingTo = (index: number) => {
    if (!isPortrait() && index === lastIndex) book.classList.add("is-closed-back");
  };

  const turn = (direction: number, source: FlipSource, moveFocus = false) => {
    if (flip.getState() !== "read") {
      if (source === "key") queueKeyTurn(direction);
      return;
    }
    if (!canTurn(spreadOf(flip.getCurrentPageIndex()).right, direction, lastIndex)) return;
    flipSource = source;
    focusAfterFlip = moveFocus;
    pinnedChapter = null;
    pushTargetRight = null;
    const target = targetAfter(flip.getCurrentPageIndex(), direction);
    if (target !== null) flip.flip(target);
    else if (direction > 0) flip.flipNext();
    else flip.flipPrev();
    if (direction > 0) closeBackWhenHeadingTo(spreadOf(flip.getCurrentPageIndex()).right + 1);
    hint?.classList.add("is-gone");
  };

  const goTo = (index: number, source: FlipSource = "nav") => {
    if (spreadOf(index).right === spreadOf(flip.getCurrentPageIndex()).right) {
      focusHeading(index);
      showPosition(flip.getCurrentPageIndex());
      return;
    }
    focusAfterFlip = true;
    flipSource = source;
    flip.flip(index);
    closeBackWhenHeadingTo(index);
    hint?.classList.add("is-gone");
  };

  const trackFlip = (index: number) => {
    const source = flipSource ?? "drag";
    flipSource = null;
    if (!tracking) return;
    if (!opened) {
      opened = true;
      track(`book-open-${source}`);
    }
    const { right, left } = spreadOf(index);
    const chapter = spreadChapter(pages[right]?.dataset.chapter, pages[left]?.dataset.chapter, pages[right]?.classList.contains("endpaper") ?? false) ?? "";
    trackChapterView(chapterPath(chapter).split("#")[0]);
    const lastOfChapter = pages.map((page) => page.dataset.chapter).lastIndexOf(chapter);
    if (CHAPTER_IDS.includes(chapter) && right >= lastOfChapter && !endedChapters.has(chapter)) {
      endedChapters.add(chapter);
      track(`chapter-end-${chapter}`);
    }
    if (right === lastIndex && !ended) {
      ended = true;
      track("book-end");
    }
  };

  let rebuilding = false;
  flip.on("flip", ({ data: index }) => {
    if (rebuilding) return;
    rememberShown(index);
    setClosed(index);
    showPosition(index);
    trackFlip(index);
    if (focusAfterFlip) focusHeading(index);
    focusAfterFlip = false;
  });
  flip.on("changeState", ({ data: state }) => {
    const index = flip.getCurrentPageIndex();
    if (state === "flipping" && (index === 0 || index === lastIndex)) setClosed(null);
  });

  const targetInNewLayout = (toPortrait: boolean): Position => {
    if (!toPortrait) return { source: shownSources[0] ?? 0, half: 0 };
    if (lastPortraitPosition && shownSources.includes(lastPortraitPosition.source)) return lastPortraitPosition;
    return { source: shownSources[0] ?? 0, half: 0 };
  };

  portraitLayout.addEventListener("change", ({ matches }) => {
    if (!bookIsOn()) return;
    rebuilding = true;
    pendingKeyTurn = 0;
    flip.getRender().finishAnimation();
    rememberShown(flip.getCurrentPageIndex());
    const target = targetInNewLayout(matches);
    Object.assign(flip.getSettings(), pageSize(matches), orientationLock(matches));
    portraitPages = matches;
    layout = matches ? layouts.portrait() : layouts.landscape();
    pages = layout.pages;
    lastIndex = pages.length - 1;
    const fromHistory = popstatePending ? locationTarget() : -1;
    popstatePending = false;
    const index = fromHistory >= 0 ? fromHistory : indexOf(target.source, target.half);
    flip.updateFromHtml(pages);
    numberPages(pages);
    flip.update();
    flip.turnToPage(index);
    rebuilding = false;
    rememberShown(index);
    setClosed(index);
    showPosition(index);
    document.dispatchEvent(new Event("book-pages"));
  });

  let columnsAfterRotation = false;
  matchMedia(LOW_LANDSCAPE_QUERY).addEventListener("change", ({ matches }) => {
    if (!matches) {
      if (columnsAfterRotation) location.reload();
      return;
    }
    if (!bookIsOn()) return;
    popstatePending = false;
    pendingKeyTurn = 0;
    flip.getRender().finishAnimation();
    const shown = shownSources[0] ?? 0;
    flip.getUI().destroy();
    const sources = restoreSourcePages();
    columnsAfterRotation = true;
    fallBackToColumns(root);
    requestAnimationFrame(() => sources[shown]?.scrollIntoView({ behavior: "instant" }));
  });

  const isFirstOfGesture = createGestureGate();
  let wheelArmed = false;
  const scrollsChapterBar = (event: WheelEvent) =>
    Math.abs(event.deltaX) > Math.abs(event.deltaY) && event.target instanceof Element && Boolean(event.target.closest(".chapters"));
  document.addEventListener(
    "wheel",
    (event) => {
      if (!bookIsOn() || openDialog() || event.ctrlKey || event.metaKey || scrollsChapterBar(event)) return;
      event.preventDefault();
      if (isFirstOfGesture(performance.now())) wheelArmed = true;
      const delta = wheelDistance(event, innerHeight);
      if (!wheelArmed || Math.abs(delta) < WHEEL_MIN_DELTA) return;
      wheelArmed = false;
      turn(Math.sign(delta), "wheel");
    },
    { passive: false },
  );

  let touchStart: { x: number; y: number } | null = null;
  let multiTouch = false;
  stage.addEventListener(
    "touchstart",
    (event) => {
      event.stopPropagation();
      if (!bookIsOn()) return;
      if (!keepsTouchForActivation(event.target instanceof Element ? event.target : null)) event.preventDefault();
      if (event.touches.length > 1) {
        multiTouch = true;
        touchStart = null;
      } else if (!multiTouch) {
        touchStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }
    },
    { capture: true, passive: false },
  );
  stage.addEventListener(
    "touchend",
    (event) => {
      if (event.touches.length > 0) return;
      const start = touchStart;
      touchStart = null;
      if (multiTouch) {
        multiTouch = false;
        return;
      }
      if (!start || openDialog()) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      const direction = swipeDirection(dx, dy, SWIPE_MIN_DISTANCE);
      if (direction) turn(direction, "touch");
    },
    { passive: true },
  );
  stage.addEventListener(
    "touchcancel",
    (event) => {
      if (event.touches.length > 0) return;
      touchStart = null;
      multiTouch = false;
    },
    { passive: true },
  );

  document.addEventListener("keydown", (event) => {
    if (!bookIsOn()) return;
    const target = event.target instanceof Element ? event.target : null;
    if (openDialog() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(target) || keepsKeyForActivation(target, event.key)) return;
    if (NEXT_KEYS.includes(event.key)) turn(1, "key", true);
    else if (PREV_KEYS.includes(event.key)) turn(-1, "key", true);
    else if (event.key === "Home" || event.key === "End") {
      pinnedChapter = null;
      goTo(event.key === "Home" ? 0 : lastIndex, "key");
    } else return;
    event.preventDefault();
  });

  document.addEventListener("click", (event) => {
    if (!bookIsOn()) return;
    const target = event.target instanceof Element ? event.target : null;
    const turnButton = target?.closest<HTMLElement>("[data-turn]");
    if (turnButton) {
      turn(Number(turnButton.dataset.turn), "nav");
      return;
    }
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = target?.closest<HTMLElement>("[data-go]");
    const anchor = target?.closest<HTMLAnchorElement>("a[href]");
    const index = link ? firstPageOf(link.dataset.go ?? "") : anchor ? pageOfAnchor(anchor) : -1;
    if (index < 0) return;
    event.preventDefault();
    pinnedChapter = link?.dataset.go ?? null;
    pushTargetRight = spreadOf(index).right;
    goTo(index);
  });

  const locationTarget = () => {
    const hashEntry = entryFromHash(location.hash);
    const entry = entryFromPath(location.pathname);
    const hashPage = pageOfElementId(location.hash);
    const index = hashEntry ? firstPageOf(hashEntry) : hashPage >= 0 ? hashPage : entry === "home" ? 0 : firstPageOf(entry);
    if (index < 0) return -1;
    openDialog()?.close();
    pinnedChapter = hashEntry ?? (entry === "home" ? null : entry);
    pushTargetRight = null;
    return index;
  };

  const showLocation = () => {
    const index = locationTarget();
    if (index >= 0) goTo(index);
  };

  addEventListener("popstate", () => {
    if (!bookIsOn()) return;
    if (flip.getState() === "read") showLocation();
    else popstatePending = true;
  });

  flip.on("changeState", ({ data: state }) => {
    if (state !== "read" || !pendingKeyTurn) return;
    const direction = pendingKeyTurn;
    pendingKeyTurn = 0;
    queueMicrotask(() => turn(direction, "key", true));
  });

  flip.on("changeState", ({ data: state }) => {
    if (state === "user_fold") pushTargetRight = null;
    if (state !== "read" || !popstatePending || rebuilding) return;
    popstatePending = false;
    showLocation();
  });

  const cover = pages[0];
  const coverInner = cover?.querySelector<HTMLElement>(".page__in");
  if (coverInner && matchMedia("(hover: hover)").matches) {
    let frame = 0;
    let pointer = { x: 0, y: 0 };
    addEventListener(
      "pointermove",
      (event) => {
        pointer = { x: event.clientX, y: event.clientY };
        if (frame || flip.getCurrentPageIndex() !== 0) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const rect = cover.getBoundingClientRect();
          coverInner.style.setProperty("--mx", `${((pointer.x - rect.left) / rect.width) * 100}%`);
          coverInner.style.setProperty("--my", `${((pointer.y - rect.top) / rect.height) * 100}%`);
        });
      },
      { passive: true },
    );
  }

  const hashEntry = entryFromHash(location.hash);
  const hashIndex = hashEntry ? firstPageOf(hashEntry) : pageOfElementId(location.hash);
  if (hashIndex > 0) flip.turnToPage(hashIndex);
  const startEntry = entryFromPath(location.pathname);
  pinnedChapter = hashEntry ?? (startEntry === "home" ? null : startEntry);
  const current = flip.getCurrentPageIndex();
  rememberShown(current);
  setClosed(current);
  showPosition(current);

  markChapterSeen(loadedPath);
  trackChapterView(location.pathname);
  tracking = true;
  window.__book = flip;
}
