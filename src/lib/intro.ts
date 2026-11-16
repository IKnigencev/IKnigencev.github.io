const OPEN_START = 0.02;
const OPEN_END = 0.85;
const TURN_END = 0.65;
const SETTLE_START = 0.55;
const FOLLOW = 0.075;
const PHONE_QUERY = "(max-width: 720px)";
const LOW_LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 500px)";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const phase = (progress: number, start: number, end: number) => easeInOutCubic(clamp((progress - start) / (end - start)));

type IntroJump = (progress: number, behavior: ScrollBehavior) => void;
let jumpTo: IntroJump | null = null;

function buildIntro(cover: HTMLElement, endpaper: HTMLElement, titul: HTMLElement): HTMLElement {
  const intro = document.createElement("section");
  intro.className = "intro";
  intro.setAttribute("aria-label", "Обложка книги");
  intro.innerHTML =
    '<div class="intro__stick"><div class="intro__book">' +
    '<div class="intro__board"></div>' +
    '<div class="intro__edge intro__edge--fore"></div>' +
    '<div class="intro__edge intro__edge--foot"></div>' +
    '<div class="intro__leaf"><div class="intro__face intro__face--front" tabindex="0"></div><div class="intro__face intro__face--back"></div></div>' +
    '<div class="intro__under"></div>' +
    '</div><p class="intro__hint" aria-hidden="true">Прокрутите, чтобы открыть</p></div>';
  intro.querySelector(".intro__face--front")!.append(cover);
  intro.querySelector(".intro__face--back")!.append(endpaper);
  intro.querySelector(".intro__under")!.append(titul);
  return intro;
}

export function introPageTop(page: HTMLElement): number | null {
  const intro = page.closest<HTMLElement>(".intro");
  if (!intro) return null;
  const box = intro.getBoundingClientRect();
  return page.dataset.chapter === "titul" ? box.bottom - innerHeight : box.top;
}

export function scrollToIntroPage(page: HTMLElement, behavior: ScrollBehavior): boolean {
  if (!jumpTo || !page.closest(".intro")) return false;
  jumpTo(page.dataset.chapter === "titul" ? 1 : 0, behavior);
  return true;
}

export function initIntro(): void {
  const book = document.getElementById("book");
  const stage = document.querySelector<HTMLElement>(".stage");
  if (!book || !stage || matchMedia("(prefers-reduced-motion: reduce)").matches || matchMedia(LOW_LANDSCAPE_QUERY).matches)
    return;
  const cover = book.querySelector<HTMLElement>(".page.cover");
  const endpaper = cover?.nextElementSibling;
  const titul = book.querySelector<HTMLElement>('.page[data-chapter="titul"]');
  if (!cover || !(endpaper instanceof HTMLElement) || !endpaper.classList.contains("endpaper") || !titul) return;

  const intro = buildIntro(cover, endpaper, titul);
  stage.before(intro);
  const stick = intro.querySelector<HTMLElement>(".intro__stick")!;
  const front = intro.querySelector<HTMLElement>(".intro__face--front")!;
  const bar = document.querySelector<HTMLElement>("header.bar");
  const phone = matchMedia(PHONE_QUERY);
  const barHeight = () => bar?.getBoundingClientRect().height ?? 0;
  const run = () => intro.offsetHeight - stick.offsetHeight;

  let target = 0;
  let current = 0;
  let frame = 0;
  let bottomOverhang = 0;

  const paint = () => {
    const opened = phase(current, OPEN_START, OPEN_END) > 0.9999;
    const open = opened ? 1 : phase(current, OPEN_START, OPEN_END);
    const turn = opened ? 1 : phase(current, OPEN_START, TURN_END);
    const settle = opened ? 1 : phase(current, SETTLE_START, OPEN_END);
    intro.style.setProperty("--open", open.toFixed(4));
    intro.style.setProperty("--turn", turn.toFixed(4));
    intro.style.setProperty("--settle", settle.toFixed(4));
    intro.style.setProperty("--lift", Math.sin(Math.PI * turn).toFixed(4));
    intro.style.setProperty("--spread", phone.matches ? "0" : (turn * (1 - settle)).toFixed(4));
    intro.toggleAttribute("data-open", opened);
  };
  const tick = () => {
    current += (target - current) * FOLLOW;
    if (Math.abs(target - current) < 0.0005) current = target;
    paint();
    frame = current === target ? 0 : requestAnimationFrame(tick);
  };
  const snap = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    current = target;
    paint();
  };
  const measure = () => {
    const box = intro.getBoundingClientRect();
    const distance = run();
    target = distance > 0 ? clamp((barHeight() - box.top) / distance) : 1;
    if (target >= OPEN_END || box.bottom + bottomOverhang <= barHeight() + 2) snap();
    else if (!frame) frame = requestAnimationFrame(tick);
  };
  const layout = () => {
    const style = getComputedStyle(intro);
    const px = (name: string) => parseFloat(style.getPropertyValue(name)) || 0;
    const pageWidth = book.clientWidth;
    const rimX = px("--rim-x");
    const rimY = px("--rim-y");
    const top = px("--intro-gap") + rimY;
    const stickHeight = stick.clientHeight;
    const coverHeight = pageWidth * px("--page-ratio");
    const pageHeight = Math.max(coverHeight, stickHeight - top);
    const spreadWidth = (phone.matches ? 1 : 2) * pageWidth + 2 * rimX;
    const fit = Math.min(
      1,
      (stickHeight - 2 * px("--intro-pad-y")) / (coverHeight + 2 * rimY),
      (document.documentElement.clientWidth - 2 * px("--intro-pad-x")) / spreadWidth,
    );
    bottomOverhang = top + pageHeight - stickHeight;
    intro.style.setProperty("--page-w", `${pageWidth}px`);
    intro.style.setProperty("--page-h", `${pageHeight}px`);
    intro.style.setProperty("--cover-h", `${coverHeight}px`);
    intro.style.setProperty("--board-y", ((coverHeight + 2 * rimY) / (pageHeight + 2 * rimY)).toFixed(4));
    intro.style.setProperty("--fit", fit.toFixed(4));
    intro.style.setProperty("--rise", `${(stickHeight / 2 - top - coverHeight / 2).toFixed(1)}px`);
    intro.style.setProperty("--tail", `${bottomOverhang.toFixed(1)}px`);
    measure();
  };

  jumpTo = (progress, behavior) => {
    const top = scrollY + intro.getBoundingClientRect().top - barHeight() + progress * run();
    scrollTo({ top, behavior });
    if (behavior === "smooth") return;
    target = progress;
    snap();
  };

  const openBook = () => {
    jumpTo?.(1, "smooth");
    const heading = titul.querySelector<HTMLElement>("h2");
    if (!heading) return;
    if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  };
  front.addEventListener("click", (event) => {
    if (!(event.target instanceof Element && event.target.closest("a"))) openBook();
  });
  front.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target === front) openBook();
  });

  let relayout = 0;
  const scheduleLayout = () => {
    relayout ||= requestAnimationFrame(() => {
      relayout = 0;
      layout();
    });
  };

  addEventListener("scroll", measure, { passive: true });
  addEventListener("resize", scheduleLayout);
  visualViewport?.addEventListener("resize", scheduleLayout);
  new ResizeObserver(scheduleLayout).observe(book);
  layout();
  snap();
}
