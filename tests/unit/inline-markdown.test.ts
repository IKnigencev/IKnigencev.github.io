import { describe, expect, it } from "vitest";
import { renderInline } from "../../src/lib/inline-markdown";

describe("renderInline", () => {
  it("renders links and emphasis", () => {
    expect(renderInline("См. [статью](https://example.com/a?b=1&c=2) и *курсив*")).toBe(
      'См. <a href="https://example.com/a?b=1&amp;c=2">статью</a> и <em>курсив</em>',
    );
  });

  it("allows site-relative links", () => {
    expect(renderInline("[глава](/zametki/x/)")).toBe('<a href="/zametki/x/">глава</a>');
  });

  it("escapes raw HTML", () => {
    expect(renderInline('<img src=x onerror="alert(1)">')).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("выводит код в обратных кавычках как <code> с экранированием и без разметки внутри", () => {
    expect(renderInline("Заголовок `Idempotency-Key` и `<b>*не курсив*</b>`")).toBe(
      "Заголовок <code>Idempotency-Key</code> и <code>&lt;b&gt;*не курсив*&lt;/b&gt;</code>",
    );
  });

  it("выводит код внутри текста ссылки", () => {
    expect(renderInline("[`x`](/a/)")).toBe('<a href="/a/"><code>x</code></a>');
  });

  it("drops links with unsafe schemes and keeps their text", () => {
    expect(renderInline("[жми](javascript:alert(1))")).toBe("жми");
  });
});
