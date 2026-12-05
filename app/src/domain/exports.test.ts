import { describe, expect, it } from "vitest";
import { copyMap, emailSummary, dateText } from "./exports";
import type { CustomerView } from "./customer";

const v: CustomerView = {
  account: "Example Foods", key: "AC-1", phaseName: "Build", completion: 0.4, rag: "Amber",
  goLive: { forecast: "2027-03-02", target: "2027-02-26", gap: 2 }, handover: { forecast: "2027-04-01", target: null, gap: 0 },
  tasks: [{ key: "T1", title: "Kickoff — done", phase: 1, group: "g", owner: "COM", status: "Done", start: "2026-12-07", end: "2026-12-08", milestone: true }, { key: "T2", title: "Go-live", phase: 4, group: "g", owner: "COM", status: "Not started", start: "2027-03-01", end: "2027-03-02", milestone: true }],
  nextSteps: [{ text: "Share the agenda", owner: "Sam", due: "2027-01-12" }], raid: [],
  raci: [{ label: "Go-live", cells: [{ person: "Sam", value: "A" }, { person: "Alex", value: "I" }] }],
};
describe("exports (5.14)", () => {
  it("writes dates the way the UI does", () => { expect(dateText("2027-01-12")).toBe("12 Jan 2027"); expect(dateText(null)).toBe("not set"); });
  it("builds a plain text email with no em dash, no Markdown, and only listed recipients", () => {
    const m = emailSummary(v, { name: "Clement" }, [{ name: "Sam Example", email: "sam@example.com" }, { name: "Bad", email: "x y@z" }]);
    expect(m.to).toEqual(["sam@example.com"]);
    expect(m.body).toContain("Hi Sam,");
    expect(m.body).toContain("2 working days after the target");
    expect(m.body).toContain("Sam (accountable)");
    expect(m.body).not.toMatch(/[—–]|\*\*|^#/m);
  });
  it("builds the MAP with phases as groups, and an unassigned owner said plainly", () => {
    const t = copyMap({ ...v, nextSteps: [{ text: "Call", owner: "", due: "" }] });
    expect(t).toContain("Initiate\n- Kickoff, done | COM | 8 Dec 2026 | Done");
    expect(t).toContain("- Call | Unassigned | No date");
  });
});
