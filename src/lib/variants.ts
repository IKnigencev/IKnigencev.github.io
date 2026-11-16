const VARIANTS = [
  ["cards", "Карточки"],
  ["a", "А · одна книга"],
  ["b", "Б · стопка"],
] as const;
type Variant = (typeof VARIANTS)[number][0];

const DESKTOP_QUERY = "(min-width: 1024px)";
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function currentVariant(): Variant {
  const asked = new URLSearchParams(location.search).get("v");
  return VARIANTS.some(([id]) => id === asked) ? (asked as Variant) : "a";
}

function renderSwitcher(active: Variant): void {
  const nav = document.createElement("nav");
  nav.className = "variant-switch";
  nav.setAttribute("aria-label", "Вариант ленты");
  for (const [id, label] of VARIANTS) {
    const link = document.createElement("a");
    const url = new URL(location.href);
    url.searchParams.set("v", id);
    link.href = url.pathname + url.search;
    link.textContent = label;
    if (id === active) link.setAttribute("aria-current", "true");
    nav.append(link);
  }
  document.body.append(nav);
}

function groupIntoSpreads(book: HTMLElement, pairPages: boolean): HTMLElement[] {
  const pages = [...book.children].filter((el): el is HTMLElement => el.classList.contains("page"));
  const spreads: HTMLElement[] = [];
  let open: HTMLElement | null = null;
  for (const page of pages) {
    const startsSpread = !pairPages || !open || page.classList.contains("page--left");
    if (startsSpread) {
      open = document.createElement("div");
      open.className = "spread";
      spreads.push(open);
    }
    open!.append(page);
    if (!pairPages || page.classList.contains("page--right")) open = null;
  }
  book.replaceChildren(...spreads);
  return spreads;
}

export function initVariants(): void {
  const root = document.documentElement;
  const book = document.getElementById("book");
  if (!book || root.classList.contains("book-on")) return;
  const variant = currentVariant();
  root.dataset.v = variant;
  renderSwitcher(variant);
  if (variant === "cards") return;

  const desktop = matchMedia(DESKTOP_QUERY);
  desktop.addEventListener("change", () => location.reload());
  const spreads = variant === "b" ? groupIntoSpreads(book, desktop.matches) : [];

  let frame = 0;
  const paint = () => {
    frame = 0;
    const rect = book.getBoundingClientRect();
    const run = rect.height - innerHeight;
    root.style.setProperty("--read", (run > 0 ? clamp(-rect.top / run) : 0).toFixed(3));
    spreads.forEach((spread, i) => {
      const next = spreads[i + 1];
      if (!next) return;
      const a = spread.getBoundingClientRect();
      const b = next.getBoundingClientRect();
      spread.style.setProperty("--covered", clamp(1 - (b.top - a.top) / a.height).toFixed(3));
    });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  paint();
}
