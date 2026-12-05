import { describe, expect, it } from "vitest";
import { createStore, memoryPort } from "../engine/store";
import { csvCell } from "./filters";
import { exportTimeOf, inRange, listDirectory, logTimeExport, rememberViewer, timeCsvFor } from "./timeExport";

describe("time export for others (5.14)", () => {
  const rows = [{ date: "2026-12-01", row: "t:AC-1-T001", hours: 2 }, { date: "2026-12-10", row: "p:AC-1", hours: 3 }, { date: "2026-12-20", row: "Admin", hours: 1 }];
  it("filters by inclusive date range", () => { expect(inRange(rows, "2026-12-01", "2026-12-10")).toHaveLength(2); });
  it("writes hours only with the person's name, and guards formulas", () => {
    const c = timeCsvFor("=Eve", rows, csvCell);
    expect(c.split("\r\n")[0]).toBe("Person,Date,Kind,Row,Hours");
    expect(c).toContain("Task,AC-1-T001,2"); expect(c).not.toMatch(/^=Eve/m);
  });
  it("lists people who opened the platform, and exports and logs", async () => {
    const store = createStore(memoryPort(), "m1");
    await rememberViewer(store, "u2", "Zed", "005B"); await rememberViewer(store, "u1", "Amy", "005A"); await rememberViewer(store, "u1", "Amy", "005A");
    const dir = await listDirectory(store); expect(dir.map((d) => d.name)).toEqual(["Amy", "Zed"]);
    await store.put("time/u1/weeks/2026-11-30", { entries: { "t:AC-1-T001": { "2026-12-01": 2, "2026-12-02": 0 }, Admin: { "2026-12-03": 1.5 } } });
    const r = await exportTimeOf(store, dir[0]!, "2026-12-01", "2026-12-31", csvCell);
    expect(r.entries).toBe(2); expect(await store.list("timeExports")).toHaveLength(0);
    await logTimeExport(store, dir[0]!, "2026-12-01", "2026-12-31", { id: "m1", name: "Boss" }, "2026-12-05T10:00:00Z", r.entries);
    const logs = await store.list("timeExports"); expect(logs).toHaveLength(1);
    expect(logs[0]!.data).toMatchObject({ byName: "Boss", ofName: "Amy", entries: 2 });
  });
});
