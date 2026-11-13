import { contacts } from "../data/contacts";

export type FormKind = "request" | "meeting";
export type FormConfig = { action: string; fields: Record<string, string> };
export type FieldValues = Record<string, string>;
export type SubmitResult = "sent" | "invalid" | "bot" | "busy" | "network-error";

const REQUIRED: Record<FormKind, string[]> = {
  request: ["name", "contact", "message", "consent"],
  meeting: ["name", "contact", "goal", "consent"],
};

const HONEYPOT = "website";

let inFlight = false;

export function validate(kind: FormKind, v: FieldValues): string[] {
  return REQUIRED[kind].filter((field) => !v[field]?.trim());
}

export function toFormBody(cfg: FormConfig, v: FieldValues): URLSearchParams {
  const body = new URLSearchParams();
  for (const [field, entry] of Object.entries(cfg.fields)) {
    if (v[field] !== undefined) body.append(entry, v[field]);
  }
  return body;
}

export function isBot(v: FieldValues): boolean {
  return Boolean(v[HONEYPOT]?.trim());
}

export function sourceOf(loc: { pathname: string; search: string }, coverIndex?: number, pathOnly = false): string {
  if (pathOnly) return loc.pathname;
  const params = new URLSearchParams(loc.search);
  const ref = params.get("ref");
  const utm = params.get("utm_source");
  const parts = [loc.pathname];
  if (ref) parts.push(`ref=${ref}`);
  else if (utm) parts.push(`utm_source=${utm}`);
  if (coverIndex !== undefined) parts.push(`q=${coverIndex}`);
  return parts.join(" ");
}

export function telegramLink(text: string): string {
  return `${contacts.telegramUrl}?text=${encodeURIComponent(text)}`;
}

export async function submitForm(
  cfg: FormConfig,
  kind: FormKind,
  v: FieldValues,
  fetchImpl: typeof fetch = fetch,
): Promise<SubmitResult> {
  if (isBot(v)) return "bot";
  if (validate(kind, v).length) return "invalid";
  if (inFlight) return "busy";
  inFlight = true;
  try {
    await fetchImpl(cfg.action, { method: "POST", mode: "no-cors", body: toFormBody(cfg, v) });
    return "sent";
  } catch {
    return "network-error";
  } finally {
    inFlight = false;
  }
}
