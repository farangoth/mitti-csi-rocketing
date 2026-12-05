import type { PlanTask } from "../engine/types";

export type LaneBy = "none" | "owner" | "phase" | "group";
export const LANE_OPTIONS: [LaneBy, string][] = [["none", "No lanes"], ["owner", "Owner"], ["phase", "Phase"], ["group", "Group"]];
const PHASES = ["", "Initiate", "Design", "Build", "Deploy", "Transition"];

export interface Lane { id: string; label: string; tasks: PlanTask[] }

/** Splits tasks into lanes, in a stable order: phases by number, everything else by name, empty values last. Lanes never change a task (5.3). */
export function lanesOf(tasks: PlanTask[], by: LaneBy): Lane[] {
  if (by === "none") return [{ id: "all", label: "All tasks", tasks }];
  const val = (t: PlanTask) => by === "owner" ? (t.owner || "No owner") : by === "phase" ? (PHASES[t.phase] ?? `Phase ${t.phase}`) : (t.group || "No group");
  const map = new Map<string, PlanTask[]>();
  for (const t of tasks) { const k = val(t); map.set(k, [...(map.get(k) ?? []), t]); }
  const empty = new Set(["No owner", "No group"]);
  const keys = [...map.keys()].sort((a, b) => by === "phase" ? PHASES.indexOf(a) - PHASES.indexOf(b) : Number(empty.has(a)) - Number(empty.has(b)) || a.localeCompare(b));
  return keys.map((k) => ({ id: k, label: k, tasks: map.get(k)! }));
}

export const dropId = (lane: string, status: string) => `${lane}||${status}`;
export const statusOfDrop = (id: string): string => id.slice(id.lastIndexOf("||") + 2);
