import type { Doc, Store } from "../engine/store";
import type { PlanTask } from "../engine/types";
import type { ISODate } from "../engine/workdays";
import { keyDatesFrom, type Applied } from "./plan";
import { summarise } from "./summary";
import type { ProjectDoc } from "./projects";

/** Saves a plan change: changed tasks first, then the project summary, then one log entry that keeps the old values for undo (7.6). */
export async function commitChange(store: Store, passed: ProjectDoc, a: Applied, label: string, today: ISODate): Promise<ProjectDoc> {
  if (a.changed.length === 0) return passed;
  // Read the project again, so a status, owner, or module change made a moment ago is not overwritten by the page's older copy.
  const p = ((await store.get(`projects/${passed.key}`)) as ProjectDoc | null) ?? passed;
  await store.putMany(a.changed.map((t) => ({ path: `projects/${p.key}/tasks/${t.key}`, data: { ...t, projectKey: p.key } as unknown as Doc })));
  const { goLive, handover } = keyDatesFrom(a.tasks, p.summary);
  const summary = summarise({ tasks: a.tasks, goLive, handover, today, override: p.summary.ragOverride });
  const next: ProjectDoc = { ...p, summary };
  await store.put(`projects/${p.key}`, next, { log: false });
  await store.note(p.key, "update", { change: label, tasks: a.changed.map((t) => t.key), before: a.before.map((t) => ({ key: t.key, status: t.status, start: t.start, end: t.end, duration: t.duration, owner: t.owner, title: t.title })) as unknown as Doc[] });
  return next;
}

/** Undo puts the earlier values back and re-saves the summary. A task that was added is archived instead of deleted. */
export async function undoChange(store: Store, p: ProjectDoc, current: PlanTask[], a: Applied, added: string | null, today: ISODate): Promise<ProjectDoc> {
  if (added) await store.archive(`projects/${p.key}/tasks/${added}`);
  const restored = new Map(a.before.map((t) => [t.key, t]));
  const tasks = current.filter((t) => t.key !== added).map((t) => restored.get(t.key) ?? t);
  return commitChange(store, p, { tasks, changed: a.before.filter((t) => t.key !== added), before: a.changed.filter((t) => t.key !== added) }, "undo", today);
}
