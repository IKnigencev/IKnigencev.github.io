const OPEN_START = 0.06;
const OPEN_END = 0.9;
const FOLLOW = 0.075;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function buildIntro(cover: HTMLElement, endpaper: HTMLElement, titul: HTMLElement): HTMLElement {
  const intro = document.createElement("section");
  intro.className = "intro";
  intro.setAttribute("aria-label", "Обложка книги");
  intro.innerHTML =
    '<div class="intro__stick"><div class="intro__book">' +
    '<div class="intro__board"></div>' +
    '<div class="intro__edge intro__edge--fore"></div>' +
    '<div class="intro__edge intro__edge--foot"></div>' +
    '<div class="intro__under"></div>' +
    '<div class="intro__leaf"><div class="intro__face intro__face--front"></div><div class="intro__face intro__face--back"></div></div>' +
    '</div><p class="intro__hint" aria-hidden="true">Прокрутите, чтобы открыть</p></div>';
  intro.querySelector(".intro__under")!.append(titul);
  intro.querySelector(".intro__face--front")!.append(cover);
  intro.querySelector(".intro__face--back")!.append(endpaper);
  return intro;
}

export function initIntro(): void {
  const book = document.getElementById("book");
  const stage = document.querySelector<HTMLElement>(".stage");
  if (!book || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cover = book.querySelector<HTMLElement>(".page.cover");
  const endpaper = cover?.nextElementSibling;
  const titul = book.querySelector<HTMLElement>('.page[data-chapter="titul"]');
  if (!cover || !(endpaper instanceof HTMLElement) || !endpaper.classList.contains("endpaper") || !titul) return;

  const intro = buildIntro(cover, endpaper, titul);
  stage.before(intro);
  const stick = intro.querySelector<HTMLElement>(".intro__stick")!;
  const bar = document.querySelector<HTMLElement>("header.bar");

  let target = 0;
  let current = 0;
  let frame = 0;

  const paint = () => {
    const open = easeInOutCubic(clamp((current - OPEN_START) / (OPEN_END - OPEN_START)));
    intro.style.setProperty("--open", open.toFixed(4));
    intro.style.setProperty("--lift", Math.sin(Math.PI * open).toFixed(4));
  };
  const tick = () => {
    current += (target - current) * FOLLOW;
    if (Math.abs(target - current) < 0.0005) current = target;
    paint();
    frame = current === target ? 0 : requestAnimationFrame(tick);
  };
  const measure = () => {
    document.documentElement.style.setProperty("--bar-h", `${bar?.offsetHeight ?? 0}px`);
    const rect = intro.getBoundingClientRect();
    const run = rect.height - stick.offsetHeight;
    target = run > 0 ? clamp(-rect.top / run) : 1;
    if (!frame) frame = requestAnimationFrame(tick);
  };

  addEventListener("scroll", measure, { passive: true });
  addEventListener("resize", measure);
  measure();
  current = target;
  paint();
}
