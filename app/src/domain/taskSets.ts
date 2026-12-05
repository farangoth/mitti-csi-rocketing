import type { PlanTask, Phase, Team } from "../engine/types";
import { ADD_ONS } from "../engine/seed/catalogues";
import type { ISODate } from "../engine/workdays";
import { addTask, type Applied } from "./plan";

/** Task sets, 5.16: a plan (or one group of it) saved as a personal set, and add-ons as ready-made sets (FB-1035). Importing only adds tasks. */
export interface SetRow { title: string; phase: Phase; group: string; owner: Team; duration: number; internal: boolean; /** positions of earlier rows in this set */ after: number[] }
export interface TaskSet { id: string; name: string; kind: "personal" | "addon"; rows: SetRow[]; note?: string }

export const MAX_SET_ROWS = 200;

/** Saves live tasks (not archived or cancelled), optionally one group. Dependencies that point outside the set are dropped, because they would mean nothing in another project. */
export function setFromTasks(tasks: PlanTask[], group: string | null): { rows: SetRow[]; dropped: number } {
  const live = tasks.filter((t) => !t.archived && t.status !== "Cancelled" && (group === null || t.group === group)).slice(0, MAX_SET_ROWS);
  const pos = new Map(live.map((t, i) => [t.key, i]));
  let dropped = 0;
  const rows = live.map((t, i): SetRow => {
    const after = t.predecessors.map((p) => pos.get(p)).filter((x): x is number => x !== undefined && x < i);
    dropped += t.predecessors.length - after.length;
    return { title: t.title, phase: t.phase, group: t.group, owner: t.owner, duration: t.duration, internal: t.internal, after };
  });
  return { rows, dropped };
}

/** Each add-on is a one-task set. Credits are shown in the note. */
export function addOnSets(): TaskSet[] {
  return ADD_ONS.map((a) => ({
    id: `addon-${a.key}`, name: a.name, kind: "addon" as const, note: `${a.credits} ${a.credits === 1 ? "credit" : "credits"}.`,
    rows: [{ title: a.taskTitle.replaceAll("{use case}", "this use case"), phase: 3, group: "Add-ons", owner: "COM", duration: a.kind === "meeting" ? 1 : 2, internal: false, after: [] }],
  }));
}

/** Reads a stored set document defensively. Anything malformed is skipped, not guessed at. */
export function readSet(id: string, d: unknown): TaskSet | null {
  const o = d as { name?: unknown; rows?: unknown; archived?: unknown } | null;
  if (!o || o.archived === true || typeof o.name !== "string" || !Array.isArray(o.rows)) return null;
  const rows: SetRow[] = [];
  for (const [i, r] of (o.rows as Record<string, unknown>[]).slice(0, MAX_SET_ROWS).entries()) {
    if (!r || typeof r.title !== "string" || !r.title.trim() || ![1, 2, 3, 4, 5].includes(r.phase as number)) return null;
    const dur = Number(r.duration);
    rows.push({ title: r.title.slice(0, 200), phase: r.phase as Phase, group: typeof r.group === "string" && r.group ? r.group.slice(0, 80) : "Imported tasks", owner: typeof r.owner === "string" && ["COM", "CSE", "CDA", "Customer", "AE", "CSM", "Partner"].includes(r.owner) ? (r.owner as Team) : "", duration: Number.isInteger(dur) && dur >= 1 && dur <= 260 ? dur : 1, internal: r.internal === true, after: Array.isArray(r.after) ? (r.after as unknown[]).filter((x): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < i) : [] });
  }
  return rows.length ? { id, name: o.name.slice(0, 80), kind: "personal", rows } : null;
}

/** Adds every row of the set after the existing tasks. Returns the new keys and one combined change. */
export function applySet(all: PlanTask[], projectKey: string, set: TaskSet, ctx: { today: ISODate; projectStart: ISODate; reserved?: string[] }): Applied & { added: string[] } {
  let tasks = all; const changed = new Map<string, PlanTask>(); const before = new Map<string, PlanTask>(); const added: string[] = [];
  for (const r of set.rows) {
    const a = addTask(tasks, projectKey, { title: r.title, phase: r.phase, group: r.group, owner: r.owner, duration: r.duration, internal: r.internal, predecessors: r.after.map((i) => added[i]).filter((k): k is string => !!k) }, ctx);
    tasks = a.tasks; added.push(a.key);
    for (const t of a.changed) changed.set(t.key, t);
    for (const t of a.before) if (!before.has(t.key)) before.set(t.key, t);
  }
  return { tasks, changed: [...changed.values()], before: [...before.values()], added };
}
