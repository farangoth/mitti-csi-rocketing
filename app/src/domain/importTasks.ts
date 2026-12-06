import type { PlanTask, Phase, Team } from "../engine/types";
import type { ISODate } from "../engine/workdays";
import { addTask, type Applied } from "./plan";
import { PHASE_NAMES } from "./summary";

/** Import tasks from CSV, 5.14 (FB-1036). The columns are the ones the tasks export writes. Only new tasks are added: an existing task is never overwritten. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell); if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

const OWNERS = ["COM", "CSE", "CDA", "Customer", "AE", "CSM", "Partner"];
export const MAX_ROWS = 200;
export interface ImportRow { line: number; title: string; phase: Phase | null; group: string; owner: Team; duration: number; internal: boolean; predecessors: string[]; error: string }
const unquote = (v: string) => v.replace(/^'(?=[=+\-@])/, "").trim(); // the export adds ' in front of cells that look like formulas

export function readImport(text: string, existing: PlanTask[]): { rows: ImportRow[]; fileError: string } {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], fileError: "The file has no rows. Use the Tasks CSV export as the starting point: a header row, then one task per row." };
  const head = table[0]!.map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iTitle = col("title"), iPhase = col("phase"), iGroup = col("group"), iOwner = col("owner"), iDur = col("duration (working days)", "duration"), iInt = col("internal"), iPred = col("predecessors");
  if (iTitle < 0 || iPhase < 0) return { rows: [], fileError: "The header row needs at least the columns Title and Phase. Use the Tasks CSV export as the starting point." };
  const keys = new Set(existing.map((t) => t.key));
  const body = table.slice(1);
  const rows = body.slice(0, MAX_ROWS).map((r, n): ImportRow => {
    const get = (i: number) => (i >= 0 ? unquote(r[i] ?? "") : "");
    const title = get(iTitle).slice(0, 200), phaseText = get(iPhase);
    const num = Number(phaseText), byName = PHASE_NAMES.findIndex((p, i) => i > 0 && p.toLowerCase() === phaseText.toLowerCase());
    const phase = ([1, 2, 3, 4, 5].includes(num) ? num : byName > 0 ? byName : null) as Phase | null;
    const ownerText = get(iOwner), owner = (OWNERS.includes(ownerText) ? ownerText : "") as Team;
    const durText = get(iDur), duration = durText === "" ? 1 : Number(durText);
    const preds = get(iPred).split(/[;,]/).map((x) => x.trim()).filter(Boolean);
    let error = "";
    if (!title) error = "The title is empty.";
    else if (phase === null) error = `Phase "${phaseText}" is not 1 to 5 or Initiate, Design, Build, Deploy, Transition.`;
    else if (!Number.isInteger(duration) || duration < 1 || duration > 260) error = "Duration must be a whole number of working days, from 1 to 260.";
    else if (ownerText && !owner) error = `Owner "${ownerText}" is not a known team.`;
    else { const bad = preds.find((p) => !keys.has(p)); if (bad) error = `Predecessor ${bad} is not a task in this project.`; }
    return { line: n + 2, title, phase, group: get(iGroup).slice(0, 80) || "Imported tasks", owner, duration, internal: /^(yes|true|1)$/i.test(get(iInt)), predecessors: preds, error };
  });
  return { rows, fileError: body.length > MAX_ROWS ? `Only the first ${MAX_ROWS} rows are read. Split the file to import the rest.` : "" };
}

/** Adds the valid rows one after another, so each one is scheduled after the last. Returns one combined change to save. */
export function applyImport(all: PlanTask[], projectKey: string, rows: ImportRow[], ctx: { today: ISODate; projectStart: ISODate; reserved?: string[] }): Applied & { added: string[] } {
  let tasks = all; const changed = new Map<string, PlanTask>(); const before = new Map<string, PlanTask>(); const added: string[] = [];
  for (const r of rows.filter((x) => !x.error && x.phase !== null)) {
    const a = addTask(tasks, projectKey, { title: r.title, phase: r.phase!, group: r.group, owner: r.owner, duration: r.duration, internal: r.internal, predecessors: r.predecessors }, ctx);
    tasks = a.tasks; added.push(a.key);
    for (const t of a.changed) changed.set(t.key, t);
    for (const t of a.before) if (!before.has(t.key)) before.set(t.key, t);
  }
  return { tasks, changed: [...changed.values()], before: [...before.values()], added };
}
