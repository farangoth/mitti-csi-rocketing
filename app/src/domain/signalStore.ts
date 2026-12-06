import type { Store, Doc } from "../engine/store";
import { listLive } from "../engine/store";
import type { McpCap } from "../lib/claude";
import { normalisePayload } from "../lib/payload";
import { addDays } from "./timesheet";
import { emailSource, evidenceLabel, gongSources, threadIds, type Signal, type Source } from "./signals";
import type { ISODate } from "../engine/workdays";

export const GLEAN = "Glean";
const FREE = /^(gmail|googlemail|outlook|hotmail|yahoo|icloud|live|me|proton|protonmail)\./i;

/** The customer's email domains, from the project's customer contacts. Free mail domains are never used (4.3). */
export const customerDomains = (people: { side?: unknown; email?: unknown }[]): string[] =>
  [...new Set(people.filter((p) => p.side === "customer" && typeof p.email === "string").map((p) => String(p.email).split("@")[1]?.toLowerCase() ?? "").filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) && !FREE.test(d)))].slice(0, 3);

export interface Fetched { sources: Source[]; notes: string[] }
/** Reads calls through Glean and emails from the viewer's own Gmail. Each source can fail alone, and says so (rule 8). */
export async function fetchSources(mcp: McpCap, i: { account: string; domains: string[]; since: ISODate }): Promise<Fetched> {
  const sources: Source[] = []; const notes: string[] = [];
  try {
    const r = await mcp.callTool(GLEAN, "search", { query: i.account, app: "gong", after: i.since, num_results: 8, sort_by_recency: true, _user_goal: `Find recent customer calls with ${i.account} to update a project plan.` });
    sources.push(...gongSources(normalisePayload(r.payload ?? r)));
  } catch { notes.push("Gong calls could not be read through Glean, so they were skipped."); }
  if (i.domains.length === 0) notes.push("No customer email domain is known, so emails were skipped. Add customer contacts with email addresses on the People tab.");
  else {
    try {
      const q = `(${i.domains.map((d) => `from:@${d} OR to:@${d} OR cc:@${d}`).join(" OR ")}) after:${i.since.replace(/-/g, "/")}`;
      const r = await mcp.callTool("Gmail", "search_threads", { query: q, pageSize: 8 });
      for (const id of threadIds(normalisePayload(r.payload ?? r))) {
        try { const t = await mcp.callTool("Gmail", "get_thread", { threadId: id, messageFormat: "PLAIN_TEXT" }); const s = emailSource(id, normalisePayload(t.payload ?? t)); if (s) sources.push(s); } catch { /* one thread failing does not stop the scan */ }
      }
    } catch { notes.push("Your Gmail could not be read, so emails were skipped."); }
  }
  return { sources, notes };
}

const base = (key: string) => `projects/${key}/signals`;
export const sinceFor = (last: string | null, today: ISODate): ISODate => (last ? addDays(last.slice(0, 10), -1) : addDays(today, -14)) // one day back, because the sources differ on whether the date is included. Signals are saved once by id, so repeats are dropped.;

export async function loadSignals(store: Store, key: string): Promise<{ signals: Signal[]; lastScan: string | null }> {
  const docs = await listLive(store, base(key));
  const meta = await store.get(`projects/${key}/meta/signals`);
  const lastScan = typeof meta?.lastScan === "string" ? meta.lastScan : null;
  return { signals: docs.map((d) => d.data as unknown as Signal).sort((a, b) => b.score - a.score), lastScan };
}
/** New signals are saved once. A signal that was dismissed earlier is never put back (5.25). Only the excerpt and the link are kept, never the transcript or email body. */
export async function saveSignals(store: Store, key: string, found: Signal[], existing: Signal[], nowIso: string): Promise<number> {
  const have = new Set(existing.map((s) => s.id)); let n = 0;
  for (const s of found) { if (have.has(s.id)) continue; await store.put(`${base(key)}/${s.id}`, { ...s, internal: true } as unknown as Doc, { log: false }); n++; }
  await store.put(`projects/${key}/meta/signals`, { lastScan: nowIso } as unknown as Doc, { log: false });
  return n;
}
export async function setStatus(store: Store, key: string, s: Signal, status: Signal["status"]): Promise<void> {
  await store.put(`${base(key)}/${s.id}`, { ...s, status, internal: true } as unknown as Doc, { log: false });
}
/** "Applied from Gong call 3 Dec, confidence high". */
export const appliedLabel = (s: Signal) => `Applied from ${evidenceLabel(s.evidence)}, confidence ${s.confidence}`;
