import { describe, expect, it } from "vitest";
import { peopleCsv, raciCsv, raidCsv } from "./projectCsv";
describe("project CSV (5.14)", () => {
  it("includes the internal flag and keeps formulas as text", () => {
    const c = raidCsv([{ key: "R-01", type: "Risk", title: "=HYPERLINK(1)", probability: 3, impact: 4, internal: true }]);
    expect(c).toContain("Internal"); expect(c).toContain("'=HYPERLINK(1)"); expect(c).toContain(",12,");
  });
  it("names RACI columns from people", () => {
    expect(raciCsv([{ label: "Go-live", cells: { owner: "A", p1: "R" } }], [{ id: "p1", name: "Sam" }], "Ana").split("\r\n")[0]).toBe("Row,Ana,Sam");
  });
  it("writes people with an active flag", () => { expect(peopleCsv([{ name: "Sam", active: false }])).toContain("Sam,,,,,No"); });
});
