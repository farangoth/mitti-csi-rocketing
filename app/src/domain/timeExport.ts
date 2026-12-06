import type { Store } from "../engine/store";
import type { ISODate } from "../engine/workdays";
import { flatten, type Entries, type TimeRow } from "./timesheet";

/** Time CSV for another person (managers and admin only, 5.14). Hours only. Every export is logged. */
export interface DirectoryEntry { id: string; name: string; sfId: string }

export const inRange = (rows: TimeRow[], from: ISODate, to: ISODate): TimeRow[] => rows.filter((r) => r.date >= from && r.date <= to);

export function timeCsvFor(person: string, rows: TimeRow[], csvCell: (v: unknown) => string): string {
  const label = (r: string) => (r.startsWith("p:") ? ["Project", r.slice(2)] : r.startsWith("t:") ? ["Task", r.slice(2)] : ["Non-project", r.slice(2)]);
  return ["Person,Date,Kind,Row,Hours", ...rows.map((r) => [person, r.date, ...label(r.row), r.hours].map(csvCell).join(","))].join("\r\n") + "\r\n";
}

/** Keeps a small record of who has opened the platform, so a manager can pick a person. Name and Salesforce id only. */
export async function rememberViewer(store: Store, userId: string, name: string, sfId: string): Promise<void> {
  const cur = await store.get(`directory/${userId}`);
  if (cur && cur.name === name && cur.sfId === sfId) return;
  await store.put(`directory/${userId}`, { name, sfId }, { log: false });
}

export async function listDirectory(store: Store): Promise<DirectoryEntry[]> {
  const docs = await store.list("directory");
  return docs.map((d) => ({ id: d.id, name: String((d.data as { name?: unknown }).name ?? ""), sfId: String((d.data as { sfId?: unknown }).sfId ?? "") }))
    .filter((e) => e.id && e.name).sort((a, b) => a.name.localeCompare(b.name));
}

export async function exportTimeOf(store: Store, e: DirectoryEntry, from: ISODate, to: ISODate, csvCell: (v: unknown) => string): Promise<{ csv: string; entries: number }> {
  const weeks = (await store.list(`time/${e.id}/weeks`)).map((x) => x.data as { entries?: Entries });
  const rows = inRange(flatten(weeks), from, to);
  return { csv: timeCsvFor(e.name, rows, csvCell), entries: rows.length };
}

/** Written after the file is saved, so the log only ever says what was really exported. */
export async function logTimeExport(store: Store, e: DirectoryEntry, from: ISODate, to: ISODate, by: { id: string; name: string }, now: string, entries: number): Promise<void> {
  await store.put(`timeExports/${crypto.randomUUID()}`, { by: by.id, byName: by.name, of: e.id, ofName: e.name, from, to, entries, at: now }, { log: false });
}
