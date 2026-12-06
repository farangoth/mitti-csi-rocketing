import { describe, expect, it } from "vitest";
import { createStore, listLive, loadTemplate, memoryPort, projectOf, seedTemplates, type DbPort } from "./store";
import { generatePlan } from "./generator";
import { ONBOARDING_TEMPLATE } from "./seed/onboarding";
import { referenceSetup } from "./fixtures";

const clock = () => { let n = 0; return () => new Date(Date.UTC(2026, 11, 6, 9, 0, n++)).toISOString(); };
const logs = (port: ReturnType<typeof memoryPort>, project: string) => [...port.docs.entries()].filter(([p]) => p.startsWith(`projects/${project}/log/`)).map(([, d]) => d);

describe("data layer (3.8)", () => {
  it("has no delete anywhere in the port or the store", () => {
    const port = memoryPort();
    const store = createStore(port, "u1");
    for (const o of [port, store]) for (const k of Object.keys(o)) expect(k.toLowerCase(), k).not.toMatch(/delete|remove|clear/);
  });
  it("logs creates and updates under a project, with the values before", async () => {
    const port = memoryPort(); const store = createStore(port, "u1", clock());
    await store.put("projects/AC-1/tasks/T1", { title: "A" });
    await store.put("projects/AC-1/tasks/T1", { title: "B" });
    const l = logs(port, "AC-1");
    expect(l).toHaveLength(2);
    expect(l.map((e) => e.action)).toEqual(["create", "update"]);
    expect(l[1]!.before).toEqual({ title: "A" });
    expect(l[0]!.by).toBe("u1");
  });
  it("does not log writes outside a project, and never logs the log", async () => {
    const port = memoryPort(); const store = createStore(port, "u1", clock());
    await store.put("templates/x", { a: 1 });
    await store.put("projects/AC-1/log/zzz", { a: 1 });
    expect(logs(port, "AC-1")).toHaveLength(1);
    expect(projectOf("projects/AC-1/tasks/T1")).toBe("AC-1");
    expect(projectOf("templates/x")).toBeNull();
  });
  it("archives instead of deleting, hides archived documents from lists, and restores with undo", async () => {
    const port = memoryPort(); const store = createStore(port, "u1", clock());
    await store.put("projects/AC-1/raid/R-01", { title: "Risk" });
    await store.put("projects/AC-1/raid/R-02", { title: "Other" });
    await store.archive("projects/AC-1/raid/R-01");
    expect(port.docs.get("projects/AC-1/raid/R-01")).toMatchObject({ title: "Risk", archived: true, archivedBy: "u1" });
    expect((await listLive(store, "projects/AC-1/raid")).map((d) => d.id)).toEqual(["R-02"]);
    await store.restore("projects/AC-1/raid/R-01");
    expect(port.docs.get("projects/AC-1/raid/R-01")).toEqual({ title: "Risk", archived: false });
    expect((await listLive(store, "projects/AC-1/raid")).map((d) => d.id).sort()).toEqual(["R-01", "R-02"]);
    expect(logs(port, "AC-1").map((e) => e.action)).toEqual(["create", "create", "archive", "restore"]);
  });
  it("says what to do when archiving something that is not there", async () => {
    await expect(createStore(memoryPort(), "u1").archive("projects/AC-1/raid/none")).rejects.toThrow(/nothing at/);
  });
  it("runs writes to the same document one at a time, and different documents together", async () => {
    const inner = memoryPort(); const running = new Map<string, number>(); let maxSame = 0; let maxAll = 0; let all = 0;
    const slow: DbPort = {
      get: inner.get, list: inner.list,
      set: async (p, v) => {
        all++; maxAll = Math.max(maxAll, all); running.set(p, (running.get(p) ?? 0) + 1); maxSame = Math.max(maxSame, running.get(p)!);
        await new Promise((r) => setTimeout(r, 5)); await inner.set(p, v); running.set(p, running.get(p)! - 1); all--;
      },
    };
    const store = createStore(slow, "u1", clock());
    await Promise.all([1, 2, 3, 4].map((n) => store.put("templates/same", { n }, { log: false })));
    expect(maxSame).toBe(1);
    await store.putMany([1, 2, 3, 4, 5, 6].map((n) => ({ path: `templates/t${n}`, data: { n } })));
    expect(maxAll).toBeGreaterThan(1);
    expect(maxSame).toBe(1);
  });
  it("writes many documents with progress and without a log entry each, then one note", async () => {
    const port = memoryPort(); const store = createStore(port, "u1", clock()); const seen: number[] = [];
    await store.putMany([1, 2, 3].map((n) => ({ path: `projects/AC-1/tasks/T${n}`, data: { n } })), (d) => seen.push(d));
    expect(seen).toEqual([1, 2, 3]);
    expect(logs(port, "AC-1")).toHaveLength(0);
    await store.note("AC-1", "create", { from: "AC request" });
    expect(logs(port, "AC-1")).toEqual([expect.objectContaining({ action: "create", detail: { from: "AC request" }, by: "u1" })]);
  });
  it("skips the log when asked", async () => {
    const port = memoryPort(); const store = createStore(port, "u1", clock());
    await store.put("projects/AC-1/tasks/T1", { a: 1 }, { log: false });
    expect(logs(port, "AC-1")).toHaveLength(0);
  });
  it("keeps going after a failed operation", async () => {
    const store = createStore(memoryPort(), "u1", clock());
    await expect(store.archive("projects/AC-1/x/y")).rejects.toThrow();
    await expect(store.put("projects/AC-1/x/y", { a: 1 })).resolves.toBeNull();
  });
  it("drops undefined values, which documents cannot hold", async () => {
    const port = memoryPort(); const store = createStore(port, "u1");
    await store.put("templates/x", { a: 1, b: undefined });
    expect(port.docs.get("templates/x")).toEqual({ a: 1 });
  });
});

describe("seed templates (step 8)", () => {
  it("writes the template, rows, and catalogues, and reads them back identically", async () => {
    const port = memoryPort(); const store = createStore(port, "owner", clock());
    expect(await seedTemplates(store, clock())).toMatchObject({ template: "created", rows: ONBOARDING_TEMPLATE.rows.length, addOns: 11, features: 14 });
    expect(port.docs.has("catalogues/addons")).toBe(true);
    const loaded = (await loadTemplate(store, "onboarding"))!;
    expect(loaded.rows).toEqual(ONBOARDING_TEMPLATE.rows);
    expect(generatePlan(loaded, referenceSetup("Standard"))).toEqual(generatePlan(ONBOARDING_TEMPLATE, referenceSetup("Standard")));
  });
  it("is safe to run twice", async () => {
    const port = memoryPort(); const store = createStore(port, "owner", clock());
    await seedTemplates(store);
    const n = port.docs.size;
    expect((await seedTemplates(store)).template).toBe("unchanged");
    expect(port.docs.size).toBe(n);
  });
  it("returns null for a template that is not seeded, and skips archived rows", async () => {
    const port = memoryPort(); const store = createStore(port, "owner", clock());
    expect(await loadTemplate(store, "onboarding")).toBeNull();
    await seedTemplates(store);
    await store.archive("templates/onboarding/rows/review-scope");
    expect((await loadTemplate(store, "onboarding"))!.rows.some((r) => r.key === "review-scope")).toBe(false);
  });
});

describe("path shape (8.3)", () => {
  it("rejects a document path with an odd number of parts, and a collection path with an even number", async () => {
    const store = createStore(memoryPort(), "u1");
    await expect(store.put("cache/salesforce/abc", { a: 1 })).rejects.toThrow(/not a document path/);
    expect(() => store.list("projects/AC-1")).toThrow(/not a collection path/);
    await store.put("cache/sf-abc", { a: 1 });
  });
});
