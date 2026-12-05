import { describe, expect, it } from "vitest";
import { generatePlan, SetupError } from "./generator";
import { ONBOARDING_TEMPLATE as T } from "./seed/onboarding";
import { referenceSetup, uc } from "./fixtures";
import { workdaysBetween } from "./workdays";
import type { Plan } from "./types";

const rowTasks = (p: Plan, rowKey: string) => p.tasks.filter((t) => t.rowKey === rowKey);
const one = (p: Plan, rowKey: string) => { const r = rowTasks(p, rowKey); expect(r).toHaveLength(1); return r[0]!; };
const byKey = (p: Plan) => new Map(p.tasks.map((t) => [t.key, t]));

describe("plan generator (3.5)", () => {
  const std = generatePlan(T, referenceSetup("Standard"));

  it("generates ordered keys that are stable and unique", () => {
    expect(std.tasks[0]!.key).toBe("AC-TEST-1-T001");
    expect(new Set(std.tasks.map((t) => t.key)).size).toBe(std.tasks.length);
  });
  it("starts on the project start and nothing starts before its predecessors end", () => {
    const m = byKey(std);
    expect(std.tasks[0]!.start).toBe("2027-01-04");
    for (const t of std.tasks) for (const p of t.predecessors) expect(t.start >= m.get(p)!.end, `${t.title} after ${m.get(p)!.title}`).toBe(true);
  });
  it("saves each task's end as its baseline", () => {
    for (const t of std.tasks) expect(t.baselineEnd).toBe(t.end);
  });
  it("sets Ready only on tasks with no open predecessors (P8b)", () => {
    expect(std.tasks.filter((t) => t.status === "Ready").map((t) => t.rowKey)).toEqual(["internal-sync"]);
  });
  it("uses D26 for durations: effort over 8, rounded up, minimum one day", () => {
    expect(one(std, "build-templates").duration).toBe(1); // 7.5 h
    expect(one(std, "kickoff-call").duration).toBe(1);
    const adv = generatePlan(T, referenceSetup("Advanced"));
    expect(one(adv, "build-templates").duration).toBe(2); // 15 h
    expect(one(std, "first-week-support").duration).toBe(5); // explicit
  });
  it("repeats the weekly status once per week of the tier duration, one week apart", () => {
    const w = rowTasks(std, "weekly-status");
    expect(w).toHaveLength(12);
    expect(w[0]!.title).toBe("Run the weekly status update (week 1)");
    expect(workdaysBetween(w[0]!.start, w[1]!.start)).toBe(5);
    expect(rowTasks(generatePlan(T, referenceSetup("Foundation")), "weekly-status")).toHaveLength(8);
  });
  it("does not make go-live wait for weekly status updates", () => {
    const m = byKey(std);
    const weeklyKeys = new Set(rowTasks(std, "weekly-status").map((t) => t.key));
    const ancestors = (k: string, seen = new Set<string>()): Set<string> => { for (const p of m.get(k)!.predecessors) if (!seen.has(p)) { seen.add(p); ancestors(p, seen); } return seen; };
    for (const a of ancestors(one(std, "golive").key)) expect(weeklyKeys.has(a)).toBe(false);
  });
  it("applies conditions: pilot rows exist for Standard and Advanced only", () => {
    expect(rowTasks(std, "run-pilot")).toHaveLength(1);
    const f = generatePlan(T, referenceSetup("Foundation"));
    expect(rowTasks(f, "run-pilot")).toHaveLength(0);
    // The absent pilot rows hand their predecessors on, so go-live readiness still waits for training.
    const m = byKey(f);
    const readiness = one(f, "check-golive-readiness");
    expect(readiness.predecessors.map((p) => m.get(p)!.rowKey)).toContain("train-end-users");
  });
  it("creates feature tasks only for features in scope (D37)", () => {
    expect(rowTasks(std, "define-issues")).toHaveLength(0);
    const adv = generatePlan(T, referenceSetup("Advanced"));
    expect(rowTasks(adv, "define-issues")).toHaveLength(1);
    expect(rowTasks(std, "configure-feature").map((t) => t.title)).toEqual(["Configure Inspections", "Configure Actions"]);
    expect(rowTasks(std, "train-analytics")).toHaveLength(1);
  });
  it("go-live waits for the build, and handover waits for every go-live", () => {
    const m = byKey(std);
    expect(one(std, "golive").predecessors.map((p) => m.get(p)!.rowKey)).toEqual(["check-golive-readiness"]);
    expect(one(std, "handed-over").end >= one(std, "golive").end).toBe(true);
  });
  it("adds add-on tasks that block the build review", () => {
    const p = generatePlan(T, referenceSetup("Standard", { addOns: ["sensors", "process-design"] }));
    expect(p.tasks.some((t) => t.title === "Configure sensors")).toBe(true);
    expect(p.tasks.some((t) => t.title === "Design the process for Food safety")).toBe(true);
    const m = byKey(p);
    expect(one(p, "review-build").predecessors.map((k) => m.get(k)!.rowKey)).toContain("addon-sensors");
  });
  it("skips an unknown add-on with a warning", () => {
    expect(generatePlan(T, referenceSetup("Standard", { addOns: ["nope"] })).warnings.join(" ")).toMatch(/nope/);
  });
});

describe("use cases, waves, and features per use case (D37, P8b)", () => {
  const two = (rollout: "single" | "staggeredUseCase", f1: string[] = ["Analytics", "Inspections"], f2: string[] = ["Analytics", "Inspections"]) =>
    referenceSetup("Standard", { rollout, useCases: [uc("a", "Food safety", f1), uc("b", "Site audits", f2)] });

  it("repeats per use case and names each task by its use case", () => {
    const p = generatePlan(T, two("single"));
    expect(rowTasks(p, "build-templates").map((t) => t.title)).toEqual(["Build templates for Food safety", "Build templates for Site audits"]);
    expect(rowTasks(p, "review-build").map((t) => t.title)).toEqual(["Review the build with the customer for Food safety", "Review the build with the customer for Site audits"]);
    expect(p.goLives).toHaveLength(2);
  });
  it("keeps full effort in a single rollout and reduces later waves in a staggered one", () => {
    const single = generatePlan(T, two("single"));
    expect(rowTasks(single, "build-templates").map((t) => t.effort)).toEqual([7.5, 7.5]);
    const stag = generatePlan(T, two("staggeredUseCase"));
    expect(rowTasks(stag, "build-templates").map((t) => t.effort)).toEqual([7.5, 3.75]);
    expect(rowTasks(stag, "build-templates").map((t) => t.wave)).toEqual([0, 1]);
  });
  it("starts the next wave only after the previous wave's design sign-off in a staggered rollout", () => {
    const p = generatePlan(T, two("staggeredUseCase"));
    const scope = rowTasks(p, "scope-solution");
    const signed = rowTasks(p, "design-signed-off");
    expect(scope[1]!.start >= signed[0]!.end).toBe(true);
    const single = generatePlan(T, two("single"));
    expect(rowTasks(single, "scope-solution")[1]!.start).toBe(rowTasks(single, "scope-solution")[0]!.start);
  });
  it("makes the project go-live the last go-live, and each wave has its own", () => {
    const p = generatePlan(T, two("staggeredUseCase"));
    expect(p.goLive.forecast).toBe(p.goLives[1]!.forecast);
    expect(p.goLives[0]!.forecast <= p.goLives[1]!.forecast).toBe(true);
  });
  it("configures a feature once (first use case) and trains per use case", () => {
    const p = generatePlan(T, two("single"));
    expect(rowTasks(p, "configure-feature").filter((t) => t.feature === "Inspections")).toHaveLength(1);
    expect(rowTasks(p, "train-key-users").filter((t) => t.feature === "Inspections")).toHaveLength(2);
    const m = byKey(p);
    for (const t of rowTasks(p, "train-key-users")) expect(t.predecessors.map((k) => m.get(k)!.rowKey)).toContain("build-signed-off");
  });
  it("creates a feature's tasks only in the use cases that have it", () => {
    const p = generatePlan(T, two("single", ["Analytics", "Inspections", "Actions"], ["Analytics", "Inspections"]));
    expect(rowTasks(p, "train-key-users").filter((t) => t.feature === "Actions").map((t) => t.ucId)).toEqual(["a"]);
  });
  it("lets an after-go-live feature wait for go-live without blocking it", () => {
    const setup = referenceSetup("Standard", { useCases: [{ id: "a", name: "Food safety", features: { Analytics: "before", Inspections: "before", Actions: "after" } }] });
    const p = generatePlan(T, setup);
    const m = byKey(p);
    const after = rowTasks(p, "train-key-users").find((t) => t.feature === "Actions")!;
    expect(after.afterGoLive).toBe(true);
    expect(after.predecessors.map((k) => m.get(k)!.rowKey)).toContain("golive");
    expect(after.start >= one(p, "golive").end).toBe(true);
    expect(one(p, "golive").end <= after.start).toBe(true);
    expect(one(p, "handed-over").end >= after.end).toBe(true);
  });
});

describe("key dates and the gap to target (3.4b, D39)", () => {
  it("reports a positive gap when the plan is later than the target", () => {
    const base = generatePlan(T, referenceSetup("Standard"));
    const tight = generatePlan(T, referenceSetup("Standard", { goLiveTarget: "2027-01-20", handoverTarget: "2027-01-29" }));
    expect(tight.goLive.forecast).toBe(base.goLive.forecast);
    expect(tight.goLive.gap).toBe(workdaysBetween("2027-01-20", base.goLive.forecast));
    expect(tight.goLive.gap).toBeGreaterThan(0);
    expect(tight.handover.gap).toBeGreaterThan(0);
  });
  it("reports a negative gap when there is slack", () => {
    expect(generatePlan(T, referenceSetup("Standard", { goLiveTarget: "2028-01-03", handoverTarget: "2028-01-17" })).goLive.gap).toBeLessThan(0);
  });
  it("takes the baseline from the first forecast", () => {
    const p = generatePlan(T, referenceSetup("Standard"));
    expect(p.goLive.baseline).toBe(p.goLive.forecast);
    expect(p.handover.baseline).toBe(p.handover.forecast);
  });
  it("totals tasks without milestones, and effort", () => {
    const p = generatePlan(T, referenceSetup("Standard"));
    expect(p.totals.tasks).toBe(p.tasks.filter((t) => t.kind !== "milestone").length);
  });
});

describe("setup validation", () => {
  it("says what is wrong and what to do", () => {
    expect(() => generatePlan(T, referenceSetup("Standard", { useCases: [] }))).toThrow(SetupError);
    expect(() => generatePlan(T, referenceSetup("Standard", { handoverTarget: "2027-01-01" }))).toThrow(/Move it/);
    expect(() => generatePlan(T, referenceSetup("Standard", { startDate: "04/01/2027" }))).toThrow(/YYYY-MM-DD/);
    expect(() => generatePlan(T, referenceSetup("Standard", { useCases: [uc("x", "A"), uc("x", "B")] }))).toThrow(/own id/);
  });
  it("warns when the go-live target is before the start", () => {
    expect(generatePlan(T, referenceSetup("Standard", { goLiveTarget: "2027-01-04" })).warnings.join(" ")).toMatch(/go-live target/);
  });
});
