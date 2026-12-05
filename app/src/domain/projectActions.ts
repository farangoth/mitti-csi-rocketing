import type { Store } from "../engine/store";
import type { ProjectStatus } from "./status";
import { loadProject } from "./projects";
import { checkLink } from "./attachments";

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

/** Modules a project can switch off, 5.1 (P7). The data is kept; only the tab or block is hidden. */
export const MODULE_CHOICES: { key: string; label: string }[] = [
  { key: "raid", label: "RAID" }, { key: "raci", label: "RACI" }, { key: "gantt", label: "Gantt" }, { key: "nextSteps", label: "Next steps" }, { key: "timesheet", label: "Time tab" },
];
/** A module is on unless it is set to false, so older projects keep every module. */
export const moduleOn = (p: { modules?: Record<string, boolean> }, key: string): boolean => p.modules?.[key] !== false;

export async function setProjectModules(store: Store, key: string, modules: Record<string, boolean>): Promise<void> {
  const cur = await loadProject(store, key); if (!cur) throw new Error("The project could not be read. Reload the page and try again.");
  const next = { ...cur.project.modules };
  for (const m of MODULE_CHOICES) if (typeof modules[m.key] === "boolean") next[m.key] = modules[m.key]!;
  await store.put(`projects/${key}`, { ...cur.project, modules: next }, { log: false });
  const off = MODULE_CHOICES.filter((m) => next[m.key] === false).map((m) => m.label);
  await store.note(key, "update", { change: off.length ? `Modules switched off: ${off.join(", ")}` : "All modules switched on" });
}

/** Archives a project. It leaves the lists and can be restored (rule 1). Nothing is changed in Salesforce. */
export async function archiveProject(store: Store, key: string): Promise<void> {
  const cur = await loadProject(store, key); if (!cur) throw new Error("The project could not be read. Reload the page and try again.");
  await store.archive(`projects/${key}`);
  await store.note(key, "update", { change: "Project archived" });
}
export async function restoreProject(store: Store, key: string): Promise<void> {
  await store.restore(`projects/${key}`);
  await store.note(key, "update", { change: "Project restored" });
}
/** Archived projects, for the restore list. */
export async function listArchivedProjects(store: Store): Promise<{ key: string; account: string }[]> {
  return (await store.list("projects")).filter((d) => d.data.archived === true && typeof d.data.key === "string").map((d) => ({ key: String(d.data.key), account: String(d.data.account ?? "") }));
}

/** Details that Salesforce may leave empty or get wrong, 5.4. The plan, the dates, and the tier are not editable here. */
export interface ProjectDetails { regionL2: string; regionL1: string; periscopeOrgId: string; jira: string; trumpetPod: string; templatesPlanned: number }
export function validateDetails(d: ProjectDetails): { ok: true; value: ProjectDetails } | { ok: false; error: string } {
  const text = (v: string, label: string, max: number) => (v.trim().length > max ? `${label} is over ${max} characters. Shorten it.` : "");
  const err = text(d.regionL2, "The region", 60) || text(d.regionL1, "The wider region", 60);
  if (err) return { ok: false, error: err };
  const org = d.periscopeOrgId.trim();
  if (org && !/^[A-Za-z0-9_-]{1,64}$/.test(org)) return { ok: false, error: "The Periscope organization ID can only have letters, digits, hyphens, and underscores, up to 64 characters." };
  if (!Number.isInteger(d.templatesPlanned) || d.templatesPlanned < 0 || d.templatesPlanned > 500) return { ok: false, error: "Templates planned is a whole number from 0 to 500." };
  const links: Record<string, string> = {};
  for (const [k, label] of [["jira", "Jira link"], ["trumpetPod", "Trumpet Pod link"]] as const) {
    const raw = d[k].trim(); if (!raw) { links[k] = ""; continue; }
    const c = checkLink(raw, ""); if (!c.ok) return { ok: false, error: `The ${label} was not saved. ${c.error}` };
    links[k] = c.url;
  }
  return { ok: true, value: { regionL2: d.regionL2.trim(), regionL1: d.regionL1.trim(), periscopeOrgId: org, jira: links.jira!, trumpetPod: links.trumpetPod!, templatesPlanned: d.templatesPlanned } };
}
export async function updateProjectDetails(store: Store, key: string, input: ProjectDetails): Promise<void> {
  const v = validateDetails(input); if (!v.ok) throw new Error(v.error);
  const cur = await loadProject(store, key); if (!cur) throw new Error("The project could not be read. Reload the page and try again.");
  const p = cur.project, x = v.value;
  const changed = ([["region", p.regionL2, x.regionL2], ["wider region", p.regionL1, x.regionL1], ["Periscope organization ID", p.links?.periscopeOrgId ?? "", x.periscopeOrgId], ["Jira link", p.links?.jira ?? "", x.jira], ["Trumpet Pod link", p.links?.trumpetPod ?? "", x.trumpetPod], ["templates planned", String(p.scope.templatesPlanned), String(x.templatesPlanned)]] as const).filter(([, a, b]) => a !== b).map(([n]) => n);
  if (changed.length === 0) return;
  await store.put(`projects/${key}`, { ...p, regionL2: x.regionL2, regionL1: x.regionL1, links: { ...p.links, periscopeOrgId: x.periscopeOrgId, jira: x.jira, trumpetPod: x.trumpetPod }, scope: { ...p.scope, templatesPlanned: x.templatesPlanned } }, { log: false });
  await store.note(key, "update", { change: `Details changed: ${changed.join(", ")}` });
}
