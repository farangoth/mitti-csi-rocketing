import { describe, expect, it } from "vitest";
import { addOnSets, applySet, readSet, setFromTasks } from "./taskSets";
import { addTask } from "./plan";
import type { PlanTask } from "../engine/types";

const ctx = { today: "2027-01-04", projectStart: "2027-01-04" };
function plan(): PlanTask[] {
  let t: PlanTask[] = [];
  const a = addTask(t, "AC-1", { title: "A", phase: 2, group: "G1", owner: "COM", duration: 2, internal: false, predecessors: [] }, ctx); t = a.tasks;
  const b = addTask(t, "AC-1", { title: "B", phase: 2, group: "G1", owner: "CSE", duration: 1, internal: true, predecessors: [a.key] }, ctx); t = b.tasks;
  const c = addTask(t, "AC-1", { title: "C", phase: 3, group: "G2", owner: "COM", duration: 3, internal: false, predecessors: [b.key] }, ctx); return c.tasks;
}
describe("task sets (5.16)", () => {
  it("saves a group and drops dependencies that leave it", () => {
    const r = setFromTasks(plan(), "G2"); expect(r.rows).toHaveLength(1); expect(r.dropped).toBe(1); expect(r.rows[0]!.after).toEqual([]);
    const all = setFromTasks(plan(), null); expect(all.rows.map((x) => x.after)).toEqual([[], [0], [1]]); expect(all.dropped).toBe(0);
  });
  it("skips archived and cancelled tasks", () => {
    const p = plan(); p[0]!.archived = true; p[1]!.status = "Cancelled";
    expect(setFromTasks(p, null).rows.map((x) => x.title)).toEqual(["C"]);
  });
  it("applies a set into another project with its dependencies", () => {
    const { rows } = setFromTasks(plan(), null);
    const r = applySet([], "AC-2", { id: "s", name: "x", kind: "personal", rows }, ctx);
    expect(r.added).toEqual(["AC-2-T001", "AC-2-T002", "AC-2-T003"]);
    const b = r.tasks.find((t) => t.key === "AC-2-T002")!; expect(b.predecessors).toEqual(["AC-2-T001"]); expect(b.internal).toBe(true);
    expect(r.tasks.find((t) => t.key === "AC-2-T003")!.start >= b.end).toBe(true);
  });
  it("offers each add-on as a set and never leaves a placeholder in a title", () => {
    const s = addOnSets(); expect(s.length).toBeGreaterThan(5); for (const x of s) expect(x.rows[0]!.title).not.toMatch(/[{}]/);
  });
  it("reads stored sets defensively", () => {
    expect(readSet("a", { name: "n", rows: [{ title: "T", phase: 9 }] })).toBeNull();
    expect(readSet("a", { name: "n", archived: true, rows: [{ title: "T", phase: 2 }] })).toBeNull();
    const ok = readSet("a", { name: "n", rows: [{ title: "T", phase: 2, duration: 0, after: [5] }] })!; expect(ok.rows[0]).toMatchObject({ duration: 1, after: [] });
  });
});
