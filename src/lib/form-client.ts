import { track } from "./analytics";
import { sourceOf, submitForm, validate, type FieldValues, type FormConfig, type FormKind } from "./forms";

const FIELD_ERROR: Record<string, string> = {
  consent: "Без согласия я не смогу сохранить заявку",
};

function readCoverIndex(): number | undefined {
  try {
    const saved = sessionStorage.getItem("cover-q");
    return saved === null ? undefined : Number(saved);
  } catch {
    return undefined;
  }
}

function collect(form: HTMLFormElement): FieldValues {
  const values: FieldValues = {};
  for (const [key, value] of new FormData(form)) values[key] = String(value);
  values.consent = values.consent ? "да" : "";
  return values;
}

function showErrors(form: HTMLFormElement, missing: string[]) {
  for (const slot of form.querySelectorAll<HTMLElement>("[data-error-for]")) {
    const field = slot.dataset.errorFor!;
    const isMissing = missing.includes(field);
    slot.textContent = isMissing ? (FIELD_ERROR[field] ?? "Заполните это поле") : "";
    form.elements.namedItem(field) instanceof Element &&
      (form.elements.namedItem(field) as Element).setAttribute("aria-invalid", String(isMissing));
  }
  if (missing.length) (form.elements.namedItem(missing[0]) as HTMLElement | null)?.focus();
}

function show(form: HTMLFormElement, state: "sent" | "error") {
  form.closest("[data-form-root]")?.setAttribute("data-state", state);
  const target = form.closest("[data-form-root]")?.querySelector<HTMLElement>(`[data-when="${state}"]`);
  target?.focus();
}

export function bindForm(form: HTMLFormElement) {
  if (form.dataset.bound) return;
  form.dataset.bound = "1";
  const kind = form.dataset.form as FormKind;
  const config = JSON.parse(form.dataset.config!) as FormConfig;
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]")!;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = collect(form);
    const pathname = form.closest<HTMLElement>("dialog")?.dataset.sourcePath || location.pathname;
    values.source = sourceOf({ pathname, search: location.search }, readCoverIndex(), kind === "meeting");
    showErrors(form, validate(kind, values));
    button.disabled = true;
    const result = await submitForm(config, kind, values);
    button.disabled = false;
    if (result === "invalid" || result === "busy") return;
    if (result === "network-error") return show(form, "error");
    if (result === "sent") track(kind === "meeting" ? "form-meeting" : `form-request-${values.topic || "drugoe"}`);
    show(form, "sent");
  });
}

export function bindAllForms() {
  document.querySelectorAll<HTMLFormElement>("form[data-form]").forEach(bindForm);
}
