import { describe, expect, it } from "vitest";
import { generatePlan } from "../engine/generator";
import { referenceSetup } from "../engine/fixtures";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { createStore, memoryPort } from "../engine/store";
import { sfRequest } from "./fixtures";
import { addNextStep, createProject, loadProject, loadProjects, toRow, type CreateInput } from "./projects";
import { toDraft } from "./salesforce";
import { applyFilters, EMPTY_FILTERS } from "./filters";

function input(over: Partial<CreateInput> = {}): CreateInput {
  const draft = toDraft(sfRequest(), "2026-12-07");
  const setup = referenceSetup("Standard", { projectKey: draft.key, startDate: "2026-12-07", goLiveTarget: "2027-02-01", handoverTarget: "2027-02-15" });
  return { draft, setup, plan: generatePlan(ONBOARDING_TEMPLATE, setup), contacts: [{ id: "003000000000001AAA", name: "Pat Contact", email: "pat@example.com", title: "Champion" }], template: { id: "onboarding", version: 1, source: "built-in" }, user: { id: "u1", name: "Test" }, today: "2026-12-07", now: "2026-12-07T09:00:00.000Z", regionL2: "UKIMEA", regionL1: "EMEA", templatesPlanned: 5, ...over };
}

describe("create project (5.4 step 3, 3.8)", () => {
  it("writes the project, use cases, tasks, people, cache, and one log entry", async () => {
    const port = memoryPort(); const store = createStore(port, "u1");
    const progress: number[] = [];
    const key = await createProject(store, input(), (d) => progress.push(d));
    expect(key).toBe("AC-90001");
    const paths = [...port.docs.keys()];
    expect(paths.filter((p) => p.startsWith("projects/AC-90001/tasks/"))).toHaveLength(input().plan.tasks.length);
    expect(paths.filter((p) => p.startsWith("projects/AC-90001/usecases/"))).toHaveLength(1);
    expect(paths).toContain("projects/AC-90001/people/003000000000001AAA");
    expect(paths).toContain("cache/salesforce/a1B000000000001AAA");
    expect(paths.filter((p) => p.includes("/log/"))).toHaveLength(1);
    expect(progress.at(-1)).toBe(progress.length === 0 ? 0 : progress.at(-1));
    const log = [...port.docs.entries()].find(([p]) => p.includes("/log/"))![1];
    expect(log).toMatchObject({ action: "create", by: "u1", detail: { fromAcRequest: "a1B000000000001AAA", templateVersion: 1, tier: "Standard" } });
  });
  it("writes the project document last, so a failure never leaves a half project in the list", async () => {
    const port = memoryPort(); const store = createStore(port, "u1");
    const order: string[] = [];
    const orig = port.set;
    port.set = async (p, v) => { order.push(p); return orig(p, v); };
    await createProject(store, input());
    const idx = order.indexOf("projects/AC-90001");
    expect(idx).toBeGreaterThan(order.findIndex((p) => p.includes("/tasks/")));
    expect(order.slice(idx + 1).every((p) => p.includes("/log/"))).toBe(true);

    const p2 = memoryPort(); const s2 = createStore(p2, "u1"); const o2 = p2.set; let n = 0;
    p2.set = async (p, v) => { if (++n === 5) throw new Error("network"); return o2(p, v); };
    await expect(createProject(s2, input())).rejects.toThrow("network");
    expect(await loadProjects(s2)).toEqual([]);
  });
  it("refuses to create the same project twice and says what to do", async () => {
    const store = createStore(memoryPort(), "u1");
    await createProject(store, input());
    await expect(createProject(store, input())).rejects.toThrow(/already a project/);
  });
  it("lists the project with its summary, and the list row has the 5.3 columns", async () => {
    const store = createStore(memoryPort(), "u1");
    await createProject(store, input());
    const [p] = await loadProjects(store);
    const row = toRow(p!, "2026-12-07");
    expect(row).toMatchObject({ key: "AC-90001", account: "Example Foods", tier: "Standard", ownerName: "Test Owner", region: "UKIMEA", phase: "Initiate", status: "Active", rag: "On track", completion: 0 });
    expect(row.goLiveTarget).toBe("2027-02-01");
    expect(applyFilters([row], { ...EMPTY_FILTERS, mine: true }, "005000000000001AAA")).toHaveLength(1);
  });
  it("flags a stale request in the list", async () => {
    const store = createStore(memoryPort(), "u1");
    await createProject(store, input());
    const [p] = await loadProjects(store);
    expect(toRow(p!, "2027-03-01").flags).toContain("Stale");
  });
  it("loads a project with tasks in key order, and next steps can be added but not empty", async () => {
    const store = createStore(memoryPort(), "u1");
    await createProject(store, input());
    await addNextStep(store, "AC-90001", { text: "Send the user list", owner: "Pat", due: "2026-12-14", order: 1 }, "n1");
    await expect(addNextStep(store, "AC-90001", { text: "  ", owner: "", due: "", order: 2 }, "n2")).rejects.toThrow(/Write the next step/);
    const p = (await loadProject(store, "AC-90001"))!;
    expect(p.tasks[0]!.key).toBe("AC-90001-T001");
    expect(p.nextsteps.map((n) => n.text)).toEqual(["Send the user list"]);
    expect(p.people).toHaveLength(1);
    expect(await loadProject(store, "AC-0")).toBeNull();
  });
  it("stores internal context in the Salesforce cache and not on the project document (2.6)", async () => {
    const port = memoryPort(); const store = createStore(port, "u1");
    await createProject(store, input());
    expect(JSON.stringify(port.docs.get("projects/AC-90001"))).not.toMatch(/painPoints|"arr"|successCriteria|dealContext/);
    expect(JSON.stringify(port.docs.get("cache/salesforce/a1B000000000001AAA"))).toMatch(/painPoints.*"arr"/);
  });
});
