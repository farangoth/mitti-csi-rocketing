import type { PlanTask } from "../engine/types";
import { parseDate, workdaysBetween, type ISODate } from "../engine/workdays";
import type { Rag } from "./salesforce";

/** RAG rules, 3.7. Thresholds are platform settings, so they are passed in. */
export interface RagSettings { dueSoonWorkdays: number; redGap: number; redTasksForAmber: number; overrideDays: number }
export const DEFAULT_RAG: RagSettings = { dueSoonWorkdays: 3, redGap: 5, redTasksForAmber: 2, overrideDays: 14 };
let current: RagSettings = DEFAULT_RAG;
/** The thresholds in use. They come from the platform settings (5.20) and fall back to the defaults. */
export const ragSettings = (): RagSettings => current;
export function setRagSettings(c: RagSettings): void { current = c; }

type T = Pick<PlanTask, "key" | "kind" | "status" | "end" | "predecessors">;
export interface TaskRag { rag: Rag; reason: string }

/** A task is past its planned end when today is on or after its (exclusive) end. Milestones when today is after. */
export function isOverdue(t: Pick<T, "kind" | "status" | "end">, today: ISODate): boolean {
  if (t.status === "Done" || t.status === "Cancelled") return false;
  return t.kind === "milestone" ? parseDate(today) > parseDate(t.end) : parseDate(today) >= parseDate(t.end);
}

export function taskRag(t: T, byKey: Map<string, T>, today: ISODate, cfg: RagSettings = ragSettings()): TaskRag {
  if (t.status === "Done" || t.status === "Cancelled") return { rag: "Green", reason: t.status };
  if (t.status === "Blocked") return { rag: "Red", reason: "Blocked" };
  if (isOverdue(t, today)) return { rag: "Red", reason: "Past its planned end" };
  const late = t.predecessors.some((p) => { const x = byKey.get(p); return x ? isOverdue(x, today) || x.status === "Blocked" : false; });
  if (late) return { rag: "Amber", reason: "A predecessor is late" };
  if ((t.status === "Not started" || t.status === "Ready") && t.kind !== "milestone") {
    const wd = workdaysBetween(today, t.end);
    if (wd >= 0 && wd <= cfg.dueSoonWorkdays) return { rag: "Amber", reason: `Due within ${cfg.dueSoonWorkdays} working days and not started` };
  }
  return { rag: "Green", reason: "On track" };
}

export interface Override { rag: Rag; reason: string; by: string; at: string }
/** An override expires after 14 days unless renewed (3.7). */
export function activeOverride(o: Override | null | undefined, now: Date, cfg: RagSettings = ragSettings()): Override | null {
  if (!o) return null;
  return now.getTime() - Date.parse(o.at) <= cfg.overrideDays * 86_400_000 ? o : null;
}

export interface ProjectRagInput { tasks: T[]; goLiveGap: number; handoverGap: number; today: ISODate; override?: Override | null; now?: Date }
export interface ProjectRag { rag: Rag; calculated: Rag; reasons: string[]; override: Override | null; redTasks: number; amberTasks: number }
export function projectRag(i: ProjectRagInput, cfg: RagSettings = ragSettings()): ProjectRag {
  const byKey = new Map(i.tasks.map((t) => [t.key, t]));
  const rags = i.tasks.map((t) => ({ t, r: taskRag(t, byKey, i.today, cfg) }));
  const redTasks = rags.filter((x) => x.r.rag === "Red").length;
  const amberTasks = rags.filter((x) => x.r.rag === "Amber").length;
  const reasons: string[] = [];
  const gap = Math.max(i.goLiveGap, i.handoverGap);
  let calc: Rag = "Green";
  if (rags.some((x) => x.t.kind === "milestone" && x.r.rag === "Red")) { calc = "Red"; reasons.push("A milestone is red."); }
  if (gap > cfg.redGap) { calc = "Red"; reasons.push(`The go-live or handover forecast is ${gap} working days late.`); }
  if (calc !== "Red") {
    if (rags.some((x) => x.t.kind === "milestone" && x.r.rag === "Amber")) { calc = "Amber"; reasons.push("A milestone is at risk."); }
    if (gap >= 1) { calc = "Amber"; reasons.push(`The go-live or handover forecast is ${gap} working ${gap === 1 ? "day" : "days"} late.`); }
    if (redTasks > cfg.redTasksForAmber) { calc = "Amber"; reasons.push(`${redTasks} tasks are red.`); }
  }
  const override = activeOverride(i.override, i.now ?? new Date(), cfg);
  return { rag: override ? override.rag : calc, calculated: calc, reasons, override, redTasks, amberTasks };
}
