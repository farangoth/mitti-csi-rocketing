import { describe, expect, it } from "vitest";
import { addDays, copyWeek, parseHours, projectHours, projectTime, weekDays, weekStart, weekTotal, dayTotal } from "./timesheet";

describe("timesheet (5.15)", () => {
  it("finds the Monday of any day", () => {
    expect(weekStart("2026-12-05")).toBe("2026-11-30"); // Saturday
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Monday
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(weekDays("2026-12-07")).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
  it("accepts steps of 0.25 and explains anything else", () => {
    expect(parseHours("1.5")).toEqual({ ok: true, hours: 1.5 });
    expect(parseHours("0,75")).toEqual({ ok: true, hours: 0.75 });
    expect(parseHours("")).toEqual({ ok: true, hours: 0 });
    for (const bad of ["abc", "-1", "1.1", "25"]) expect(parseHours(bad).ok).toBe(false);
  });
  it("does not cap totals above capacity", () => {
    const e = { "p:AC-1": { "2026-12-07": 10, "2026-12-08": 10 }, "n:Admin": { "2026-12-07": 30 } };
    expect(weekTotal(e, weekDays("2026-12-07"))).toBe(50);
    expect(dayTotal(e, "2026-12-07")).toBe(40);
  });
  it("copies last week without overwriting this week", () => {
    const out = copyWeek({ "p:AC-1": { "2026-12-07": 2, "2026-12-08": 3 } }, { "p:AC-1": { "2026-12-14": 5 } });
    expect(out["p:AC-1"]).toEqual({ "2026-12-14": 5, "2026-12-15": 3 });
  });
  it("adds task hours to the project row", () => {
    const e = { "p:AC-1": { "2026-12-07": 1 }, "t:AC-1-T003": { "2026-12-07": 2 }, "t:AC-10-T001": { "2026-12-07": 9 } };
    expect(projectHours(e, "AC-1", "2026-12-07")).toEqual({ own: 1, byTask: 2 });
  });
});

import { flatten, hoursOnTask, timeCsv } from "./timesheet";
import { csvCell } from "./filters";
describe("time export (5.14)", () => {
  const rows = flatten([{ entries: { "p:AC-1": { "2026-12-07": 2 }, "t:AC-1-T001": { "2026-12-08": 1.5, "2026-12-09": 0 }, "n:Admin": { "2026-12-07": 1 } } }]);
  it("lists only logged hours, in date order", () => { expect(rows.map((r) => r.hours)).toEqual([1, 2, 1.5]); });
  it("sums hours on one task", () => { expect(hoursOnTask(rows, "AC-1-T001")).toBe(1.5); });
  it("writes a CSV with kinds", () => { expect(timeCsv(rows, csvCell)).toContain("2026-12-08,Task,AC-1-T001,1.5"); });
});

describe("projectTime (5.1)", () => {
  const rows = [
    { date: "2026-12-07", row: "p:AC-1", hours: 2 }, { date: "2026-12-08", row: "t:AC-1-T001", hours: 3 }, { date: "2026-12-15", row: "t:AC-1-T001", hours: 1 },
    { date: "2026-12-15", row: "t:AC-1-T002", hours: 4 }, { date: "2026-12-15", row: "p:AC-10", hours: 9 }, { date: "2026-12-15", row: "n:Admin", hours: 5 },
  ];
  it("adds only this project's rows, by task and by week, and does not mix AC-1 with AC-10", () => {
    const t = projectTime(rows, "AC-1");
    expect(t.total).toBe(10); expect(t.onProject).toBe(2);
    expect(t.byTask).toEqual([{ taskKey: "AC-1-T002", hours: 4 }, { taskKey: "AC-1-T001", hours: 4 }].sort((a, b) => b.hours - a.hours || a.taskKey.localeCompare(b.taskKey)));
    expect(t.byWeek).toEqual([{ week: "2026-12-14", hours: 5 }, { week: "2026-12-07", hours: 5 }]);
  });
  it("is empty for a project with no time", () => { expect(projectTime(rows, "AC-2")).toEqual({ total: 0, onProject: 0, byTask: [], byWeek: [] }); });
});
