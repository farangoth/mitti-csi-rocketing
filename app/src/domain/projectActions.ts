import type { Store } from "../engine/store";
import type { ProjectStatus } from "./status";
import { loadProject } from "./projects";

/** Project status and owner changes, 2.2. Re-reads the project first, so nothing newer is overwritten. Every change is logged. Nothing is written to Salesforce (P1). */
export const STATUS_CHOICES: ProjectStatus[] = ["Active", "On hold", "Closing", "Closed", "Cancelled"];

export async function setProjectStatus(store: Store, key: string, status: ProjectStatus, note: string): Promise<void> {
  if (!STATUS_CHOICES.includes(status)) throw new Error("That status is not one of the choices. Pick one from the list.");
  const cur = await loadProject(store, key); if (!cur) throw new Error("The project could not be read. Reload the page and try again.");
  await store.put(`projects/${key}`, { ...cur.project, status }, { log: false });
  await store.note(key, "update", { change: `Status changed from ${cur.project.status} to ${status}`, ...(note.trim() ? { note: note.trim().slice(0, 300) } : {}) });
}

export async function setProjectOwner(store: Store, key: string, owner: { sfId: string; name: string }): Promise<void> {
  if (!owner.sfId || !owner.name.trim()) throw new Error("Pick a person from the list.");
  const cur = await loadProject(store, key); if (!cur) throw new Error("The project could not be read. Reload the page and try again.");
  await store.put(`projects/${key}`, { ...cur.project, ownerId: owner.sfId, ownerName: owner.name.trim(), ownerEmail: "" }, { log: false });
  await store.note(key, "update", { change: `Owner changed from ${cur.project.ownerName} to ${owner.name.trim()}` });
}

export interface ActivityRow { id: string; at: string; by: string; text: string }
/** Reads the activity log in plain words, newest first. */
export async function loadActivity(store: Store, key: string, names: Map<string, string>): Promise<ActivityRow[]> {
  const docs = await store.list(`projects/${key}/log`);
  return docs.map((d) => {
    const x = d.data as { at?: string; by?: string; action?: string; path?: string; detail?: { change?: string; note?: string; tasks?: number } };
    const what = x.detail?.change ?? (x.action === "create" && x.path === `projects/${key}` ? "Project created" : `${x.action ?? "Changed"} ${String(x.path ?? "").replace(`projects/${key}/`, "")}`);
    return { id: d.id, at: String(x.at ?? ""), by: names.get(String(x.by ?? "")) ?? "A teammate", text: `${what}${x.detail?.note ? `. Note: ${x.detail.note}` : ""}` };
  }).sort((a, b) => b.at.localeCompare(a.at));
}
