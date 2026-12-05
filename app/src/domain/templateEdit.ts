import type { Store } from "../engine/store";
import type { Phase, Team, Template, TemplateRow, Tier } from "../engine/types";
import { TIERS } from "../engine/types";
import { generatePlan } from "../engine/generator";
import { referenceSetup } from "../engine/fixtures";

/** Template editing, 5.16. Pure checks first, so a broken template can never be published. Rows are never removed (rule 1). */
export const TEAMS: Team[] = ["COM", "CSE", "CDA", "Customer", "AE", "CSM", "Partner", ""];
export const PHASES: Phase[] = [1, 2, 3, 4, 5];

/** "key", "key:first" or "key:last" point at a row key. */
export const predKey = (ref: string): string => ref.split(":")[0] ?? "";

export function parsePreds(text: string): string[] {
  return text.split(",").map((x) => x.trim()).filter(Boolean);
}

/** Every problem that would stop a publish, in plain sentences. Empty means the template is safe to publish. */
export function validateRows(rows: TemplateRow[]): string[] {
  const out: string[] = [];
  const keys = new Set<string>();
  for (const r of rows) {
    if (keys.has(r.key)) out.push(`Two rows share the key "${r.key}". Give each row its own key.`);
    keys.add(r.key);
  }
  for (const r of rows) {
    const label = `"${r.title || r.key}"`;
    if (!r.title.trim()) out.push(`The row ${r.key} has no title. Add one.`);
    if (!r.group.trim()) out.push(`${label} has no group. Add one.`);
    if (!PHASES.includes(r.phase)) out.push(`${label} has an unknown phase. Use a number from 1 to 5.`);
    for (const p of r.predecessors) {
      const k = predKey(p);
      if (!keys.has(k)) out.push(`${label} waits for "${k}", which is not a row in this template. Fix the predecessor or remove it.`);
      if (k === r.key) out.push(`${label} waits for itself. Remove that predecessor.`);
      const mod = p.split(":")[1];
      if (mod !== undefined && mod !== "first" && mod !== "last") out.push(`${label} has the predecessor "${p}". After the colon, use first or last.`);
    }
    for (const t of TIERS) {
      const e = r.effort?.[t], d = r.duration?.[t];
      if (e !== undefined && (!Number.isFinite(e) || e < 0 || e > 400)) out.push(`${label} has effort ${e} for ${t}. Use hours from 0 to 400.`);
      if (d !== undefined && (!Number.isInteger(d) || d < 1 || d > 120)) out.push(`${label} has duration ${d} for ${t}. Use whole working days from 1 to 120.`);
    }
  }
  // Cycles: depth-first search over template keys.
  const by = new Map(rows.map((r) => [r.key, r]));
  const state = new Map<string, 1 | 2>();
  let cyc: string | null = null;
  const visit = (k: string, path: string[]) => {
    if (cyc) return;
    if (state.get(k) === 2) return;
    if (state.get(k) === 1) { cyc = [...path.slice(path.indexOf(k)), k].join(" to "); return; }
    state.set(k, 1);
    for (const p of by.get(k)?.predecessors ?? []) { const pk = predKey(p); if (by.has(pk) && pk !== k) visit(pk, [...path, k]); }
    state.set(k, 2);
  };
  for (const r of rows) visit(r.key, []);
  if (cyc) out.push(`These rows wait for each other in a loop: ${cyc}. Break the loop by removing one predecessor.`);
  if (out.length === 0) {
    for (const key of ["golive", "handed-over"]) if (!keys.has(key)) out.push(`The template needs the row "${key}". The plan dates and the gap to target depend on it. Add it back, or restore the title and keys.`);
  }
  if (out.length === 0) {
    for (const t of TIERS) {
      try { generatePlan({ id: "check", offering: "Onboarding", tiers: TIERS, version: 0, status: "draft", rows }, referenceSetup(t)); }
      catch (e) { out.push(`A ${t} plan cannot be built from these rows. ${e instanceof Error ? e.message : ""} Check the predecessors and keys.`.replace("  ", " ")); break; }
    }
  }
  return out;
}

/** A new key that is not taken, from a title. */
export function newKey(rows: TemplateRow[], title: string): string {
  const base = (title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "new-task").slice(0, 40);
  const taken = new Set(rows.map((r) => r.key));
  if (!taken.has(base)) return base;
  let n = 2; while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

export function blankRow(rows: TemplateRow[], title: string, phase: Phase, group: string): TemplateRow {
  return { key: newKey(rows, title), phase, group, title, kind: "task", owner: "COM", effort: {}, duration: {}, predecessors: [], repeat: "once", internal: false };
}

/** Which fields changed against the published rows, for the "Review changes" list. */
export function diffRows(before: TemplateRow[], after: TemplateRow[]): string[] {
  const b = new Map(before.map((r) => [r.key, r]));
  const out: string[] = [];
  for (const r of after) {
    const o = b.get(r.key);
    if (!o) { out.push(`Added "${r.title}".`); continue; }
    const f: string[] = [];
    if (o.title !== r.title) f.push("title");
    if (o.group !== r.group) f.push("group");
    if (o.phase !== r.phase) f.push("phase");
    if (o.owner !== r.owner) f.push("owner");
    if (JSON.stringify(o.effort ?? {}) !== JSON.stringify(r.effort ?? {})) f.push("effort");
    if (JSON.stringify(o.duration ?? {}) !== JSON.stringify(r.duration ?? {})) f.push("duration");
    if (o.predecessors.join(",") !== r.predecessors.join(",")) f.push("predecessors");
    if (!!o.internal !== !!r.internal) f.push("internal");
    if (f.length) out.push(`Changed ${f.join(", ")} on "${r.title}".`);
  }
  if (before.map((r) => r.key).join(",") !== after.filter((r) => b.has(r.key)).map((r) => r.key).join(",")) out.push("Changed the order of rows.");
  return out;
}

export function moveRow(rows: TemplateRow[], key: string, by: -1 | 1): TemplateRow[] {
  const i = rows.findIndex((r) => r.key === key), j = i + by;
  if (i < 0 || j < 0 || j >= rows.length) return rows;
  const next = rows.slice();
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

/** An error whose message is safe and useful to show as it is. */
export class TemplateError extends Error {}
export interface PublishResult { version: number; rows: number }

/**
 * Publishes the rows as the next version. A copy of the version is kept under versions/{n}, so older plans can be traced.
 * Projects keep the plan they were generated with; only new projects use the new version (5.16).
 */
export async function publishTemplate(store: Store, t: Template, rows: TemplateRow[], who: { id: string; name: string }, now: string): Promise<PublishResult> {
  const problems = validateRows(rows);
  if (problems.length) throw new TemplateError(problems[0]!);
  const live = await store.get(`templates/${t.id}`);
  if (live && typeof live.version === "number" && live.version !== t.version) throw new TemplateError(`Someone has published version ${live.version} since you opened this page. Reload the page, then make your edits again. Nothing was changed.`);
  const version = t.version + 1;
  await store.put(`templates/${t.id}/versions/${t.version}`, { version: t.version, rows: JSON.stringify(t.rows), savedAt: now });
  for (const [order, row] of rows.entries()) await store.put(`templates/${t.id}/rows/${row.key}`, { ...row, order });
  await store.put(`templates/${t.id}`, { id: t.id, offering: t.offering, tiers: t.tiers as Tier[], version, status: "published", rowCount: rows.length, updatedAt: now, updatedBy: who.id, updatedByName: who.name });
  return { version, rows: rows.length };
}
