import { addWorkdays, maxDate, nextWorkday, workdaysBetween, type ISODate } from "./workdays";
import type { KeyDate, PlanTask, TaskStatus } from "./types";

export interface SchedInput {
  key: string;
  kind: "task" | "meeting" | "milestone";
  duration: number;
  predecessors: string[];
  lagWorkdays?: number;
  earliestStart?: ISODate; // a typed earliest start (5.8 rule 2)
  status?: TaskStatus;
  actualStart?: ISODate;
  actualEnd?: ISODate;
}
export interface Scheduled { start: ISODate; end: ISODate }

/** Order so that every predecessor comes first. Throws with the offending keys on a cycle or unknown predecessor. */
export function topoOrder(tasks: { key: string; predecessors: string[] }[]): string[] {
  const byKey = new Map(tasks.map((t) => [t.key, t]));
  const state = new Map<string, 0 | 1 | 2>();
  const out: string[] = [];
  const visit = (k: string, path: string[]) => {
    const s = state.get(k);
    if (s === 2) return;
    if (s === 1) throw new Error(`The plan has a loop between tasks: ${[...path, k].join(" to ")}. Remove one predecessor.`);
    const t = byKey.get(k);
    if (!t) throw new Error(`Task ${path[path.length - 1] ?? ""} depends on ${k}, which is not in the plan. Remove that predecessor.`);
    state.set(k, 1);
    for (const p of t.predecessors) visit(p, [...path, k]);
    state.set(k, 2);
    out.push(k);
  };
  for (const t of tasks) visit(t.key, []);
  return out;
}

/**
 * Scheduling rules, 5.8:
 *  - Start = the latest of the project start, the typed earliest start, and every predecessor's end
 *    (plus an optional lag in working days), moved to a working day.
 *  - End = start plus duration in working days.
 *  - Tasks Done keep their actual dates. Tasks In progress keep their actual start; the end is recalculated.
 *  - When a task moves, all successors move with it (the whole plan is recalculated in order).
 */
export function schedule(tasks: SchedInput[], projectStart: ISODate): Map<string, Scheduled> {
  const byKey = new Map(tasks.map((t) => [t.key, t]));
  const result = new Map<string, Scheduled>();
  for (const k of topoOrder(tasks)) {
    const t = byKey.get(k)!;
    let from = nextWorkday(projectStart);
    if (t.earliestStart) from = maxDate(from, nextWorkday(t.earliestStart));
    if (t.predecessors.length > 0) {
      const latest = maxDate(...t.predecessors.map((p) => result.get(p)!.end));
      from = maxDate(from, addWorkdays(latest, t.lagWorkdays ?? 0));
    } else if (t.lagWorkdays) {
      from = addWorkdays(from, t.lagWorkdays);
    }
    let start = nextWorkday(from);
    let end = addWorkdays(start, t.kind === "milestone" ? 0 : t.duration);
    if (t.status === "Done") {
      start = t.actualStart ?? start;
      end = t.actualEnd ?? end;
    } else if (t.status === "In progress" && t.actualStart) {
      start = t.actualStart;
      end = addWorkdays(start, t.kind === "milestone" ? 0 : t.duration);
    }
    result.set(k, { start, end });
  }
  return result;
}

/** Ready is automatic: not started, and every predecessor is Done or Cancelled (P8b). */
export function readyStatus(t: { status: TaskStatus; predecessors: string[] }, statusOf: (key: string) => TaskStatus | undefined): TaskStatus {
  if (t.status !== "Not started" && t.status !== "Ready") return t.status;
  const open = t.predecessors.some((p) => {
    const s = statusOf(p);
    return s !== undefined && s !== "Done" && s !== "Cancelled";
  });
  return open ? "Not started" : "Ready";
}

/** Delay in working days: baseline end to actual or planned end. Positive means late (5.8 rule 7). */
export function delay(t: Pick<PlanTask, "baselineEnd" | "end" | "actualEnd">): number {
  return workdaysBetween(t.baselineEnd, t.actualEnd ?? t.end);
}

/** Completion rate: done effort over all non-cancelled effort, falling back to counts (5.8 rule 8). */
export function completionRate(tasks: Pick<PlanTask, "status" | "effort" | "kind">[]): number {
  const live = tasks.filter((t) => t.status !== "Cancelled" && t.kind !== "milestone");
  if (live.length === 0) return 0;
  const total = live.reduce((s, t) => s + (t.effort ?? 0), 0);
  if (total > 0) return live.reduce((s, t) => s + (t.status === "Done" ? (t.effort ?? 0) : 0), 0) / total;
  return live.filter((t) => t.status === "Done").length / live.length;
}

/** Gap = forecast (or actual, once done) minus target, in working days. Positive means late (D39, 3.4b). */
export function keyDate(label: string, p: { target?: ISODate; forecast: ISODate; baseline: ISODate; actual?: ISODate; ucId?: string }): KeyDate {
  const gap = p.target ? workdaysBetween(p.target, p.actual ?? p.forecast) : 0;
  return { label, ...p, gap };
}
