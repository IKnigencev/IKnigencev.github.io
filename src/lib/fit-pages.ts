export type OptionalBlock = { priority: number; show(): void; hide(): void };

export function fitByPriority(blocks: OptionalBlock[], overflows: () => boolean): void {
  blocks.forEach((block) => block.show());
  for (const block of [...blocks].sort((a, b) => a.priority - b.priority)) {
    if (!overflows()) return;
    block.hide();
  }
}

function fitPage(page: HTMLElement): void {
  if (page.clientHeight === 0) return;
  const blocks = [...page.querySelectorAll<HTMLElement>("[data-fit]")].map((el) => ({
    priority: Number(el.dataset.fit),
    show: () => {
      el.hidden = false;
    },
    hide: () => {
      el.hidden = true;
    },
  }));
  fitByPriority(blocks, () => contentOverflows(page));
}

function contentOverflows(page: HTMLElement): boolean {
  const limit = page.clientHeight - parseFloat(getComputedStyle(page).paddingBottom) + 1;
  return [...page.children].some(
    (child) => child instanceof HTMLElement && child.offsetTop + child.offsetHeight > limit,
  );
}

export function fitOptionalBlocks(root: HTMLElement): void {
  const pages = [...root.querySelectorAll<HTMLElement>(".page__in")].filter((page) => page.querySelector("[data-fit]"));
  if (pages.length === 0) return;
  const observer = new ResizeObserver((entries) => entries.forEach(({ target }) => fitPage(target as HTMLElement)));
  pages.forEach((page) => observer.observe(page));
  const fitAll = () => pages.forEach(fitPage);
  document.fonts?.ready.then(fitAll);
  document.fonts?.addEventListener("loadingdone", fitAll);
}
