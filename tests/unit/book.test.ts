import { describe, expect, it } from "vitest";
import {
  activeChapters,
  canTurn,
  chapterLabel,
  chapterPath,
  chapterTitle,
  createGestureGate,
  entryFromHash,
  entryFromPath,
  isTypingTarget,
  keepsKeyForActivation,
  keepsTouchForActivation,
  pagePath,
  spreadChapter,
  swipeDirection,
  wheelDistance,
} from "../../src/lib/book";
import { HOME_TITLE } from "../../src/data/site";

describe("entryFromPath", () => {
  it("maps known paths", () => {
    expect(entryFromPath("/razrabotka/")).toBe("razrabotka");
    expect(entryFromPath("/proekty")).toBe("proekty");
    expect(entryFromPath("/")).toBe("home");
  });
  it("falls back to home", () => {
    expect(entryFromPath("/unknown/")).toBe("home");
  });
});

describe("entryFromHash", () => {
  it("maps known hashes", () => {
    expect(entryFromHash("#oglavlenie")).toBe("oglavlenie");
    expect(entryFromHash("#psihologiya")).toBe("psihologiya");
    expect(entryFromHash("#obo-mne")).toBe("obo-mne");
  });
  it("returns null for unknown", () => {
    expect(entryFromHash("#foo")).toBeNull();
    expect(entryFromHash("")).toBeNull();
  });
});

describe("spreadChapter", () => {
  it("prefers left page on endpaper", () => {
    expect(spreadChapter("konec", "zametki", true)).toBe("zametki");
  });
  it("uses right page otherwise", () => {
    expect(spreadChapter("razrabotka", "oglavlenie", false)).toBe("razrabotka");
    expect(spreadChapter("titul", undefined, false)).toBe("titul");
  });
  it("uses right page on endpaper without left", () => {
    expect(spreadChapter("konec", undefined, true)).toBe("konec");
  });
});

describe("activeChapters", () => {
  it("lists both pages", () => {
    expect(activeChapters("razrabotka", "oglavlenie")).toEqual(["razrabotka", "oglavlenie"]);
  });
  it("highlights oglavlenie for titul", () => {
    expect(activeChapters("titul", "oblozhka")).toContain("oglavlenie");
  });
  it("handles missing pages", () => {
    expect(activeChapters()).toEqual([]);
  });
});

describe("isTypingTarget", () => {
  it("is true when closest finds a match", () => {
    const el = { closest: (s: string) => (s.includes("input") ? {} : null) };
    expect(isTypingTarget(el)).toBe(true);
  });
  it("is false when nothing matches", () => {
    expect(isTypingTarget({ closest: () => null })).toBe(false);
  });
  it("is false for null", () => {
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("keepsKeyForActivation", () => {
  const onButton = { closest: (s: string) => (s.includes("button") ? {} : null) };
  it("leaves Space and Enter to the browser on interactive elements", () => {
    expect(keepsKeyForActivation(onButton, " ")).toBe(true);
    expect(keepsKeyForActivation(onButton, "Enter")).toBe(true);
  });
  it("lets other keys turn the page", () => {
    expect(keepsKeyForActivation(onButton, "ArrowRight")).toBe(false);
    expect(keepsKeyForActivation(onButton, "PageDown")).toBe(false);
  });
  it("does not apply outside interactive elements", () => {
    expect(keepsKeyForActivation({ closest: () => null }, " ")).toBe(false);
    expect(keepsKeyForActivation(null, " ")).toBe(false);
  });
});

describe("createGestureGate", () => {
  it("passes only the first event of a gesture", () => {
    const gate = createGestureGate();
    const results: boolean[] = [];
    for (let t = 0; t <= 1800; t += 16) results.push(gate(t));
    expect(results[0]).toBe(true);
    expect(results.slice(1).every((r) => !r)).toBe(true);
  });
  it("opens again after a pause", () => {
    const gate = createGestureGate();
    for (let t = 0; t <= 1800; t += 16) gate(t);
    expect(gate(1800 + 300)).toBe(true);
  });
});

describe("chapterLabel", () => {
  it("numbers chapters and names service pages", () => {
    expect(chapterLabel("razrabotka")).toBe("01 · Разработка");
    expect(chapterLabel("zametki")).toBe("04 · Заметки");
    expect(chapterLabel("titul")).toBe("Титульный лист");
    expect(chapterLabel("oblozhka")).toBe("Senior backend-разработчик · финтех и высоконагруженные сервисы · Челябинск");
    expect(chapterLabel("nevedomo")).toBe("");
  });
});

describe("chapterPath", () => {
  it("gives entry paths for chapters and the root for the rest", () => {
    expect(chapterPath("proekty")).toBe("/proekty/");
    expect(chapterPath("obo-mne")).toBe("/obo-mne/");
    expect(chapterPath("oglavlenie")).toBe("/#oglavlenie");
    expect(chapterPath("home")).toBe("/");
    expect(chapterPath(undefined)).toBe("/");
  });
});

describe("pagePath", () => {
  const inPage = (chapter?: string) => ({
    closest: () => (chapter ? { dataset: { chapter } } : null),
  });

  it("gives the path of the page that contains the element", () => {
    expect(pagePath(inPage("psihologiya"))).toBe("/psihologiya/");
    expect(pagePath(inPage("oglavlenie"))).toBe("/");
  });

  it("gives nothing outside a page", () => {
    expect(pagePath(inPage())).toBeUndefined();
    expect(pagePath(null)).toBeUndefined();
  });
});

describe("chapterTitle", () => {
  it("gives the entry title for chapters and the home title for the rest", () => {
    expect(chapterTitle("psihologiya")).toBe("Психология — Иван Книженцев");
    expect(chapterTitle("oglavlenie")).toBe(HOME_TITLE);
    expect(chapterTitle(undefined)).toBe(HOME_TITLE);
  });
});

describe("wheelDistance", () => {
  it("keeps pixel deltas along the dominant axis", () => {
    expect(wheelDistance({ deltaX: 2, deltaY: -60, deltaMode: 0 }, 800)).toBe(-60);
    expect(wheelDistance({ deltaX: 30, deltaY: 5, deltaMode: 0 }, 800)).toBe(30);
  });
  it("converts lines and pages to pixels", () => {
    expect(wheelDistance({ deltaX: 0, deltaY: 3, deltaMode: 1 }, 800)).toBe(48);
    expect(wheelDistance({ deltaX: 0, deltaY: -1, deltaMode: 2 }, 800)).toBe(-800);
  });
});

describe("canTurn", () => {
  it("refuses to go back from the first page and forward from the last", () => {
    expect(canTurn(0, -1, 23)).toBe(false);
    expect(canTurn(23, 1, 23)).toBe(false);
  });

  it("allows turns inside the book", () => {
    expect(canTurn(0, 1, 23)).toBe(true);
    expect(canTurn(2, -1, 23)).toBe(true);
    expect(canTurn(23, -1, 23)).toBe(true);
  });
});

describe("swipeDirection", () => {
  it("turns forward on a swipe up or right-to-left", () => {
    expect(swipeDirection(0, -100, 40)).toBe(1);
    expect(swipeDirection(-100, 5, 40)).toBe(1);
  });
  it("turns back on a swipe down or left-to-right", () => {
    expect(swipeDirection(0, 100, 40)).toBe(-1);
    expect(swipeDirection(100, -5, 40)).toBe(-1);
  });
  it("follows the dominant axis of a diagonal swipe", () => {
    expect(swipeDirection(100, -300, 40)).toBe(1);
    expect(swipeDirection(-300, 100, 40)).toBe(1);
  });
  it("ignores short movements", () => {
    expect(swipeDirection(30, -39, 40)).toBe(0);
  });
});

describe("keepsTouchForActivation", () => {
  const inside = (selector: string) => ({ closest: (s: string) => (s.includes(selector) ? {} : null) });
  it("keeps the browser's tap on links, buttons and fields", () => {
    expect(keepsTouchForActivation(inside("a[href]"))).toBe(true);
    expect(keepsTouchForActivation(inside("button"))).toBe(true);
    expect(keepsTouchForActivation(inside("input"))).toBe(true);
  });
  it("takes over the touch on plain page content", () => {
    expect(keepsTouchForActivation({ closest: () => null })).toBe(false);
    expect(keepsTouchForActivation(null)).toBe(false);
  });
});
