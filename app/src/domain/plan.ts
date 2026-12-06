import { delay, readyStatus, schedule, keyDate, completionRate, type SchedInput } from "../engine/scheduler";
import type { KeyDate, PlanTask, TaskStatus } from "../engine/types";
import { checkLink } from "./attachments";
import { parseDate, workdaysBetween, type ISODate } from "../engine/workdays";

/** Changing the plan, 5.7 and 5.8. Pure: it returns new tasks and never touches the database. */
export class PlanError extends Error {}

export interface PlanChange {
  status?: TaskStatus; reason?: string; owner?: PlanTask["owner"]; title?: string;
  description?: string; deliverableUrl?: string; collateralUrl?: string;
  duration?: number; earliestStart?: ISODate | null; end?: ISODate; predecessors?: string[]; actualEnd?: ISODate;
}
export interface Applied { tasks: PlanTask[]; changed: PlanTask[]; before: PlanTask[] }

const live = (t: PlanTask) => !t.archived;

/** Sets a task and re-plans everything after it. Throws PlanError with a plain message when a rule is broken. */
export function applyChange(all: PlanTask[], key: string, c: PlanChange, ctx: { today: ISODate; projectStart: ISODate }): Applied {
  const cur = all.find((t) => t.key === key);
  if (!cur) throw new PlanError("That task was not found. Reload the page and try again.");
  const next: PlanTask = { ...cur };

  if (c.title !== undefined) { const t = c.title.trim(); if (!t) throw new PlanError("A task needs a title."); next.title = t.slice(0, 200); }
  if (c.owner !== undefined) next.owner = c.owner;
  if (c.description !== undefined) { const t = c.description.trim(); if (t.length > 2000) throw new PlanError("The description is over 2,000 characters. Shorten it."); if (t) next.description = t; else delete next.description; }
  for (const [field, label] of [["deliverableUrl", "deliverable"], ["collateralUrl", "collateral"]] as const) {
    const raw = c[field]; if (raw === undefined) continue;
    if (!raw.trim()) { delete next[field]; continue; }
    const r = checkLink(raw, ""); if (!r.ok) throw new PlanError(`The ${label} link was not saved. ${r.error}`);
    next[field] = r.url;
  }
  if (c.duration !== undefined) {
    if (!Number.isInteger(c.duration) || c.duration < (cur.kind === "milestone" ? 0 : 1) || c.duration > 260) throw new PlanError("Duration is a whole number of working days, from 1 to 260.");
    next.duration = cur.kind === "milestone" ? 0 : c.duration;
  }
  if (c.earliestStart !== undefined) {
    if (c.earliestStart === null) delete next.earliestStart;
    else { if (Math.abs(parseDate(c.earliestStart) - parseDate(ctx.today)) > 1100 * 86_400_000) throw new PlanError("That start date is more than three years from today. Check the date."); next.earliestStart = c.earliestStart; }
  }
  if (c.end !== undefined) {
    if (cur.kind === "milestone") throw new PlanError("A milestone has no duration. Change the tasks before it instead.");
    if (parseDate(c.end) - parseDate(next.start) > 400 * 86_400_000) throw new PlanError("That end date is more than 260 working days after the start. Check the date.");
    const d = workdaysBetween(next.start, c.end);
    if (d < 1) throw new PlanError("The end date must be after the start date.");
    if (d > 260) throw new PlanError("That end date is more than 260 working days after the start. Check the date.");
    next.duration = d;
  }
  if (c.predecessors !== undefined) {
    const keys = new Set(all.map((t) => t.key));
    if (c.predecessors.some((p) => p === key || !keys.has(p))) throw new PlanError("A task cannot wait for itself, and each predecessor must be a task in this plan.");
    next.predecessors = [...new Set(c.predecessors)];
  }
  if (c.status !== undefined && c.status !== cur.status) {
    const reason = (c.reason ?? "").trim();
    if ((c.status === "Blocked" || c.status === "Cancelled") && !reason) throw new PlanError(`Say why the task is ${c.status.toLowerCase()}. The reason shows in the at-risk panel.`);
    next.status = c.status;
    if (c.status === "Blocked" || c.status === "Cancelled") next.reason = reason.slice(0, 300); else delete next.reason;
    if (c.status === "In progress" && !next.actualStart) next.actualStart = ctx.today;
    if (c.status === "Done") { next.actualStart = next.actualStart ?? ctx.today; next.actualEnd = c.actualEnd ?? ctx.today; }
    if (cur.status === "Done" && c.status !== "Done") { delete next.actualEnd; if (c.status === "Not started" || c.status === "Ready") delete next.actualStart; }
  } else if (c.actualEnd !== undefined && cur.status === "Done") next.actualEnd = c.actualEnd;

  return replan(all, all.map((t) => (t.key === key ? next : t)), ctx);
}

/** Re-plans a draft list of tasks against the list before the change (5.8 rules 2, 3, 5). */
function replan(before: PlanTask[], draft: PlanTask[], ctx: { today: ISODate; projectStart: ISODate }): Applied {
  const inputs: SchedInput[] = draft.filter(live).map((t) => ({
    key: t.key, kind: t.status === "Cancelled" ? "milestone" : t.kind, duration: t.duration, predecessors: t.predecessors.filter((p) => draft.some((x) => x.key === p && live(x))),
    ...(t.lagWorkdays !== undefined ? { lagWorkdays: t.lagWorkdays } : {}), ...(t.earliestStart ? { earliestStart: t.earliestStart } : {}),
    status: t.status, ...(t.actualStart ? { actualStart: t.actualStart } : {}), ...(t.actualEnd ? { actualEnd: t.actualEnd } : {}),
  }));
  let dates;
  try { dates = schedule(inputs, ctx.projectStart); } catch (e) { throw new PlanError(e instanceof Error ? e.message : String(e)); }
  const dated = draft.map((t) => { const d = dates.get(t.key); return d ? { ...t, start: d.start, end: d.end } : t; });
  const status = new Map(dated.map((t) => [t.key, t.status]));
  const tasks = dated.map((t) => ({ ...t, status: readyStatus(t, (k) => status.get(k)) }));
  const old = new Map(before.map((t) => [t.key, t]));
  const changed = tasks.filter((t) => JSON.stringify(t) !== JSON.stringify(old.get(t.key)));
  return { tasks, changed, before: changed.map((t) => old.get(t.key)).filter((t): t is PlanTask => t !== undefined) };
}

export interface NewTask { title: string; phase: PlanTask["phase"]; group: string; owner: PlanTask["owner"]; duration: number; internal: boolean; predecessors?: string[] }
/** Adds a task to the plan. Its key continues the project's numbering and is never reused (3.2). */
export function addTask(all: PlanTask[], projectKey: string, i: NewTask, ctx: { today: ISODate; projectStart: ISODate; reserved?: string[] }): Applied & { key: string } {
  const title = i.title.trim();
  if (!title) throw new PlanError("A task needs a title.");
  if (!Number.isInteger(i.duration) || i.duration < 1 || i.duration > 260) throw new PlanError("Duration is a whole number of working days, from 1 to 260.");
  const n = [...all.map((t) => t.key), ...(ctx.reserved ?? [])].reduce((m, k) => Math.max(m, Number(/-T(\d+)$/.exec(k)?.[1] ?? 0)), 0) + 1; // archived keys are reserved, never reused (3.2)
  const key = `${projectKey}-T${String(n).padStart(3, "0")}`;
  const t: PlanTask = { key, rowKey: "custom", title: title.slice(0, 200), kind: "task", phase: i.phase, group: i.group || "Added tasks", owner: i.owner, duration: i.duration,
    predecessors: i.predecessors ?? [], internal: i.internal, status: "Not started", start: ctx.projectStart, end: ctx.projectStart, baselineEnd: ctx.projectStart };
  const r = replan(all, [...all, t], ctx);
  const placed = r.tasks.find((x) => x.key === key)!;
  placed.baselineEnd = placed.end; // the baseline is the first planned end (5.8 rule 4)
  return { ...r, changed: r.changed.map((x) => (x.key === key ? placed : x)), key };
}
/** Takes a task out of the plan (archived, never deleted) and re-plans what waited for it. */
export function removeTask(all: PlanTask[], key: string, ctx: { today: ISODate; projectStart: ISODate }): Applied {
  if (!all.some((t) => t.key === key)) throw new PlanError("That task was not found. Reload the page and try again.");
  const draft = all.filter((t) => t.key !== key).map((t) => (t.predecessors.includes(key) ? { ...t, predecessors: t.predecessors.filter((p) => p !== key) } : t));
  const r = replan(all, draft, ctx);
  return { ...r, before: r.before };
}

/** Forecast go-live and handover come from the plan (5.8 rule 6); targets and baselines stay as set (3.4b). */
export function keyDatesFrom(tasks: PlanTask[], prev: { goLiveTarget: ISODate | null; goLiveBaseline: ISODate; handoverTarget: ISODate | null; handoverBaseline: ISODate; goLiveForecast: ISODate; handoverForecast: ISODate }): { goLive: KeyDate; handover: KeyDate } {
  const rows = tasks.filter(live);
  const lastEnd = (rowKey: string, fallback: ISODate) => { const m = rows.filter((t) => t.rowKey === rowKey); return m.length ? m.reduce((a, b) => (b.end > a ? b.end : a), m[0]!.end) : fallback; };
  const allDone = (rowKey: string) => { const m = rows.filter((t) => t.rowKey === rowKey); return m.length > 0 && m.every((t) => t.status === "Done"); };
  const actual = (rowKey: string) => rows.filter((t) => t.rowKey === rowKey).reduce((a, b) => ((b.actualEnd ?? b.end) > a ? (b.actualEnd ?? b.end) : a), "");
  const gl = lastEnd("golive", prev.goLiveForecast), ho = lastEnd("handed-over", prev.handoverForecast);
  return {
    goLive: keyDate("Go-live", { ...(prev.goLiveTarget ? { target: prev.goLiveTarget } : {}), forecast: gl, baseline: prev.goLiveBaseline, ...(allDone("golive") ? { actual: actual("golive") } : {}) }),
    handover: keyDate("Handed over to the CSM", { ...(prev.handoverTarget ? { target: prev.handoverTarget } : {}), forecast: ho, baseline: prev.handoverBaseline, ...(allDone("handed-over") ? { actual: actual("handed-over") } : {}) }),
  };
}

export const taskDelay = delay;
export const completion = completionRate;
