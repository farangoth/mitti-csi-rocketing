import { describe, expect, it } from "vitest";
import { generatePlan } from "../engine/generator";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { referenceSetup } from "../engine/fixtures";
import { applyImport, parseCsv, readImport } from "./importTasks";
import { tasksCsv } from "./projectCsv";

const plan = generatePlan(ONBOARDING_TEMPLATE, referenceSetup("Standard"));
const ctx = { today: "2026-12-14", projectStart: referenceSetup("Standard").startDate };
describe("import tasks (FB-1036)", () => {
  it("reads quotes, commas, and line breaks inside a cell", () => { expect(parseCsv('a,"b, c","d ""e"""\r\n1,2,3\r\n')).toEqual([["a", "b, c", 'd "e"'], ["1", "2", "3"]]); });
  it("needs a Title and a Phase column", () => { expect(readImport("Name\nx", plan.tasks).fileError).toMatch(/Title and Phase/); });
  it("checks each row and says which line is wrong", () => {
    const r = readImport(`Title,Phase,Owner,Duration,Predecessors\nOK task,Build,COM,2,\n,Build,,,\nBad phase,9,,,\nBad owner,2,Nobody,,\nBad days,2,,0,\nBad pred,2,,,ZZ-T001\n`, plan.tasks);
    expect(r.rows.map((x) => !!x.error)).toEqual([false, true, true, true, true, true]);
    expect(r.rows[2]!.line).toBe(4);
  });
  it("adds only the valid rows, with new keys, and leaves existing tasks as they were", () => {
    const r = readImport(`Title,Phase\nNew one,Deploy\nNew two,3\n,1\n`, plan.tasks);
    const a = applyImport(plan.tasks, "P", r.rows, ctx);
    expect(a.added).toHaveLength(2); expect(new Set(a.added).size).toBe(2);
    expect(a.tasks.length).toBe(plan.tasks.length + 2);
    expect(a.tasks.find((t) => t.key === plan.tasks[0]!.key)!.title).toBe(plan.tasks[0]!.title);
  });
  it("takes its own export back, with formulas kept as text", () => {
    const csv = tasksCsv([{ ...plan.tasks[2]!, title: "=SUM(1)" }]);
    expect(readImport(csv, []).rows[0]!.title).toBe("=SUM(1)");
  });
});
