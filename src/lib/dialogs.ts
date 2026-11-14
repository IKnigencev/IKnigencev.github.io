import { track } from "./analytics";
import { pagePath } from "./book";

const DIALOG_IDS = ["zayavka", "vstrecha"];
const DIALOG_FOR: Record<string, string> = { request: "zayavka", meeting: "vstrecha" };

export function openDialog(): HTMLDialogElement | null {
  return document.querySelector<HTMLDialogElement>("dialog[open]");
}

export function initDialogs(): void {
  const dialogs = DIALOG_IDS.map((id) => document.getElementById(id)).filter(
    (el): el is HTMLDialogElement => el instanceof HTMLDialogElement,
  );
  if (!dialogs.length) return;
  let opener: HTMLElement | null = null;
  let pressedOn: EventTarget | null = null;
  let hashBeforeOpen = "";

  const focusFallback = () => {
    const book = document.getElementById("book");
    if (!book) return;
    if (!book.hasAttribute("tabindex")) book.setAttribute("tabindex", "-1");
    book.focus({ preventScroll: true });
  };

  const show = (dialog: HTMLDialogElement, topic?: string, sourcePath?: string) => {
    if (dialog.open) return;
    if (sourcePath) dialog.dataset.sourcePath = sourcePath;
    else delete dialog.dataset.sourcePath;
    hashBeforeOpen = DIALOG_IDS.includes(location.hash.slice(1)) ? "" : location.hash;
    const select = dialog.querySelector<HTMLSelectElement>("select[name=topic]");
    if (select) select.value = topic && [...select.options].some((o) => o.value === topic) ? topic : "razrabotka";
    for (const element of dialog.querySelectorAll<HTMLElement>("[data-topic-texts]")) {
      const texts = JSON.parse(element.dataset.topicTexts!) as Record<string, string>;
      element.textContent = texts[select?.value ?? ""] ?? element.dataset.defaultText!;
    }
    const heading = dialog.querySelector<HTMLElement>("h2[data-topic-texts]");
    if (heading) dialog.setAttribute("aria-label", heading.textContent ?? "");
    dialog.showModal();
    history.replaceState(history.state, "", `${location.pathname}#${dialog.id}`);
  };

  for (const dialog of dialogs) {
    dialog.addEventListener("close", () => {
      if (location.hash === `#${dialog.id}`) history.replaceState(history.state, "", location.pathname + hashBeforeOpen);
      const returnTo = opener;
      opener = null;
      requestAnimationFrame(() => (returnTo ? returnTo.focus() : focusFallback()));
    });
    dialog.addEventListener("pointerdown", (event) => {
      pressedOn = event.target;
    });
    dialog.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const backdropClick = event.target === dialog && pressedOn === dialog;
      pressedOn = null;
      if (backdropClick || target?.closest("[data-dialog-close]")) dialog.close();
    });
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-dialog]") : null;
    const dialog = trigger ? document.getElementById(DIALOG_FOR[trigger.dataset.dialog ?? ""] ?? "") : null;
    if (!trigger || !(dialog instanceof HTMLDialogElement)) return;
    event.preventDefault();
    opener = trigger;
    const sourcePath = pagePath(trigger);
    if (!dialog.open) track(dialog.id === "vstrecha" ? "form-open-meeting" : `form-open-${trigger.dataset.topic || "razrabotka"}`, sourcePath);
    show(dialog, trigger.dataset.topic, sourcePath);
  });

  const openFromHash = () => {
    const dialog = dialogs.find((d) => `#${d.id}` === location.hash);
    if (dialog) show(dialog);
  };
  addEventListener("hashchange", openFromHash);
  openFromHash();
}
