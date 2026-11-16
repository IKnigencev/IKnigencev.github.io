import { describe, expect, it } from "vitest";
import { PAGE_TAG, page } from "./helpers";

const MAX_PAPER_PAGES = 26;

const paperPages = [...page("index.html").matchAll(PAGE_TAG)].filter(
  ([tag]) => !/\b(cover|endpaper)\b/.test(/class="([^"]*)"/.exec(tag)?.[1] ?? ""),
);

describe("объём книги", () => {
  it(`укладывается в ${MAX_PAPER_PAGES} бумажных страниц`, () => {
    expect(paperPages.length).toBeLessThanOrEqual(MAX_PAPER_PAGES);
  });
});
