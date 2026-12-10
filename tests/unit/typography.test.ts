import { describe, expect, it } from "vitest";
import remarkTypography from "../../src/lib/remark-typography";

const NBSP = " ";

const run = (value: string) => {
  const tree = { type: "root", children: [{ type: "text", value }] };
  remarkTypography()(tree as never);
  return tree.children[0].value;
};

describe("типографский remark-плагин", () => {
  it("склеивает предлог со следующим словом неразрывным пробелом", () => {
    expect(run("Глава о том, как в коде живёт смысл")).toBe(`Глава о${NBSP}том, как в${NBSP}коде живёт смысл`);
  });

  it("склеивает каждый короткий предлог в строке", () => {
    expect(run("записи о людях и решениях")).toBe(`записи о${NBSP}людях и${NBSP}решениях`);
  });

  it("не трогает предлог в конце строки и слова без пробела после", () => {
    expect(run("смысл остался в")).toBe("смысл остался в");
  });
});
