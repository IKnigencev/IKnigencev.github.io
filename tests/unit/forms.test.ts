import { describe, expect, it, vi } from "vitest";
import { isBot, sourceOf, submitForm, telegramLink, toFormBody, validate, type FormConfig } from "../../src/lib/forms";

const cfg: FormConfig = {
  action: "https://docs.google.com/forms/d/e/x/formResponse",
  fields: { name: "entry.1", contact: "entry.2", message: "entry.4", consent: "entry.5" },
};
const valid = { name: "Анна", contact: "@anna", message: "Есть проект", consent: "да" };

describe("validate", () => {
  it("requires consent", () => {
    expect(validate("request", { name: "А", contact: "@a", message: "м" })).toEqual(["consent"]);
  });

  it("lists every empty required field", () => {
    expect(validate("request", { name: " ", contact: "", message: "м", consent: "да" })).toEqual(["name", "contact"]);
  });

  it("requires goal for the meeting form", () => {
    expect(validate("meeting", { name: "А", contact: "@a", consent: "да" })).toEqual(["goal"]);
  });
});

describe("toFormBody", () => {
  it("renames known fields to entry ids and drops unknown ones", () => {
    const body = toFormBody(cfg, { ...valid, website: "spam", extra: "x" });
    expect(Object.fromEntries(body)).toEqual({
      "entry.1": "Анна",
      "entry.2": "@anna",
      "entry.4": "Есть проект",
      "entry.5": "да",
    });
  });
});

describe("isBot", () => {
  it("detects the honeypot", () => {
    expect(isBot({ website: "x" })).toBe(true);
    expect(isBot({})).toBe(false);
  });
});

describe("sourceOf", () => {
  it("joins page, referral and cover question", () => {
    const s = sourceOf({ pathname: "/ai/", search: "?ref=tg" }, 2);
    expect(s).toContain("/ai/");
    expect(s).toContain("tg");
    expect(s).toContain("q=2");
  });

  it("uses utm_source when there is no ref", () => {
    expect(sourceOf({ pathname: "/", search: "?utm_source=habr" })).toBe("/ utm_source=habr");
  });

  it("returns only the page when asked", () => {
    expect(sourceOf({ pathname: "/ai/", search: "?ref=tg" }, 2, true)).toBe("/ai/");
  });
});

describe("telegramLink", () => {
  it("encodes the prefilled text", () => {
    expect(telegramLink("Здравствуйте")).toBe(
      "https://t.me/iknigencev?text=%D0%97%D0%B4%D1%80%D0%B0%D0%B2%D1%81%D1%82%D0%B2%D1%83%D0%B9%D1%82%D0%B5",
    );
  });
});

describe("submitForm", () => {
  it("does not call fetch for a bot", async () => {
    const fetchImpl = vi.fn();
    expect(await submitForm(cfg, "request", { ...valid, website: "x" }, fetchImpl)).toBe("bot");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("does not call fetch for invalid fields", async () => {
    const fetchImpl = vi.fn();
    expect(await submitForm(cfg, "request", { name: "А" }, fetchImpl)).toBe("invalid");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("sends once while a submit is in flight", async () => {
    let release!: () => void;
    const fetchImpl = vi.fn(() => new Promise<Response>((r) => (release = () => r(new Response()))));
    const first = submitForm(cfg, "request", valid, fetchImpl);
    expect(await submitForm(cfg, "request", valid, fetchImpl)).toBe("busy");
    release();
    expect(await first).toBe("sent");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("posts without CORS to the form action", async () => {
    const fetchImpl = vi.fn(async () => new Response());
    await submitForm(cfg, "request", valid, fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith(cfg.action, expect.objectContaining({ method: "POST", mode: "no-cors" }));
  });

  it("reports a network error", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("offline");
    });
    expect(await submitForm(cfg, "request", valid, fetchImpl)).toBe("network-error");
  });
});
