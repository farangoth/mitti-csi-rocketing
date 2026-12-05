import { describe, expect, it } from "vitest";
import { createStore, memoryPort } from "../engine/store";
import { updateProjectDetails, validateDetails, archiveProject, listArchivedProjects, loadActivity, moduleOn, restoreProject, setProjectModules, setProjectOwner, setProjectStatus } from "./projectActions";

async function seed() {
  const store = createStore(memoryPort(), "u1", () => "2027-01-05T09:00:00.000Z");
  await store.put("projects/AC-1", { key: "AC-1", sfId: "x", account: "A", ownerId: "o1", ownerName: "Old Owner", status: "Active", summary: {} } as never, { log: false });
  return store;
}
describe("project status and owner (2.2)", () => {
  it("changes the status, keeps the rest, and logs it in words", async () => {
    const store = await seed();
    await setProjectStatus(store, "AC-1", "On hold", "Customer asked for a pause.");
    expect(await store.get("projects/AC-1")).toMatchObject({ status: "On hold", account: "A", ownerName: "Old Owner" });
    const a = await loadActivity(store, "AC-1", new Map([["u1", "Clem"]]));
    expect(a[0]).toMatchObject({ by: "Clem", text: "Status changed from Active to On hold. Note: Customer asked for a pause." });
  });
  it("rejects a status that is not a choice", async () => { await expect(setProjectStatus(await seed(), "AC-1", "Deleted" as never, "")).rejects.toThrow(/not one of the choices/); });
  it("changes the owner and logs the names", async () => {
    const store = await seed();
    await setProjectOwner(store, "AC-1", { sfId: "o2", name: "New Owner" });
    expect(await store.get("projects/AC-1")).toMatchObject({ ownerId: "o2", ownerName: "New Owner" });
    expect((await loadActivity(store, "AC-1", new Map()))[0]!.text).toBe("Owner changed from Old Owner to New Owner");
    await expect(setProjectOwner(store, "AC-1", { sfId: "", name: "" })).rejects.toThrow(/Pick a person/);
  });
  it("says A teammate for an unknown person", async () => {
    const store = await seed(); await setProjectStatus(store, "AC-1", "Closing", "");
    expect((await loadActivity(store, "AC-1", new Map()))[0]!.by).toBe("A teammate");
  });
});

describe("modules and archive (5.1, 5.5)", () => {
  it("switches a module off and on, keeps the data, and logs it", async () => {
    const store = await seed();
    await setProjectModules(store, "AC-1", { raid: false });
    const off = (await store.get("projects/AC-1")) as { modules: Record<string, boolean> };
    expect(moduleOn(off, "raid")).toBe(false); expect(moduleOn(off, "raci")).toBe(true);
    expect((await loadActivity(store, "AC-1", new Map()))[0]!.text).toBe("Modules switched off: RAID");
    await setProjectModules(store, "AC-1", { raid: true, unknown: false });
    expect(moduleOn((await store.get("projects/AC-1")) as never, "raid")).toBe(true);
    expect((await store.get("projects/AC-1"))!.modules).not.toHaveProperty("unknown");
  });
  it("treats a project with no modules as having every module on", () => { expect(moduleOn({}, "raid")).toBe(true); });
  it("archives a project, lists it, and restores it", async () => {
    const store = await seed();
    await archiveProject(store, "AC-1");
    expect(await listArchivedProjects(store)).toEqual([{ key: "AC-1", account: "A" }]);
    await restoreProject(store, "AC-1");
    expect(await listArchivedProjects(store)).toEqual([]);
    expect(await store.get("projects/AC-1")).toMatchObject({ account: "A", archived: false });
  });
});

describe("project details (5.4)", () => {
  const base = { regionL2: "UK", regionL1: "EMEA", periscopeOrgId: "org-123", jira: "https://jira.example.com/AC-1", trumpetPod: "", templatesPlanned: 4 };
  it("checks every field in plain words", () => {
    expect(validateDetails(base).ok).toBe(true);
    expect(validateDetails({ ...base, periscopeOrgId: "bad id!" })).toMatchObject({ ok: false, error: expect.stringMatching(/Periscope/) });
    expect(validateDetails({ ...base, jira: "http://x.example.com" })).toMatchObject({ ok: false, error: expect.stringMatching(/Jira link was not saved/) });
    expect(validateDetails({ ...base, templatesPlanned: -1 }).ok).toBe(false);
    expect(validateDetails({ ...base, regionL2: "x".repeat(61) }).ok).toBe(false);
  });
  it("saves the details, keeps the rest, and logs which fields changed", async () => {
    const store = await seed();
    await store.put("projects/AC-1", { key: "AC-1", sfId: "x", account: "A", ownerId: "o1", ownerName: "Old Owner", status: "Active", regionL2: "", regionL1: "", links: { csmName: "Kim" }, scope: { templatesPlanned: 1, addOns: ["x"], credits: 2 }, summary: {} } as never, { log: false });
    await updateProjectDetails(store, "AC-1", base);
    expect(await store.get("projects/AC-1")).toMatchObject({ regionL2: "UK", links: { csmName: "Kim", periscopeOrgId: "org-123", jira: "https://jira.example.com/AC-1" }, scope: { templatesPlanned: 4, addOns: ["x"], credits: 2 } });
    expect((await loadActivity(store, "AC-1", new Map()))[0]!.text).toBe("Details changed: region, wider region, Periscope organization ID, Jira link, templates planned");
    await updateProjectDetails(store, "AC-1", base); // no change, no new log line
    expect((await loadActivity(store, "AC-1", new Map())).length).toBe(1);
  });
});
