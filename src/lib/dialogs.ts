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

  const show = (dialog: HTMLDialogElement, topic?: string) => {
    if (dialog.open) return;
    const select = dialog.querySelector<HTMLSelectElement>("select[name=topic]");
    if (select) select.value = topic && [...select.options].some((o) => o.value === topic) ? topic : "razrabotka";
    dialog.showModal();
    history.replaceState(history.state, "", `${location.pathname}#${dialog.id}`);
  };

  for (const dialog of dialogs) {
    dialog.addEventListener("close", () => {
      if (location.hash === `#${dialog.id}`) history.replaceState(history.state, "", location.pathname);
      opener?.focus();
      opener = null;
    });
    dialog.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (event.target === dialog || target?.closest("[data-dialog-close]")) dialog.close();
    });
  }

  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-dialog]") : null;
    const dialog = trigger ? document.getElementById(DIALOG_FOR[trigger.dataset.dialog ?? ""] ?? "") : null;
    if (!trigger || !(dialog instanceof HTMLDialogElement)) return;
    event.preventDefault();
    opener = trigger;
    show(dialog, trigger.dataset.topic);
  });

  const openFromHash = () => {
    const dialog = dialogs.find((d) => `#${d.id}` === location.hash);
    if (dialog) show(dialog);
  };
  addEventListener("hashchange", openFromHash);
  openFromHash();
}
