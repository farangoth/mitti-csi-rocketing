import { describe, expect, it } from "vitest";
import { blankRow, diffRows, moveRow, publishTemplate, validateRows } from "./templateEdit";
import { createStore, loadTemplate, memoryPort, seedTemplates } from "../engine/store";
import { ONBOARDING_TEMPLATE } from "../engine/seed/onboarding";
import { generatePlan } from "../engine/generator";
import { referenceSetup } from "../engine/fixtures";

const rows = ONBOARDING_TEMPLATE.rows;
describe("template editing (5.16)", () => {
  it("the seed template passes the checks", () => { expect(validateRows(rows)).toEqual([]); });
  it("catches unknown predecessors, loops, duplicate keys, bad numbers, and empty titles", () => {
    const a = { ...rows[0]!, predecessors: ["nope"] };
    expect(validateRows([a, ...rows.slice(1)])[0]).toMatch(/not a row/);
    const x = { ...blankRow(rows, "X", 1, "G"), key: "x", predecessors: ["y"] }, y = { ...blankRow(rows, "Y", 1, "G"), key: "y", predecessors: ["x:last"] };
    expect(validateRows([x, y]).join(" ")).toMatch(/loop/);
    expect(validateRows([x, { ...x }]).join(" ")).toMatch(/share the key/);
    expect(validateRows([{ ...x, predecessors: [], duration: { Standard: 0 } }]).join(" ")).toMatch(/duration 0/);
    expect(validateRows([{ ...x, predecessors: [], title: " " }]).join(" ")).toMatch(/no title/);
    expect(validateRows([{ ...x, predecessors: ["x"] }]).join(" ")).toMatch(/waits for itself/);
    expect(validateRows([{ ...x, predecessors: ["y:middle"] }, { ...y, predecessors: [] }]).join(" ")).toMatch(/first or last/);
  });
  it("makes unique keys and moves rows", () => {
    const r = blankRow(rows, rows[0]!.title, 1, "G"); expect(rows.some((x) => x.key === r.key)).toBe(false);
    const m = moveRow(rows, rows[1]!.key, -1); expect(m[0]!.key).toBe(rows[1]!.key);
    expect(moveRow(rows, rows[0]!.key, -1)).toBe(rows);
  });
  it("lists changes in plain words", () => {
    const after = rows.map((r, i) => (i === 2 ? { ...r, title: "Renamed", effort: { Standard: 9 } } : r)).concat([blankRow(rows, "Extra", 2, "G")]);
    expect(diffRows(rows, after)).toEqual(['Changed title, effort on "Renamed".', 'Added "Extra".']);
  });
  it("publishes a new version, keeps the old one, and the edit shows in a new plan", async () => {
    const store = createStore(memoryPort(), "u1");
    await seedTemplates(store);
    const t = (await loadTemplate(store, "onboarding"))!;
    const edited = t.rows.map((r) => (r.key === t.rows[3]!.key ? { ...r, title: "Edited title" } : r));
    const res = await publishTemplate(store, t, edited, { id: "u1", name: "Test" }, "2026-12-05T10:00:00Z");
    expect(res.version).toBe(t.version + 1);
    const back = (await loadTemplate(store, "onboarding"))!;
    expect(back.version).toBe(t.version + 1);
    expect(back.rows[3]!.title).toBe("Edited title");
    expect(await store.get(`templates/onboarding/versions/${t.version}`)).not.toBeNull();
    expect(generatePlan(back, referenceSetup("Standard")).tasks.some((x) => x.title.includes("Edited title"))).toBe(true);
    await expect(publishTemplate(store, back, [{ ...edited[0]!, predecessors: ["nope"] }, ...edited.slice(1)], { id: "u1", name: "T" }, "x")).rejects.toThrow(/not a row/);
  });
});
