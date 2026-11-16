import { describe, expect, it } from "vitest";
import {
  activeChapters,
  chapterLabel,
  chapterPath,
  chapterTitle,
  entryFromHash,
  entryFromPath,
  pagePath,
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
