import { describe, expect, it } from "vitest";
import { PAGE_TAG, page } from "./helpers";

describe("глава «Заметки»", () => {
  it("свежая глава стоит на правой странице и не повторяется в списке", () => {
    const html = page("index.html");
    const starts = [...html.matchAll(PAGE_TAG)];
    const zametki = starts
      .map((match, i) => html.slice(match.index, starts[i + 1]?.index ?? html.indexOf('<script type="module"', match.index)))
      .filter((block) => block.includes('data-chapter="zametki"'))
      .join("\n");
    const fresh = zametki.match(/class="inlay__title">([^<]+)</)?.[1];
    expect(fresh).toBeTruthy();
    expect(zametki.split(fresh!).length - 1).toBe(1);
  });
});
