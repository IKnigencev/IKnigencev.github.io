import { describe, expect, it } from "vitest";
import { fitByPriority } from "../../src/lib/fit-pages";

function blocks(sizes: Record<string, { priority: number; height: number }>, room: number) {
  const shown = new Set(Object.keys(sizes));
  const list = Object.entries(sizes).map(([name, { priority }]) => ({
    priority,
    show: () => shown.add(name),
    hide: () => shown.delete(name),
  }));
  const used = () => [...shown].reduce((sum, name) => sum + sizes[name].height, 0);
  return { list, shown, overflows: () => used() > room };
}

describe("fitByPriority", () => {
  const sizes = {
    aside: { priority: 1, height: 30 },
    row5: { priority: 2, height: 20 },
    row4: { priority: 3, height: 20 },
  };

  it("ничего не скрывает, если всё помещается", () => {
    const { list, shown, overflows } = blocks(sizes, 100);
    fitByPriority(list, overflows);
    expect([...shown].sort()).toEqual(["aside", "row4", "row5"]);
  });

  it("скрывает блоки по одному, начиная с наименее важного, пока есть переполнение", () => {
    const { list, shown, overflows } = blocks(sizes, 45);
    fitByPriority(list, overflows);
    expect([...shown].sort()).toEqual(["row4", "row5"]);
    const tight = blocks(sizes, 20);
    fitByPriority(tight.list, tight.overflows);
    expect([...tight.shown]).toEqual(["row4"]);
  });

  it("возвращает скрытые блоки, когда места стало больше", () => {
    const { list, shown, overflows } = blocks(sizes, 45);
    fitByPriority(list, overflows);
    fitByPriority(list, () => false);
    expect([...shown].sort()).toEqual(["aside", "row4", "row5"]);
  });
});
