import type { Store } from "../engine/store";
import type { McpCap } from "../lib/claude";
import type { ISODate } from "../engine/workdays";
import { loadProject } from "./projects";
import { keyDatesFrom } from "./plan";
import { summarise } from "./summary";
import { sfQuery, SalesforceError } from "./sfClient";
import { requestDetailQuery, toDraft } from "./salesforce";

/** How old the stored Salesforce data is, in plain words (5.1). */
export function dataAge(readAt: string | undefined, nowMs: number): string {
  const t = readAt ? Date.parse(readAt) : NaN;
  if (!Number.isFinite(t)) return "Salesforce data was not read yet.";
  const mins = Math.max(0, Math.round((nowMs - t) / 60000));
  if (mins < 1) return "Salesforce data was read just now.";
  if (mins < 60) return `Salesforce data was read ${mins} ${mins === 1 ? "minute" : "minutes"} ago.`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `Salesforce data was read ${hours} ${hours === 1 ? "hour" : "hours"} ago.`;
  return `Salesforce data was read ${Math.round(hours / 24)} days ago.`;
}

/**
 * Reads the AC Request again (read only, P1) and updates the Salesforce copy and the Salesforce status, RAG, links, and regions on the project.
 * It never changes the plan, the platform status, or the owner.
 */
export async function refreshFromSalesforce(store: Store, mcp: McpCap, key: string, today: ISODate, now: string, userId: string): Promise<void> {
  const cur = await loadProject(store, key);
  if (!cur) throw new Error("The project could not be read. Reload the page and try again.");
  const [raw] = await sfQuery(mcp, requestDetailQuery(cur.project.sfId));
  if (!raw) throw new SalesforceError("That AC Request was not found, or it is no longer assigned to you. Nothing was changed.");
  const d = toDraft(raw, today);
  await store.put(`cache/sf-${d.sfId || cur.project.sfId}`, { readAt: now, readBy: userId, key, sfStatus: d.sfStatus, sfRag: d.sfRag ?? "", pathway: d.pathway, context: d.context, links: d.links, regionL2: d.regionL2.value ?? "", regionL1: d.regionL1.value ?? "" }, { log: false });
  const fresh = await loadProject(store, key); // read again so nothing newer is overwritten
  if (!fresh) return;
  const p = fresh.project;
  await store.put(`projects/${key}`, { ...p, sfStatus: d.sfStatus, sfRag: d.sfRag ?? "", links: { ...p.links, ...d.links, salesforce: p.sfId }, regionL2: d.regionL2.value ?? p.regionL2, regionL1: d.regionL1.value ?? p.regionL1 }, { log: false });
  await store.note(key, "update", { change: "Salesforce data refreshed" });
}

/**
 * Recomputes the stored summary (RAG, gaps, progress) from the tasks, so lists and Home are not stale after days of no edits (I-63).
 * Returns true when something changed. Writes nothing when the summary is the same.
 */
export async function refreshSummary(store: Store, key: string, today: ISODate): Promise<boolean> {
  const cur = await loadProject(store, key);
  if (!cur || cur.tasks.length === 0) return false;
  const p = cur.project;
  const { goLive, handover } = keyDatesFrom(cur.tasks, p.summary);
  const summary = summarise({ tasks: cur.tasks, goLive, handover, today, override: p.summary.ragOverride });
  if (JSON.stringify(summary) === JSON.stringify(p.summary)) return false;
  await store.put(`projects/${key}`, { ...p, summary }, { log: false });
  return true;
}
