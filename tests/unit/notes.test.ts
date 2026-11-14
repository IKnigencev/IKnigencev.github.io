import { describe, expect, it } from "vitest";
import {
  bookNotePages,
  chapterNumber,
  ctaFor,
  freshnessLabel,
  nextChapter,
  notesSummary,
  plural,
  published,
  readingMinutes,
  relatedOther,
  type NoteMeta,
} from "../../src/lib/notes";

const note = (slug: string, date: string, rubric: NoteMeta["rubric"], draft = false): NoteMeta => ({
  slug,
  title: slug,
  date: new Date(date),
  rubric,
  draft,
});

const a = note("a", "2026-01-01", "razrabotka");
const b = note("b", "2026-02-01", "ai");
const c = note("c", "2026-03-01", "razrabotka");
const d = note("d", "2026-04-01", "znaniya");
const draft = note("x", "2026-05-01", "razrabotka", true);
const all = [b, draft, a, d, c];

describe("published", () => {
  it("drops drafts and sorts newest first", () => {
    expect(published(all).map((n) => n.slug)).toEqual(["d", "c", "b", "a"]);
  });

  it("keeps drafts when asked", () => {
    expect(published(all, true).map((n) => n.slug)).toEqual(["x", "d", "c", "b", "a"]);
  });
});

describe("nextChapter", () => {
  it("prefers the next newer note of the same rubric", () => {
    expect(nextChapter(a, all)?.slug).toBe("c");
  });

  it("falls back to the next newer note of any rubric", () => {
    expect(nextChapter(b, all)?.slug).toBe("c");
    expect(nextChapter(c, all)?.slug).toBe("d");
  });

  it("gives the newest note the previous one, ignoring drafts", () => {
    expect(nextChapter(d, all)?.slug).toBe("c");
  });

  it("returns null when the note is alone", () => {
    expect(nextChapter(a, [a, draft])).toBeNull();
  });
});

describe("relatedOther", () => {
  it("returns the freshest note of another rubric that is not the next chapter", () => {
    expect(relatedOther(a, all)?.slug).toBe("d");
    expect(relatedOther(c, all)?.slug).toBe("b");
  });

  it("returns null when there is no other rubric", () => {
    expect(relatedOther(a, [a, c])).toBeNull();
  });
});

describe("ctaFor", () => {
  it("maps rubrics to default actions", () => {
    expect(ctaFor(a)).toEqual({ label: "Обсудить проект", href: "/razrabotka/#zayavka" });
    expect(ctaFor(b)).toEqual({ label: "Настроить агентов", href: "/razrabotka/#zayavka" });
    expect(ctaFor(note("p", "2026-01-01", "psihologiya"))).toEqual({ label: "Познакомиться", href: "/psihologiya/#vstrecha" });
    expect(ctaFor(d)).toEqual({ label: "Узнать о Заначке", href: "/proekty/" });
  });

  it("uses the note's own cta when set", () => {
    const cta = { label: "Своё", href: "/x/" };
    expect(ctaFor({ ...a, cta })).toEqual(cta);
  });
});

describe("chapterNumber", () => {
  it("numbers published notes oldest first from 1", () => {
    expect(chapterNumber(a, all)).toBe(1);
    expect(chapterNumber(d, all)).toBe(4);
  });

  it("numbers a draft being previewed after the published notes it follows", () => {
    expect(chapterNumber(draft, all)).toBe(5);
  });
});

describe("notesSummary", () => {
  it("counts only published notes", () => {
    expect(notesSummary([a, b, draft], new Date("2026-02-11")).count).toBe(2);
    expect(notesSummary([a, b, draft], new Date("2026-02-11")).daysSinceLast).toBe(10);
  });

  it("returns null age for an empty list", () => {
    expect(notesSummary([], new Date()).daysSinceLast).toBeNull();
  });
});

describe("readingMinutes", () => {
  it("is at least one minute", () => {
    expect(readingMinutes("")).toBe(1);
  });

  it("counts 180 words per minute", () => {
    expect(readingMinutes(Array(360).fill("слово").join(" "))).toBe(2);
  });
});

describe("plural", () => {
  const forms: [string, string, string] = ["глава", "главы", "глав"];
  it.each([
    [1, "1 глава"],
    [2, "2 главы"],
    [5, "5 глав"],
    [11, "11 глав"],
    [21, "21 глава"],
  ])("%i", (n, expected) => {
    expect(plural(n, forms)).toBe(expected);
  });
});

describe("freshnessLabel", () => {
  const now = new Date("2026-11-14T12:00:00Z");
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

  it("says today for the same day", () => {
    expect(freshnessLabel(daysAgo(0), now)).toBe("сегодня");
  });

  it("counts days up to 45", () => {
    expect(freshnessLabel(daysAgo(1), now)).toBe("1 день назад");
    expect(freshnessLabel(daysAgo(45), now)).toBe("45 дней назад");
  });

  it("switches to month and year after 45 days", () => {
    expect(freshnessLabel(daysAgo(46), now)).toBe("в сентябре 2026");
  });
});

describe("notes published on the same day", () => {
  const sameDay = ["p", "q", "r"].map((slug, i) => note(slug, "2026-11-14", (["razrabotka", "ai", "znaniya"] as const)[i]));

  it("numbers every chapter once", () => {
    expect(sameDay.map((n) => chapterNumber(n, sameDay)).sort()).toEqual([1, 2, 3]);
  });

  it("walks through all chapters without a loop", () => {
    const byNumber = [...sameDay].sort((x, y) => chapterNumber(x, sameDay) - chapterNumber(y, sameDay));
    expect(nextChapter(byNumber[0], sameDay)?.slug).toBe(byNumber[1].slug);
    expect(nextChapter(byNumber[1], sameDay)?.slug).toBe(byNumber[2].slug);
    expect(nextChapter(byNumber[2], sameDay)?.slug).toBe(byNumber[1].slug);
  });
});

describe("bookNotePages", () => {
  const many = Array.from({ length: 7 }, (_, i) => note(`n${i}`, `2026-0${i + 1}-01`, "razrabotka"));

  it("показывает в книге не больше пяти последних заметок", () => {
    const pages = bookNotePages(many);
    expect(pages.flat().map((n) => n.slug)).toEqual(["n0", "n1", "n2", "n3", "n4"]);
  });

  it("раскладывает заметки на нечётное число страниц без пустых", () => {
    for (let count = 0; count <= 7; count++) {
      const pages = bookNotePages(many.slice(0, count));
      expect(pages.length % 2, `заметок ${count}`).toBe(1);
      if (count > 0) expect(pages.every((p) => p.length > 0 && p.length <= 2), `заметок ${count}`).toBe(true);
    }
  });

  it("оставляет одну пустую страницу, если заметок нет", () => {
    expect(bookNotePages([])).toEqual([[]]);
  });
});
