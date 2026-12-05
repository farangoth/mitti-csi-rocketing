import type { PlanTask } from "../engine/types";
import { workdaysBetween, addWorkdays, type ISODate } from "../engine/workdays";
import { sfUrl } from "./salesforce";

/** Team view, 5.19. Pure. */
export const WEEK_CAPACITY = 40;

/**
 * Planned hours in the next `weeks` weeks. A task's effort is spread evenly over its working days,
 * and only the days inside the window count. Customer-owned, done, cancelled, archived, and milestone rows carry no Mitti hours.
 */
export function plannedHours(tasks: PlanTask[], from: ISODate, weeks = 4): number {
  const to = addWorkdays(from, weeks * 5);
  let total = 0;
  for (const t of tasks) {
    if (t.archived || t.kind === "milestone" || t.status === "Done" || t.status === "Cancelled" || t.owner === "Customer" || !t.effort || t.duration < 1) continue;
    const a = t.start > from ? t.start : from, b = t.end < to ? t.end : to;
    if (b <= a) continue;
    total += t.effort * Math.min(1, workdaysBetween(a, b) / t.duration);
  }
  return Math.round(total * 10) / 10;
}
/** Percent of capacity. Not capped at 100 (FB-1028). */
export const loadPct = (hours: number, weeks = 4) => Math.round((hours / (WEEK_CAPACITY * weeks)) * 100);

export const UNASSIGNED_QUERY = "SELECT Id, Name, Account__r.Name, Request_Type__c, Status__c, Created_by_L2_Region__c, Target_Launch_Date__c FROM CSM_Requests__c WHERE Is_Unassigned__c = true AND Status__c NOT IN ('Closed') ORDER BY CreatedDate DESC LIMIT 100";
export interface Unassigned { id: string; key: string; account: string; type: string; status: string; region: string; target: string; url: string }
const s = (v: unknown) => (typeof v === "string" ? v : "");
export function toUnassigned(r: Record<string, unknown>): Unassigned | null {
  const id = s(r.Id); if (!/^[a-zA-Z0-9]{15,18}$/.test(id)) return null;
  const acc = r.Account__r && typeof r.Account__r === "object" ? s((r.Account__r as Record<string, unknown>).Name) : "";
  return { id, key: s(r.Name).replace(/\s+/g, ""), account: acc, type: s(r.Request_Type__c), status: s(r.Status__c), region: s(r.Created_by_L2_Region__c), target: s(r.Target_Launch_Date__c), url: sfUrl("CSM_Requests__c", id) };
}

export interface PersonRow { ownerId: string; name: string; active: number; red: number; dueThisWeek: number; hours: number; pct: number }
export function peopleRows(projects: { ownerId: string; ownerName: string; rag: string; status: string; key: string }[], tasksByProject: Map<string, PlanTask[]>, today: ISODate): PersonRow[] {
  const weekEnd = addWorkdays(today, 5);
  const m = new Map<string, PersonRow>();
  for (const p of projects) {
    if (p.status === "Closed" || p.status === "Cancelled") continue;
    const r = m.get(p.ownerId) ?? { ownerId: p.ownerId, name: p.ownerName || "Unknown", active: 0, red: 0, dueThisWeek: 0, hours: 0, pct: 0 };
    const tasks = tasksByProject.get(p.key) ?? [];
    r.active++; if (p.rag === "Red") r.red++;
    r.dueThisWeek += tasks.filter((t) => !t.archived && t.status !== "Done" && t.status !== "Cancelled" && t.kind !== "milestone" && t.end <= weekEnd && t.end > today).length;
    r.hours += plannedHours(tasks, today);
    m.set(p.ownerId, r);
  }
  return [...m.values()].map((r) => ({ ...r, hours: Math.round(r.hours * 10) / 10, pct: loadPct(r.hours) })).sort((a, b) => b.pct - a.pct);
}
