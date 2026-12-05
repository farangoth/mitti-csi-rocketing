import type { Store } from "../engine/store";
import type { PlanTask } from "../engine/types";
import type { ISODate } from "../engine/workdays";
import type { Suggestion } from "./advisor";
import { addTask, applyChange } from "./plan";
import { commitChange } from "./planStore";
import { addNextStep, type ProjectDoc } from "./projects";

const PREFIX: Record<string, string> = { Risk: "R", Action: "A", Issue: "I", Decision: "D" };
export const nextRaidKey = (keys: string[], type: string) => `${PREFIX[type] ?? "R"}-${String(keys.filter((k) => k.startsWith(`${PREFIX[type]}-`)).reduce((m, k) => Math.max(m, Number(k.slice(2)) || 0), 0) + 1).padStart(2, "0")}`;
const LABEL = "Applied from Claude suggestion";

/** Applies one checked suggestion, and logs it with the user's name (5.18). Plan changes are re-checked against the current plan. */
export async function applySuggestion(store: Store, p: ProjectDoc, tasks: PlanTask[], s: Suggestion, today: ISODate, nextStepOrder: number, label: string = LABEL): Promise<void> {
  const a = s.apply;
  const ctx = { today, projectStart: p.startDate, reserved: (await store.list(`projects/${p.key}/tasks`)).map((d) => d.id) };
  if (a.kind === "plan") { await commitChange(store, p, applyChange(tasks, a.key, a.change, ctx), `${label}: ${s.preview}`, today); return; }
  if (a.kind === "addTask") {
    const r = addTask(tasks, p.key, { title: a.title, phase: a.phase, group: a.group, owner: a.owner, duration: a.duration, internal: a.internal, predecessors: a.predecessors }, ctx);
    await commitChange(store, p, r, `${label}: ${s.preview}`, today); return;
  }
  if (a.kind === "nextStep") {
    await addNextStep(store, p.key, { text: a.text, owner: a.owner, due: a.due, order: nextStepOrder, customerVisible: false }, crypto.randomUUID());
    await store.note(p.key, "update", { change: `${label}: ${s.preview}` }); return;
  }
  if (a.kind === "raidUpdate") {
    const path = `projects/${p.key}/raid/${a.key}`; const cur = await store.get(path);
    if (!cur) throw new Error(`RAID item ${a.key} was not found. Reload the page and try again.`);
    await store.put(path, { ...cur, ...a.fields } as never);
    await store.note(p.key, "update", { change: `${label}: ${s.preview}` }); return;
  }
  const keys = (await store.list(`projects/${p.key}/raid`)).map((d) => d.id); // archived items count too, so a key is never reused
  const key = nextRaidKey(keys, a.type);
  await store.put(`projects/${p.key}/raid/${key}`, { key, type: a.type, title: a.title, owner: a.owner, due: a.due, status: "Open", internal: true, ...(a.probability ? { probability: a.probability } : {}), ...(a.impact ? { impact: a.impact } : {}), mitigation: "" });
  await store.note(p.key, "update", { change: `${label}: ${s.preview}` });
}
