import type { PlanTask } from "../engine/types";
import { csvCell } from "./filters";

/** Per-project CSV files, 5.14. All columns, with the internal flag included. For staff only: never part of the customer view. */
type Rec = Record<string, unknown>;
const table = (head: string[], rows: unknown[][]) => [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
const str = (v: unknown) => (typeof v === "string" ? v : v === undefined || v === null ? "" : String(v));

export const tasksCsv = (tasks: PlanTask[]) => table(
  ["Key", "Title", "Kind", "Phase", "Group", "Owner", "Status", "Start", "End (exclusive)", "Duration (working days)", "Baseline end", "Actual start", "Actual end", "Effort (hours)", "Predecessors", "Internal", "Reason", "Archived"],
  tasks.map((t) => [t.key, t.title, t.kind, t.phase, t.group, t.owner, t.status, t.start, t.end, t.duration, t.baselineEnd, t.actualStart, t.actualEnd, t.effort, t.predecessors.join("; "), t.internal ? "Yes" : "No", t.reason, t.archived ? "Yes" : "No"]));
export const raidCsv = (items: Rec[]) => table(
  ["Key", "Type", "Title", "Owner", "Due", "Status", "Probability", "Impact", "Score", "Mitigation", "Linked tasks", "Internal"],
  items.map((r) => [r.key, r.type, r.title, r.owner, r.due, r.status, r.probability, r.impact, typeof r.probability === "number" && typeof r.impact === "number" ? r.probability * r.impact : "", r.mitigation, Array.isArray(r.linkedTasks) ? r.linkedTasks.join("; ") : "", r.internal === false ? "No" : "Yes"]));
export const raciCsv = (rows: Rec[], people: { id: string; name: string }[], owner: string) => {
  const name = (id: string) => (id === "owner" ? owner : people.find((p) => p.id === id)?.name ?? id);
  const cols = [...new Set(rows.flatMap((r) => Object.keys((r.cells ?? {}) as Rec)))];
  return table(["Row", ...cols.map(name)], rows.map((r) => [r.label, ...cols.map((c) => str(((r.cells ?? {}) as Rec)[c]))]));
};
export const peopleCsv = (people: Rec[]) => table(["Name", "Role", "Email", "Side", "Source", "Active"], people.map((p) => [p.name, p.role, p.email, p.side, p.source, p.active === false ? "No" : "Yes"]));
