import { describe, expect, it } from "vitest";
import { completionRate, delay, keyDate, readyStatus, schedule, topoOrder, type SchedInput } from "./scheduler";

const t = (key: string, duration: number, predecessors: string[] = [], extra: Partial<SchedInput> = {}): SchedInput => ({ key, kind: "task", duration, predecessors, ...extra });

describe("scheduler (5.8)", () => {
  it("chains tasks: successor starts when the predecessor ends", () => {
    const s = schedule([t("A", 2), t("B", 1, ["A"])], "2026-12-07");
    expect(s.get("A")).toEqual({ start: "2026-12-07", end: "2026-12-09" });
    expect(s.get("B")).toEqual({ start: "2026-12-09", end: "2026-12-10" });
  });
  it("skips weekends", () => {
    const s = schedule([t("A", 5), t("B", 1, ["A"])], "2026-12-07");
    expect(s.get("A")!.end).toBe("2026-12-14");
    expect(s.get("B")).toEqual({ start: "2026-12-14", end: "2026-12-15" });
  });
  it("starts a project that begins on a weekend on the next Monday", () => {
    expect(schedule([t("A", 1)], "2026-12-05").get("A")!.start).toBe("2026-12-07");
  });
  it("takes the latest predecessor", () => {
    const s = schedule([t("A", 1), t("B", 4), t("C", 1, ["A", "B"])], "2026-12-07");
    expect(s.get("C")!.start).toBe("2026-12-11");
  });
  it("milestones take no time", () => {
    const s = schedule([t("A", 3), { key: "M", kind: "milestone", duration: 0, predecessors: ["A"] }], "2026-12-07");
    expect(s.get("M")).toEqual({ start: "2026-12-10", end: "2026-12-10" });
  });
  it("a typed earliest start overrides an earlier calculated start", () => {
    expect(schedule([t("A", 1, [], { earliestStart: "2026-12-16" })], "2026-12-07").get("A")!.start).toBe("2026-12-16");
  });
  it("applies a lag after the latest predecessor", () => {
    const s = schedule([t("A", 1), t("W", 1, ["A"], { lagWorkdays: 5 })], "2026-12-07");
    expect(s.get("W")!.start).toBe("2026-12-15");
  });
  it("moves successors when a predecessor grows", () => {
    const before = schedule([t("A", 1), t("B", 1, ["A"])], "2026-12-07");
    const after = schedule([t("A", 4), t("B", 1, ["A"])], "2026-12-07");
    expect(after.get("B")!.start).not.toBe(before.get("B")!.start);
    expect(after.get("B")!.start).toBe("2026-12-11");
  });
  it("keeps Done tasks on their actual dates and moves successors from them", () => {
    const s = schedule([t("A", 1, [], { status: "Done", actualStart: "2026-12-07", actualEnd: "2026-12-11" }), t("B", 1, ["A"])], "2026-12-07");
    expect(s.get("A")).toEqual({ start: "2026-12-07", end: "2026-12-11" });
    expect(s.get("B")!.start).toBe("2026-12-11");
  });
  it("keeps the actual start of In progress tasks and recalculates the end", () => {
    const s = schedule([t("A", 3, [], { status: "In progress", actualStart: "2026-12-08" })], "2026-12-07");
    expect(s.get("A")).toEqual({ start: "2026-12-08", end: "2026-12-11" });
  });
  it("reports loops and unknown predecessors in plain words", () => {
    expect(() => topoOrder([{ key: "A", predecessors: ["B"] }, { key: "B", predecessors: ["A"] }])).toThrow(/loop/);
    expect(() => topoOrder([{ key: "A", predecessors: ["Z"] }])).toThrow(/not in the plan/);
  });
});

describe("status, delay, completion, key dates", () => {
  it("sets Ready automatically", () => {
    const st = (k: string) => (k === "A" ? ("Done" as const) : ("Not started" as const));
    expect(readyStatus({ status: "Not started", predecessors: ["A"] }, st)).toBe("Ready");
    expect(readyStatus({ status: "Not started", predecessors: ["B"] }, st)).toBe("Not started");
    expect(readyStatus({ status: "In progress", predecessors: ["B"] }, st)).toBe("In progress");
  });
  it("counts delay in working days, positive when late", () => {
    expect(delay({ baselineEnd: "2026-12-07", end: "2026-12-10" })).toBe(3);
    expect(delay({ baselineEnd: "2026-12-10", end: "2026-12-10", actualEnd: "2026-12-08" })).toBe(-2);
  });
  it("completion weights by effort and falls back to counts", () => {
    expect(completionRate([{ kind: "task", status: "Done", effort: 3 }, { kind: "task", status: "Ready", effort: 1 }])).toBe(0.75);
    expect(completionRate([{ kind: "task", status: "Done" }, { kind: "task", status: "Ready" }, { kind: "task", status: "Cancelled" }])).toBe(0.5);
    expect(completionRate([])).toBe(0);
  });
  it("gap is forecast minus target, positive when late, and uses the actual once done", () => {
    expect(keyDate("Go-live", { target: "2027-02-01", forecast: "2027-02-10", baseline: "2027-02-10" }).gap).toBe(7);
    expect(keyDate("Go-live", { target: "2027-02-10", forecast: "2027-02-01", baseline: "2027-02-01" }).gap).toBe(-7);
    expect(keyDate("Go-live", { target: "2027-02-01", forecast: "2027-02-10", baseline: "2027-02-10", actual: "2027-02-02" }).gap).toBe(1);
    expect(keyDate("Handover", { forecast: "2027-02-10", baseline: "2027-02-10" }).gap).toBe(0);
  });
});
