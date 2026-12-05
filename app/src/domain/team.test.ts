import { describe, expect, it } from "vitest";
import type { PlanTask } from "../engine/types";
import { loadPct, peopleRows, plannedHours, toUnassigned } from "./team";

const t = (o: Partial<PlanTask>): PlanTask => ({ key: "K-T001", rowKey: "r", title: "x", kind: "task", phase: 1, group: "g", owner: "COM", duration: 5, predecessors: [], internal: false, status: "Not started", start: "2026-12-14", end: "2026-12-21", baselineEnd: "2026-12-21", effort: 10, ...o });
describe("team workload (5.19)", () => {
  it("counts a task's hours inside the window, spread over its working days", () => {
    expect(plannedHours([t({})], "2026-12-14")).toBe(10);
    expect(plannedHours([t({})], "2026-12-17")).toBe(4); // two of five days left (Thu, Fri)
  });
  it("ignores done, customer-owned, milestone, archived and later work", () => {
    expect(plannedHours([t({ status: "Done" }), t({ owner: "Customer" }), t({ kind: "milestone" }), t({ archived: true }), t({ start: "2027-03-01", end: "2027-03-08" })], "2026-12-14")).toBe(0);
  });
  it("does not cap at 100 percent", () => { expect(loadPct(240)).toBe(150); });
  it("sums per owner and leaves closed projects out", () => {
    const rows = peopleRows([{ ownerId: "a", ownerName: "Ana", rag: "Red", status: "Active", key: "P1" }, { ownerId: "a", ownerName: "Ana", rag: "Green", status: "Closed", key: "P2" }], new Map([["P1", [t({})]], ["P2", [t({})]]]), "2026-12-14");
    expect(rows).toHaveLength(1); expect(rows[0]).toMatchObject({ active: 1, red: 1, hours: 10, dueThisWeek: 1 });
  });
  it("reads an unassigned request, and skips one with a bad id", () => {
    expect(toUnassigned({ Id: "a1BOl000007YqBRMA0", Name: "AC -17571", Account__r: { Name: "Acme" }, Created_by_L2_Region__c: "UKIMEA" })).toMatchObject({ key: "AC-17571", account: "Acme", region: "UKIMEA" });
    expect(toUnassigned({ Id: "bad id" })).toBeNull();
  });
});
