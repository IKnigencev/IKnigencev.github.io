import { beforeEach, describe, expect, it } from "vitest";
import {
  bindTrackedClicks,
  drainPending,
  flushQueue,
  isAllowed,
  markChapterSeen,
  resetChapterViews,
  track,
  trackChapterView,
} from "../../src/lib/analytics";

type Pending = { __pendingEvents?: string[] };
type Counter = { count: (e: { path: string; title: string; event: boolean }) => void };
const g = globalThis as unknown as { goatcounter?: Counter; location?: { pathname: string } };

let sent: string[];
const counter: Counter = { count: (e) => sent.push(e.path) };

beforeEach(() => {
  sent = [];
  delete g.goatcounter;
  g.location = { pathname: "/" };
  flushQueue();
  sent = [];
  resetChapterViews();
});

describe("isAllowed", () => {
  it("allows every event outside the psychology chapter", () => {
    expect(isAllowed("tg-click-home", "/")).toBe(true);
  });

  it("allows only form-meeting on the psychology chapter", () => {
    expect(isAllowed("form-meeting", "/psihologiya/")).toBe(true);
    expect(isAllowed("tg-click-psihologiya", "/psihologiya/")).toBe(false);
    expect(isAllowed("calendar-open", "/psihologiya")).toBe(false);
  });
});

describe("track", () => {
  it("sends the event when the counter is loaded", () => {
    g.goatcounter = counter;
    track("resume-pdf");
    expect(sent).toEqual(["resume-pdf"]);
  });

  it("queues events until the counter loads", () => {
    track("cover-q-2");
    track("route-ai");
    expect(sent).toEqual([]);
    g.goatcounter = counter;
    flushQueue();
    expect(sent).toEqual(["cover-q-2", "route-ai"]);
  });

  it("drops events that are not allowed on the page", () => {
    g.location = { pathname: "/psihologiya/" };
    g.goatcounter = counter;
    track("tg-click-psihologiya");
    track("form-meeting");
    expect(sent).toEqual(["form-meeting"]);
  });
});

describe("drainPending", () => {
  it("tracks events left by inline scripts and empties the list", () => {
    const pg = globalThis as unknown as Pending;
    pg.__pendingEvents = ["cover-q-3"];
    g.goatcounter = counter;
    drainPending();
    expect(sent).toEqual(["cover-q-3"]);
    expect(pg.__pendingEvents).toEqual([]);
  });
});

describe("bindTrackedClicks", () => {
  const clickTracked = (listener: (e: unknown) => void, name: string, chapter?: string) => {
    const trigger = {
      dataset: { track: name },
      closest: (selector: string) => (selector === ".page" && chapter ? { dataset: { chapter } } : null),
    };
    listener({ target: { closest: () => trigger } });
  };

  it("evaluates the quiet rule at click time, not at bind time", () => {
    g.goatcounter = counter;
    let listener: (e: unknown) => void = () => {};
    bindTrackedClicks({ addEventListener: (_: string, fn: (e: unknown) => void) => (listener = fn) } as unknown as Document);
    g.location = { pathname: "/psihologiya/" };
    clickTracked(listener, "nav-zametki");
    clickTracked(listener, "form-meeting");
    expect(sent).toEqual(["form-meeting"]);
  });

  it("tracks clicks after the visitor leaves the quiet chapter", () => {
    g.goatcounter = counter;
    g.location = { pathname: "/psihologiya/" };
    let listener: (e: unknown) => void = () => {};
    bindTrackedClicks({ addEventListener: (_: string, fn: (e: unknown) => void) => (listener = fn) } as unknown as Document);
    g.location = { pathname: "/zametki/" };
    clickTracked(listener, "nav-zametki");
    expect(sent).toEqual(["nav-zametki"]);
  });
});

describe("bindTrackedClicks on a mixed spread", () => {
  it("uses the chapter of the clicked page instead of the address", () => {
    g.goatcounter = counter;
    g.location = { pathname: "/zametki/" };
    let listener: (e: unknown) => void = () => {};
    bindTrackedClicks({ addEventListener: (_: string, fn: (e: unknown) => void) => (listener = fn) } as unknown as Document);
    listener({
      target: {
        closest: () => ({
          dataset: { track: "nav-zametki" },
          closest: () => ({ dataset: { chapter: "psihologiya" } }),
        }),
      },
    });
    expect(sent).toEqual([]);
  });
});

describe("trackChapterView", () => {
  it("sends one view per chapter per visit", () => {
    g.goatcounter = counter;
    trackChapterView("/razrabotka/");
    trackChapterView("/razrabotka/");
    trackChapterView("/proekty/");
    expect(sent).toEqual(["/razrabotka/", "/proekty/"]);
  });

  it("does not count the chapter the visit started on", () => {
    g.goatcounter = counter;
    markChapterSeen("/razrabotka/");
    trackChapterView("/razrabotka/");
    expect(sent).toEqual([]);
  });

  it("stays quiet for the psychology chapter", () => {
    g.goatcounter = counter;
    trackChapterView("/psihologiya/");
    expect(sent).toEqual([]);
  });

  it("is a no-op without the counter", () => {
    expect(() => trackChapterView("/zametki/")).not.toThrow();
  });
});
