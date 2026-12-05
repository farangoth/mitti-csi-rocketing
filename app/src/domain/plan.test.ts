import { describe, expect, it } from "vitest";
import { applyChange, keyDatesFrom, PlanError } from "./plan";
import { generatePlan } from "../engine/generator";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { referenceSetup } from "../engine/fixtures";

const plan = () => generatePlan(ONBOARDING_TEMPLATE, referenceSetup("Standard"));
const ctx = (today = "2026-12-14") => ({ today, projectStart: referenceSetup("Standard").startDate });
const first = (tasks: ReturnType<typeof plan>["tasks"]) => tasks.find((t) => t.status === "Ready" && t.kind !== "milestone")!;

describe("status rules (5.7)", () => {
  it("needs a reason to block or cancel", () => {
    const p = plan(), t = first(p.tasks);
    expect(() => applyChange(p.tasks, t.key, { status: "Blocked" }, ctx())).toThrow(PlanError);
    expect(() => applyChange(p.tasks, t.key, { status: "Cancelled", reason: "  " }, ctx())).toThrow(/Say why/);
    const r = applyChange(p.tasks, t.key, { status: "Blocked", reason: "Waiting for access" }, ctx());
    expect(r.tasks.find((x) => x.key === t.key)!.reason).toBe("Waiting for access");
  });
  it("stamps today when a task starts and when it is done, and clears the reason", () => {
    const p = plan(), t = first(p.tasks);
    const a = applyChange(p.tasks, t.key, { status: "Blocked", reason: "x" }, ctx());
    const b = applyChange(a.tasks, t.key, { status: "In progress" }, ctx("2026-12-14"));
    expect(b.tasks.find((x) => x.key === t.key)).toMatchObject({ status: "In progress", actualStart: "2026-12-14" });
    expect(b.tasks.find((x) => x.key === t.key)!.reason).toBeUndefined();
    const c = applyChange(b.tasks, t.key, { status: "Done" }, ctx("2026-12-16"));
    expect(c.tasks.find((x) => x.key === t.key)).toMatchObject({ status: "Done", actualEnd: "2026-12-16" });
  });
  it("makes a successor Ready when its predecessors are Done, and Not started again on reopen", () => {
    const p = plan();
    const succ = p.tasks.find((t) => t.status === "Not started" && t.predecessors.length === 1 && p.tasks.find((x) => x.key === t.predecessors[0])!.status === "Ready")!;
    const pre = p.tasks.find((t) => t.key === succ.predecessors[0])!;
    expect(pre.status).toBe("Ready");
    const done = applyChange(p.tasks, pre.key, { status: "Done" }, ctx());
    expect(done.tasks.find((t) => t.key === succ.key)!.status).toBe("Ready");
    const reopen = applyChange(done.tasks, pre.key, { status: "In progress" }, ctx());
    expect(reopen.tasks.find((t) => t.key === succ.key)!.status).toBe("Not started");
  });
});

describe("rescheduling (5.8)", () => {
  it("moves successors when a duration grows, and leaves earlier tasks alone", () => {
    const p = plan(), t = p.tasks.find((x) => x.kind === "task" && x.duration >= 1 && p.tasks.some((y) => y.predecessors.includes(x.key)))!;
    const r = applyChange(p.tasks, t.key, { duration: t.duration + 3 }, ctx());
    const moved = r.tasks.find((x) => x.key === t.key)!;
    expect(moved.end > t.end).toBe(true);
    const succ = r.tasks.find((x) => x.predecessors.includes(t.key))!;
    expect(succ.start >= moved.end).toBe(true);
    expect(r.changed.length).toBeGreaterThan(1);
    expect(r.before.map((x) => x.key)).toEqual(r.changed.map((x) => x.key));
    expect(r.tasks.filter((x) => x.end < t.start).every((x) => JSON.stringify(x) === JSON.stringify(p.tasks.find((y) => y.key === x.key))));
  });
  it("keeps the baseline when dates move, so slippage shows as delay", () => {
    const p = plan(), t = p.tasks.find((x) => x.kind === "task")!;
    const r = applyChange(p.tasks, t.key, { duration: t.duration + 5 }, ctx());
    expect(r.tasks.find((x) => x.key === t.key)!.baselineEnd).toBe(t.baselineEnd);
  });
  it("refuses a loop and a bad duration with a plain message", () => {
    const p = plan(), [a, b] = [p.tasks.find((t) => t.predecessors.length === 1)!, null];
    void b;
    const pre = a.predecessors[0]!;
    expect(() => applyChange(p.tasks, pre, { predecessors: [a.key] }, ctx())).toThrow(/loop/);
    expect(() => applyChange(p.tasks, a.key, { duration: 0 }, ctx())).toThrow(/whole number/);
    expect(() => applyChange(p.tasks, a.key, { predecessors: [a.key] }, ctx())).toThrow(/itself/);
  });
  it("sets duration from a new end date", () => {
    const p = plan(), t = p.tasks.find((x) => x.kind === "task" && x.duration >= 2)!;
    const r = applyChange(p.tasks, t.key, { end: t.end }, ctx());
    expect(r.changed).toHaveLength(0);
    expect(() => applyChange(p.tasks, t.key, { end: t.start }, ctx())).toThrow(/after the start/);
  });
});

describe("key dates after a change (D39)", () => {
  it("moves forecast and gap, keeps target and baseline", () => {
    const p = plan();
    const prev = { goLiveTarget: p.goLive.target ?? null, goLiveBaseline: p.goLive.baseline, handoverTarget: p.handover.target ?? null, handoverBaseline: p.handover.baseline, goLiveForecast: p.goLive.forecast, handoverForecast: p.handover.forecast };
    const same = keyDatesFrom(p.tasks, prev);
    expect(same.goLive.forecast).toBe(p.goLive.forecast);
    const t = p.tasks.find((x) => x.kind !== "milestone" && x.predecessors.length === 0)!;
    const r = applyChange(p.tasks, t.key, { duration: t.duration + 10 }, ctx());
    const k = keyDatesFrom(r.tasks, prev);
    expect(k.goLive.forecast > p.goLive.forecast).toBe(true);
    expect(k.goLive.baseline).toBe(p.goLive.baseline);
    expect(k.goLive.gap).toBeGreaterThan(p.goLive.gap);
  });
});
