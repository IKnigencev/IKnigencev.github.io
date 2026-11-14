import { describe, expect, it } from "vitest";
import { chapters } from "../../src/data/chapters";
import { PAGE_TAG, page } from "./helpers";

const MAX_PAPER_PAGES = 26;

const html = page("index.html");
const pages = [...html.matchAll(PAGE_TAG)].map(([tag], index) => ({
  index,
  chapter: /data-chapter="([^"]*)"/.exec(tag)?.[1] ?? "",
  left: tag.includes("page--left"),
  paper: !/\b(cover|endpaper)\b/.test(/class="([^"]*)"/.exec(tag)?.[1] ?? ""),
}));
const spreadOf = (index: number) => Math.ceil(index / 2);
const spreads = Map.groupBy(pages, (p) => spreadOf(p.index));
const startsOnLeft = [...chapters.map((c) => c.id), "obo-mne"];

describe("развороты книги", () => {
  it("ставит обложку одну справа, дальше пары «левая, правая»", () => {
    expect(spreads.get(0)?.length).toBe(1);
    for (const p of pages.slice(1)) expect(p.left, `страница ${p.index}`).toBe(p.index % 2 === 1);
  });

  for (const chapter of startsOnLeft) {
    it(`начинает «${chapter}» на левой странице разворота`, () => {
      const first = pages.find((p) => p.chapter === chapter);
      expect(first, chapter).toBeDefined();
      expect(first!.left, `${chapter}: страница ${first!.index}`).toBe(true);
    });
  }

  it("не смешивает две главы на одном развороте", () => {
    for (const [spread, spreadPages] of spreads) {
      const paperChapters = new Set(spreadPages.filter((p) => p.paper).map((p) => p.chapter));
      expect(paperChapters.size, `разворот ${spread}: ${[...paperChapters].join(", ")}`).toBeLessThanOrEqual(1);
    }
  });

  it(`укладывается в ${MAX_PAPER_PAGES} бумажных страниц`, () => {
    expect(pages.filter((p) => p.paper).length).toBeLessThanOrEqual(MAX_PAPER_PAGES);
  });
});
