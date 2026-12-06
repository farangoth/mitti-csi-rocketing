import { describe, expect, it } from "vitest";
import { createStore, memoryPort, seedTemplates, loadTemplate } from "../engine/store";
import { applySuggestion, nextRaidKey } from "./advisorApply";
import { addTask, applyChange, PlanError } from "./plan";
import { toCustomerView } from "./customer";
import { sinceFor } from "./signalStore";
import { loadProject, type ProjectDoc } from "./projects";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { publishTemplate } from "./templateEdit";
import { raiseIssue } from "./raidActions";
import type { PlanTask } from "../engine/types";

const ctx = { today: "2027-01-04", projectStart: "2027-01-04" };
const mk = (key: string, extra: Partial<PlanTask> = {}) => ({ key, rowKey: "x", title: key, kind: "task", phase: 2, group: "G", owner: "COM", duration: 1, predecessors: [], internal: false, status: "Not started", start: "2027-01-04", end: "2027-01-05", baselineEnd: "2027-01-05", ...extra }) as PlanTask;

describe("regressions from the final review", () => {
  it("update_raid keeps the rest of the item", async () => {
    const store = createStore(memoryPort(), "u");
    await store.put("projects/AC-1/raid/R-01", { key: "R-01", type: "Risk", title: "Site access", owner: "Sam", status: "Open", internal: true });
    await applySuggestion(store, { key: "AC-1", startDate: "2027-01-04" } as ProjectDoc, [], { op: "update_raid", apply: { kind: "raidUpdate", key: "R-01", fields: { status: "Closed" } }, preview: "p", reason: "" } as never, "2027-01-04", 0);
    expect(await store.get("projects/AC-1/raid/R-01")).toMatchObject({ key: "R-01", title: "Site access", internal: true, status: "Closed" });
  });
  it("a new RAID key never reuses an archived one", async () => {
    const store = createStore(memoryPort(), "u");
    await store.put("projects/AC-1/raid/I-01", { key: "I-01", type: "Issue", title: "Old", status: "Open", internal: true });
    await store.archive("projects/AC-1/raid/I-01");
    const r = await raiseIssue(store, "AC-1", mk("AC-1-T001"));
    expect(r.key).toBe("I-02"); expect(await store.get("projects/AC-1/raid/I-01")).toMatchObject({ title: "Old", archived: true });
    expect(nextRaidKey(["R-03"], "Risk")).toBe("R-04");
  });
  it("a new task key never reuses an archived one", async () => {
    const store = createStore(memoryPort(), "u");
    for (const k of ["AC-1-T001", "AC-1-T002"]) await store.put(`projects/AC-1/tasks/${k}`, mk(k) as never);
    await store.put("projects/AC-1", { key: "AC-1", sfId: "x", summary: {} } as never);
    await store.archive("projects/AC-1/tasks/AC-1-T002");
    const d = await loadProject(store, "AC-1");
    expect(d!.tasks.map((t) => t.key)).toEqual(["AC-1-T001"]); expect(d!.taskKeys).toContain("AC-1-T002");
    expect(addTask(d!.tasks, "AC-1", { title: "N", phase: 2, group: "G", owner: "COM", duration: 1, internal: false, predecessors: [] }, { ...ctx, reserved: d!.taskKeys }).key).toBe("AC-1-T003");
  });
  it("the customer view hides anything not clearly marked shareable", () => {
    const base = { project: { key: "AC-1", account: "A", ownerName: "O", summary: { phaseName: "Design", completion: 0, rag: "Green", goLiveForecast: "2027-03-01", goLiveTarget: "2027-03-01", goLiveGap: 0, handoverForecast: "2027-03-02", handoverTarget: "2027-03-02", handoverGap: 0 } }, nextsteps: [], raci: [], people: [] } as never;
    const v = toCustomerView({ ...(base as object), tasks: [mk("A"), { ...mk("B"), internal: undefined } as unknown as PlanTask], raid: [{ key: "R-01", title: "shared", internal: false }, { key: "R-02", title: "no flag" }] } as never);
    expect(v.tasks.map((t) => t.key)).toEqual(["A"]); expect(v.raid.map((r) => r.key)).toEqual(["R-01"]);
  });
  it("move_dates cannot run away", () => {
    const t = mk("T1", { start: "2027-01-04" });
    expect(() => applyChange([t], "T1", { end: "9999-12-31" }, ctx)).toThrow(PlanError);
    expect(() => applyChange([t], "T1", { earliestStart: "9999-12-31" }, ctx)).toThrow(PlanError);
  });
  it("the signal scan starts a day before the last scan", () => { expect(sinceFor("2027-01-10T08:00:00Z", "2027-01-12")).toBe("2027-01-09"); });
  it("seeding never overwrites a version published from the editor", async () => {
    const store = createStore(memoryPort(), "u");
    await seedTemplates(store);
    const t = (await loadTemplate(store, "onboarding"))!;
    await publishTemplate(store, t, t.rows.map((r, i) => (i === 0 ? { ...r, title: "Edited" } : r)), { id: "u", name: "N" }, "2027-01-01T00:00:00Z");
    expect((await seedTemplates(store)).template).toBe("unchanged");
    expect((await loadTemplate(store, "onboarding"))!.rows[0]!.title).toBe("Edited");
  });
  it("templates with the base rows missing are refused before publishing", async () => {
    const store = createStore(memoryPort(), "u");
    await seedTemplates(store);
    const t = (await loadTemplate(store, "onboarding"))!;
    await expect(publishTemplate(store, t, t.rows.filter((r) => r.key !== "golive"), { id: "u", name: "N" }, "x")).rejects.toThrow();
  });
  it("publishing from a stale copy is refused", async () => {
    const store = createStore(memoryPort(), "u");
    await seedTemplates(store);
    const t = (await loadTemplate(store, "onboarding"))!;
    await publishTemplate(store, t, t.rows, { id: "u", name: "N" }, "x");
    await expect(publishTemplate(store, t, t.rows, { id: "v", name: "M" }, "y")).rejects.toThrow(/published version/);
  });
});
void ONBOARDING_TEMPLATE;
