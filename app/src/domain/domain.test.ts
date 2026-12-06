import { describe, expect, it } from "vitest";
import type { KeyDate, PlanTask } from "../engine/types";
import { can, detectRole, effectiveRole } from "./roles";
import { activeOverride, isOverdue, projectRag, taskRag } from "./rag";
import { currentPhase, summarise } from "./summary";
import { mapStatus, statusFlags } from "./status";
import { applyFilters, countActive, csvCell, EMPTY_FILTERS, optionsFor, saveFilter, sortRows, toCsv, type ProjectRow } from "./filters";

const task = (key: string, over: Partial<PlanTask> = {}): PlanTask => ({ key, rowKey: key, title: key, kind: "task", phase: 1, group: "g", owner: "COM", duration: 1, predecessors: [], internal: false, status: "Not started", start: "2027-01-04", end: "2027-01-05", baselineEnd: "2027-01-05", ...over });
const kd = (gap: number, extra: Partial<KeyDate> = {}): KeyDate => ({ label: "x", forecast: "2027-02-10", baseline: "2027-02-10", gap, ...extra });

describe("roles (2.5)", () => {
  it("detects from the title, never the Salesforce role name", () => {
    expect(detectRole("Customer Onboarding Manager").role).toBe("COM");
    expect(detectRole("Senior Customer Success Engineer").role).toBe("CSE");
    expect(detectRole("Learning Experience Designer").role).toBe("CDA");
    expect(detectRole("Content Design Associate").role).toBe("CDA");
    expect(detectRole("Manager, Customer Solutions & Implementation")).toMatchObject({ role: "Manager", pendingConfirmation: true });
    expect(detectRole("Manager, Customer Solutions &amp; Implementation").role).toBe("Manager");
    expect(detectRole("Account Executive")).toMatchObject({ role: "Internal viewer", matched: false });
    expect(detectRole(null).role).toBe("Internal viewer");
  });
  it("a suggested Manager works as a COM until the admin confirms", () => {
    const detected = detectRole("Director, Customer Solutions and Implementation");
    expect(effectiveRole({ detected })).toMatchObject({ role: "COM", pendingConfirmation: true });
    expect(effectiveRole({ detected, adminRole: "Manager" })).toMatchObject({ role: "Manager", pendingConfirmation: false, source: "admin" });
  });
  it("the admin's role wins over the person's own choice, which wins over detection", () => {
    const detected = detectRole("Customer Onboarding Manager");
    expect(effectiveRole({ detected, profileRole: "CSE" }).role).toBe("CSE");
    expect(effectiveRole({ detected, profileRole: "CSE", adminRole: "CDA" }).role).toBe("CDA");
  });
});

describe("permissions (2.2)", () => {
  it("viewers cannot start projects", () => expect(can("Internal viewer", "startProject")).toBe(false));
  it("COMs start projects and edit only their own", () => {
    expect(can("COM", "startProject")).toBe(true);
    expect(can("COM", "editSetup", { own: true })).toBe(true);
    expect(can("COM", "editSetup", { own: false })).toBe(false);
  });
  it("only managers and the admin create manual projects, archive, and change owners", () => {
    expect(can("COM", "createManualProject")).toBe(false);
    expect(can("Manager", "createManualProject")).toBe(true);
    expect(can("COM", "archiveProject", { admin: true })).toBe(true);
    expect(can("COM", "changeOwner")).toBe(false);
  });
  it("nobody can delete, not even the admin (rule 1)", () => {
    for (const r of ["COM", "CSE", "CDA", "Manager", "Internal viewer"] as const) expect(can(r, "deleteProject", { admin: true, own: true })).toBe(false);
  });
});

describe("status (3.6)", () => {
  it("maps the Salesforce values", () => {
    expect(mapStatus("New").status).toBe("Intake");
    expect(mapStatus("Working").status).toBe("Active");
    expect(mapStatus("Waiting on Customer").status).toBe("On hold");
    expect(mapStatus("Review &amp; sign-off").status).toBe("Closing");
    expect(mapStatus("Won't Complete").status).toBe("Cancelled");
    expect(mapStatus("Closed").status).toBe("Closed");
  });
  it("flags unknown values instead of guessing", () => expect(mapStatus("Paused for review")).toEqual({ status: "Active", unknown: true }));
  it("flags a mismatch and a stale request", () => {
    expect(statusFlags("Closed", "Working", "2026-12-01", "2027-01-05")).toMatchObject({ mismatch: true, stale: true });
    expect(statusFlags("Active", "Working", "2027-03-01", "2027-01-05")).toMatchObject({ mismatch: false, stale: false });
    expect(statusFlags("Active", "Working", "2026-12-01", "2027-01-05").stale).toBe(true);
    expect(statusFlags("Closed", "Closed", "2026-12-01", "2027-01-05").stale).toBe(false);
    expect(statusFlags("Active", "Odd", null, "2027-01-05").unknownStatus).toBe(true);
  });
});

describe("RAG (3.7)", () => {
  const by = (ts: PlanTask[]) => new Map(ts.map((t) => [t.key, t]));
  it("Blocked and past planned end are red; done is green", () => {
    const a = task("A", { status: "Blocked" }), b = task("B", { end: "2027-01-05" }), c = task("C", { status: "Done", end: "2027-01-05" });
    const m = by([a, b, c]);
    expect(taskRag(a, m, "2027-01-04")).toMatchObject({ rag: "Red", reason: "Blocked" });
    expect(taskRag(b, m, "2027-01-05").rag).toBe("Red");
    expect(taskRag(b, m, "2027-01-04").rag).not.toBe("Red");
    expect(taskRag(c, m, "2027-02-01").rag).toBe("Green");
  });
  it("milestones are late only after their date", () => {
    expect(isOverdue({ kind: "milestone", status: "Not started", end: "2027-01-05" }, "2027-01-05")).toBe(false);
    expect(isOverdue({ kind: "milestone", status: "Not started", end: "2027-01-05" }, "2027-01-06")).toBe(true);
  });
  it("amber when due within three working days and not started, or a predecessor is late", () => {
    expect(taskRag(task("A", { end: "2027-01-07" }), by([]), "2027-01-04").rag).toBe("Amber");
    expect(taskRag(task("A", { end: "2027-01-20" }), by([]), "2027-01-04").rag).toBe("Green");
    expect(taskRag(task("A", { status: "In progress", end: "2027-01-07" }), by([]), "2027-01-04").rag).toBe("Green");
    const late = task("L", { end: "2027-01-05" });
    expect(taskRag(task("N", { end: "2027-02-01", predecessors: ["L"] }), by([late]), "2027-01-10")).toMatchObject({ rag: "Amber", reason: "A predecessor is late" });
  });
  it("project RAG: gap over five days is red, one to five amber, more than two red tasks amber", () => {
    const base = { tasks: [task("A", { end: "2027-06-01" })], today: "2027-01-04" };
    expect(projectRag({ ...base, goLiveGap: 6, handoverGap: 0 }).rag).toBe("Red");
    expect(projectRag({ ...base, goLiveGap: 1, handoverGap: 0 }).rag).toBe("Amber");
    expect(projectRag({ ...base, goLiveGap: 0, handoverGap: 5 }).rag).toBe("Amber");
    expect(projectRag({ ...base, goLiveGap: -3, handoverGap: -3 }).rag).toBe("Green");
    const reds = [1, 2, 3].map((n) => task(`R${n}`, { status: "Blocked" }));
    expect(projectRag({ tasks: reds, goLiveGap: 0, handoverGap: 0, today: "2027-01-04" })).toMatchObject({ rag: "Amber", redTasks: 3 });
  });
  it("a red milestone makes the project red", () => {
    const m = task("M", { kind: "milestone", end: "2027-01-05" });
    expect(projectRag({ tasks: [m], goLiveGap: 0, handoverGap: 0, today: "2027-01-10" }).rag).toBe("Red");
  });
  it("an override applies for 14 days and then expires", () => {
    const o = { rag: "Green" as const, reason: "Customer agreed new date", by: "u1", at: "2027-01-01T09:00:00Z" };
    expect(activeOverride(o, new Date("2027-01-10T09:00:00Z"))).toEqual(o);
    expect(activeOverride(o, new Date("2027-01-16T09:00:00Z"))).toBeNull();
    const i = { tasks: [task("A")], goLiveGap: 9, handoverGap: 9, today: "2027-01-04", override: o, now: new Date("2027-01-05T00:00:00Z") };
    expect(projectRag(i)).toMatchObject({ rag: "Green", calculated: "Red" });
  });
});

describe("summary", () => {
  it("phase is the earliest phase with unfinished work", () => {
    expect(currentPhase([{ phase: 1, status: "Done" }, { phase: 2, status: "Ready" }, { phase: 3, status: "Not started" }])).toBe(2);
    expect(currentPhase([{ phase: 1, status: "Cancelled" }, { phase: 5, status: "Not started" }])).toBe(5);
    expect(currentPhase([{ phase: 1, status: "Done" }])).toBeNull();
  });
  it("summarises for the list: counts, completion, gap, working days to go-live", () => {
    const ts = [task("A", { status: "Done", effort: 2 }), task("B", { effort: 2, end: "2027-06-01" })];
    const s = summarise({ tasks: ts, goLive: kd(3, { target: "2027-02-05", forecast: "2027-02-10" }), handover: kd(3, { target: "2027-02-15", forecast: "2027-02-18" }), today: "2027-02-01" });
    expect(s).toMatchObject({ completion: 0.5, tasksTotal: 2, tasksDone: 1, goLiveGap: 3, goLiveTarget: "2027-02-05", daysToGoLive: 7, rag: "Amber", phaseName: "Initiate" });
  });
});

describe("filters, sort, CSV (5.3)", () => {
  const row = (o: Partial<ProjectRow>): ProjectRow => ({ key: "AC-1", account: "Example", type: "Onboarding", tier: "Standard", ownerId: "u1", ownerName: "Test Owner", region: "UKIMEA", phase: "Build", status: "Active", sfStatus: "Working", rag: "Green", goLiveForecast: "2027-02-10", goLiveTarget: "2027-02-01", goLiveGap: 7, handoverForecast: "2027-02-20", handoverTarget: "2027-02-15", handoverGap: 5, daysToGoLive: 30, completion: 0.4, flags: [], sfId: "a1B", ...o });
  const rows = [row({ key: "AC-1" }), row({ key: "AC-2", ownerId: "u2", ownerName: "Other", region: "ANZ" }), row({ key: "AC-3", status: "Closed" }), row({ key: "AC-4", archived: true })];
  it("defaults to my projects, not closed, and hides archived", () => expect(applyFilters(rows, EMPTY_FILTERS, "u1").map((r) => r.key)).toEqual(["AC-1"]));
  it("shows everyone's and closed with one click each", () => {
    expect(applyFilters(rows, { ...EMPTY_FILTERS, mine: false }, "u1").map((r) => r.key)).toEqual(["AC-1", "AC-2"]);
    expect(applyFilters(rows, { ...EMPTY_FILTERS, mine: false, includeClosed: true }, "u1").map((r) => r.key)).toEqual(["AC-1", "AC-2", "AC-3"]);
  });
  it("multi-select filters combine", () => {
    const f = { ...EMPTY_FILTERS, mine: false, region: ["ANZ", "UKIMEA"], owner: ["Other"] };
    expect(applyFilters(rows, f, "u1").map((r) => r.key)).toEqual(["AC-2"]);
    expect(countActive(f)).toBe(3);
    expect(optionsFor(rows, "region")).toEqual(["ANZ", "UKIMEA"]);
  });
  it("sorts text naturally and numbers numerically, with a stable tie-break", () => {
    const rs = [row({ key: "AC-10", daysToGoLive: 5 }), row({ key: "AC-9", daysToGoLive: 5 }), row({ key: "AC-2", daysToGoLive: 40 })];
    expect(sortRows(rs, "key", "asc").map((r) => r.key)).toEqual(["AC-2", "AC-9", "AC-10"]);
    expect(sortRows(rs, "daysToGoLive", "desc").map((r) => r.key)).toEqual(["AC-2", "AC-9", "AC-10"]);
  });
  it("saves filters by name, replacing the same name, and refuses an empty name", () => {
    const a = saveFilter([], "Mine", EMPTY_FILTERS), b = saveFilter(a, "Mine", { ...EMPTY_FILTERS, mine: false });
    expect(b).toHaveLength(1);
    expect(b[0]!.filters.mine).toBe(false);
    expect(() => saveFilter(a, "  ", EMPTY_FILTERS)).toThrow(/name/);
  });
  it("CSV quotes, and neutralises spreadsheet formulas", () => {
    expect(csvCell('He said "hi", ok')).toBe('"He said ""hi"", ok"');
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe("\"'=HYPERLINK(\"\"http://x\"\")\"");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(null)).toBe("");
  });
  it("exports the rows shown, with a header", () => {
    const csv = toCsv([row({ account: "=cmd|' /C calc'!A0" })]);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Key,Account,Type,Tier,Owner/);
    expect(lines[1]).toContain("'=cmd");
  });
});
