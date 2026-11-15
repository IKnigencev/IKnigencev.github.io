const SPLIT_MARK = "data-split";
const REPEATED = ".page__head, .page__num";

export type Layout = { pages: HTMLElement[]; sourceOf: number[]; halfOf: number[] };

type Source = {
  page: HTMLElement;
  inner: HTMLElement | null;
  children: Element[];
  halves: { page: HTMLElement; inner: HTMLElement; children: Element[] }[];
};

function halvesOf(page: HTMLElement, inner: HTMLElement, children: Element[]): Source["halves"] {
  if (!children.some((child) => child.hasAttribute(SPLIT_MARK))) return [];
  const repeated = (selector: string) => children.filter((child) => child.matches(selector));
  const head = repeated(".page__head");
  const num = repeated(".page__num");
  const groups: Element[][] = [[]];
  for (const child of children) {
    if (child.matches(REPEATED)) continue;
    if (child.hasAttribute(SPLIT_MARK)) groups.push([]);
    else groups[groups.length - 1].push(child);
  }
  return groups.map((group, i) => {
    const shell = page.cloneNode(false) as HTMLElement;
    const shellInner = inner.cloneNode(false) as HTMLElement;
    if (i > 0) shell.removeAttribute("id");
    shell.append(shellInner);
    const clone = (els: Element[]) => els.map((el) => el.cloneNode(true) as Element);
    return { page: shell, inner: shellInner, children: [...clone(head), ...group, ...clone(num)] };
  });
}

export function createLayouts(originals: HTMLElement[]) {
  const sources: Source[] = originals.map((page) => {
    const inner = page.querySelector<HTMLElement>(":scope > .page__in");
    const children = inner ? [...inner.children] : [];
    return { page, inner, children, halves: inner ? halvesOf(page, inner, children) : [] };
  });

  const landscape = (): Layout => {
    for (const { inner, children, halves } of sources) if (inner && halves.length) inner.replaceChildren(...children);
    return { pages: [...originals], sourceOf: originals.map((_, i) => i), halfOf: originals.map(() => 0) };
  };

  const portrait = (): Layout => {
    const layout: Layout = { pages: [], sourceOf: [], halfOf: [] };
    sources.forEach(({ page, halves }, source) => {
      const parts = halves.length ? halves : [{ page, inner: null, children: [] }];
      parts.forEach((part, half) => {
        if (part.inner) part.inner.replaceChildren(...part.children);
        layout.pages.push(part.page);
        layout.sourceOf.push(source);
        layout.halfOf.push(half);
      });
    });
    return layout;
  };

  return { landscape, portrait };
}

export function numberPages(pages: HTMLElement[]): void {
  let number = 0;
  for (const page of pages) {
    if (page.matches(".cover, .endpaper")) continue;
    number++;
    const slot = page.querySelector<HTMLElement>(":scope > .page__in > .page__num");
    if (slot) slot.textContent = String(number);
  }
}
