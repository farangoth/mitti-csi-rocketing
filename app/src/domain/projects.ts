import { ADD_ONS } from "../engine/seed/catalogues";
import type { Plan, PlanTask, Setup, UseCase } from "../engine/types";
import type { Doc, Store } from "../engine/store";
import { listLive } from "../engine/store";
import type { ISODate } from "../engine/workdays";
import type { Contact } from "./sfClient";
import type { Draft } from "./salesforce";
import type { ProjectRow } from "./filters";
import { mapStatus, statusFlags, type ProjectStatus } from "./status";
import { summarise, type Summary } from "./summary";

/** Project persistence, 3.8. Documents are written first and the project document last, so a half-written project never shows in the list. */
export interface ProjectDoc extends Doc {
  key: string; sfId: string; account: string; accountId: string; teamId: string; teamName: string; opportunityId: string;
  type: string; offering: string; tier: string; ownerId: string; ownerName: string; ownerEmail: string; regionL2: string; regionL1: string;
  status: ProjectStatus; sfStatus: string; sfRag: string; rollout: string; startDate: ISODate; extras: string[];
  modules: Record<string, boolean>; scope: { templatesPlanned: number; addOns: string[]; credits: number };
  templateId: string; templateVersion: number; templateSource: string; createdAt: string; createdBy: string;
  links: Draft["links"] & { salesforce: string }; archived: boolean; summary: Summary;
}

export interface CreateInput {
  draft: Draft; setup: Setup; plan: Plan; contacts: Contact[];
  template: { id: string; version: number; source: "database" | "built-in" };
  user: { id: string; name: string }; today: ISODate; now: string; regionL2: string; regionL1: string; templatesPlanned: number;
}
export const MODULES = { raid: true, raci: true, rag: true, gantt: true, timesheet: true, files: true, nextSteps: true };

export async function createProject(store: Store, i: CreateInput, onProgress?: (done: number, total: number) => void): Promise<string> {
  const key = i.setup.projectKey;
  if (await store.get(`projects/${key}`)) throw new Error(`${key} is already a project. Open it from the Projects list instead.`);
  const summary = summarise({ tasks: i.plan.tasks, goLive: i.plan.goLive, handover: i.plan.handover, today: i.today });
  const credits = i.setup.addOns.reduce((n, k) => n + (ADD_ONS.find((a) => a.key === k)?.credits ?? 0), 0);
  const project: ProjectDoc = {
    key, sfId: i.draft.sfId, account: i.draft.account, accountId: i.draft.accountId, teamId: i.draft.teamId, teamName: i.draft.teamName, opportunityId: i.draft.opportunityId,
    type: i.draft.type, offering: "Onboarding", tier: i.setup.tier, ownerId: i.draft.ownerId, ownerName: i.draft.ownerName, ownerEmail: i.draft.ownerEmail,
    regionL2: i.regionL2, regionL1: i.regionL1, status: mapStatus(i.draft.sfStatus).status, sfStatus: i.draft.sfStatus, sfRag: i.draft.sfRag ?? "",
    rollout: i.setup.rollout, startDate: i.setup.startDate, extras: i.setup.extras, modules: MODULES, scope: { templatesPlanned: i.templatesPlanned, addOns: i.setup.addOns, credits },
    templateId: i.template.id, templateVersion: i.template.version, templateSource: i.template.source, createdAt: i.now, createdBy: i.user.id,
    links: { ...i.draft.links, salesforce: i.draft.sfId }, archived: false, summary,
  };
  const entries: { path: string; data: Doc }[] = [
    ...i.setup.useCases.map((u: UseCase, n) => ({ path: `projects/${key}/usecases/${u.id}`, data: { ...u, wave: n } as Doc })),
    ...i.plan.tasks.map((t) => ({ path: `projects/${key}/tasks/${t.key}`, data: { ...t, projectKey: key } as Doc })),
    ...i.contacts.map((c) => ({ path: `projects/${key}/people/${c.id}`, data: { name: c.name, email: c.email, role: c.title, side: "customer", source: "Salesforce contact", sfId: c.id, active: true } as Doc })),
    { path: `cache/sf-${i.draft.sfId}`, data: { readAt: i.now, readBy: i.user.id, key, sfStatus: i.draft.sfStatus, sfRag: i.draft.sfRag ?? "", pathway: i.draft.pathway, context: i.draft.context, links: i.draft.links, regionL2: i.regionL2, regionL1: i.regionL1 } },
  ];
  const total = entries.length + 1;
  await store.putMany(entries, (d) => onProgress?.(d, total));
  await store.put(`projects/${key}`, project, { log: false });
  onProgress?.(total, total);
  await store.note(key, "create", { fromAcRequest: i.draft.sfId, templateId: i.template.id, templateVersion: i.template.version, templateSource: i.template.source, tier: i.setup.tier, tasks: i.plan.tasks.length });
  return key;
}

export function toRow(p: ProjectDoc, today: ISODate): ProjectRow {
  const flags = statusFlags(p.status, p.sfStatus, p.summary.goLiveTarget, today);
  const f: string[] = [];
  if (flags.mismatch) f.push("Status differs from Salesforce");
  if (flags.stale) f.push("Stale");
  if (flags.unknownStatus) f.push("Unknown Salesforce status");
  if (p.summary.ragOverride) f.push("RAG override");
  return {
    key: p.key, account: p.account, type: p.type, tier: p.tier, ownerId: p.ownerId, ownerName: p.ownerName, region: p.regionL2, phase: p.summary.phaseName, status: p.status, sfStatus: p.sfStatus,
    rag: ({ Green: "On track", Amber: "At risk", Red: "Off track" } as Record<string, string>)[p.summary.rag] ?? p.summary.rag,
    goLiveForecast: p.summary.goLiveForecast, goLiveTarget: p.summary.goLiveTarget ?? "", goLiveGap: p.summary.goLiveGap,
    handoverForecast: p.summary.handoverForecast, handoverTarget: p.summary.handoverTarget ?? "", handoverGap: p.summary.handoverGap,
    daysToGoLive: p.summary.daysToGoLive, completion: p.summary.completion, flags: f, archived: p.archived === true, sfId: p.sfId,
  };
}

export async function loadProjects(store: Store): Promise<ProjectDoc[]> {
  return (await listLive(store, "projects")).map((d) => d.data as ProjectDoc).filter((p) => typeof p.key === "string" && p.summary);
}
export async function loadProject(store: Store, key: string) {
  const project = (await store.get(`projects/${key}`)) as ProjectDoc | null;
  if (!project) return null;
  const [tasks, usecases, nextsteps, people, cache] = await Promise.all([
    store.list(`projects/${key}/tasks`), listLive(store, `projects/${key}/usecases`), listLive(store, `projects/${key}/nextsteps`), listLive(store, `projects/${key}/people`),
    store.get(`cache/sf-${project.sfId}`),
  ]);
  return {
    project, cache,
    /** Every task key ever used, archived ones too. New keys are numbered after these (3.2). */
    taskKeys: tasks.map((d) => d.id),
    tasks: tasks.filter((d) => d.data.archived !== true).map((d) => d.data as unknown as PlanTask).sort((a, b) => a.key.localeCompare(b.key)),
    usecases: usecases.map((d) => d.data as unknown as UseCase & { wave: number }).sort((a, b) => a.wave - b.wave),
    nextsteps: nextsteps.map((d) => ({ id: d.id, ...d.data })) as (Doc & { id: string; order?: number; text: string; owner?: string; due?: string })[],
    people: people.map((d) => ({ id: d.id, ...d.data })) as (Doc & { id: string; name: string; role: string; email: string })[],
  };
}

export async function addNextStep(store: Store, key: string, s: { text: string; owner: string; due: string; order: number; customerVisible?: boolean }, id: string): Promise<void> {
  const text = s.text.trim();
  if (!text) throw new Error("Write the next step before you add it.");
  await store.put(`projects/${key}/nextsteps/${id}`, { text, owner: s.owner.trim(), due: s.due, order: s.order, customerVisible: s.customerVisible === true });
}
