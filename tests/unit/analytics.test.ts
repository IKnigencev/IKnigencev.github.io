import { beforeEach, describe, expect, it } from "vitest";
import { drainPending, flushQueue, isAllowed, track } from "../../src/lib/analytics";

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
