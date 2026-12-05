import type { PlanTask } from "../engine/types";
import type { ProjectDoc } from "./projects";
import type { ISODate } from "../engine/workdays";

/**
 * The customer view is built from this projection, and nothing else (2.6, 8.8).
 * Every field is picked by name. Internal data cannot appear because it is never copied here:
 * no ARR, credits, internal notes, internal tasks or RAID items, time, effort, delay, baseline, or Salesforce context.
 */
export interface CustomerKeyDate { forecast: ISODate; target: ISODate | null; gap: number }
export interface CustomerView {
  account: string; key: string; phaseName: string; completion: number; rag: string;
  goLive: CustomerKeyDate; handover: CustomerKeyDate;
  tasks: { key: string; title: string; phase: number; group: string; owner: string; status: string; start: ISODate; end: ISODate; milestone: boolean }[];
  nextSteps: { text: string; owner: string; due: string }[];
  raid: { key: string; type: string; title: string; owner: string; due: string; status: string }[];
  raci: { label: string; cells: { person: string; value: string }[] }[];
}

type Rec = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

export interface CustomerSource {
  project: ProjectDoc; tasks: PlanTask[]; nextsteps: (Rec & { text: string })[]; raid: Rec[]; raci: Rec[]; people: (Rec & { id: string; name: string })[];
}
export function toCustomerView(src: CustomerSource): CustomerView {
  const s = src.project.summary;
  const personName = (id: string) => (id === "owner" ? src.project.ownerName : src.people.find((p) => p.id === id && p.active !== false)?.name ?? "");
  return {
    account: src.project.account, key: src.project.key, phaseName: s.phaseName, completion: s.completion, rag: s.rag,
    goLive: { forecast: s.goLiveForecast, target: s.goLiveTarget, gap: s.goLiveGap },
    handover: { forecast: s.handoverForecast, target: s.handoverTarget, gap: s.handoverGap },
    tasks: src.tasks.filter((t) => t.internal === false && !t.archived && t.status !== "Cancelled").map((t) => ({ key: t.key, title: t.title, phase: t.phase, group: t.group, owner: t.owner, status: t.status, start: t.start, end: t.end, milestone: t.kind === "milestone" })),
    nextSteps: src.nextsteps.filter((n) => n.customerVisible === true).map((n) => ({ text: str(n.text), owner: str(n.owner), due: str(n.due) })),
    raid: src.raid.filter((r) => r.internal === false && r.archived !== true).map((r) => ({ key: str(r.key), type: str(r.type), title: str(r.title), owner: str(r.owner), due: str(r.due), status: str(r.status) })),
    raci: src.raci.filter((r) => r.archived !== true).map((r) => ({ label: str(r.label), cells: Object.entries((r.cells ?? {}) as Rec).filter(([, v]) => typeof v === "string" && v).map(([k, v]) => ({ person: personName(k), value: str(v) })).filter((c) => c.person) })),
  };
}
