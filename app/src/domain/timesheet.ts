import { formatDate, parseDate, type ISODate } from "../engine/workdays";

/** Timesheet maths, 5.15. Hours are in steps of 0.25. Totals above capacity are shown as they are (FB-1028). */
export const CAPACITY = 40; // D29
export const NON_PROJECT = ["Admin", "Internal initiatives", "Training and enablement", "Leave"] as const;
export type Entries = Record<string, Record<ISODate, number>>; // rowId -> day -> hours

const DAY = 86_400_000;
export const addDays = (d: ISODate, n: number): ISODate => formatDate(parseDate(d) + n * DAY);
/** Monday of the week that contains the date. */
export function weekStart(d: ISODate): ISODate { const dow = new Date(parseDate(d)).getUTCDay(); return addDays(d, -((dow + 6) % 7)); }
export const weekDays = (start: ISODate): ISODate[] => [0, 1, 2, 3, 4].map((i) => addDays(start, i));

/** Parses what the person typed. Empty means no hours. Returns an error message in plain words, or the number. */
export function parseHours(text: string): { ok: true; hours: number } | { ok: false; error: string } {
  const t = text.trim().replace(",", ".");
  if (t === "") return { ok: true, hours: 0 };
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return { ok: false, error: "Hours are a number, zero or more." };
  if (n > 24) return { ok: false, error: "A day has 24 hours. Check the number." };
  if (Math.abs(n * 4 - Math.round(n * 4)) > 1e-9) return { ok: false, error: "Hours are in steps of 0.25, for example 1.5 or 0.75." };
  return { ok: true, hours: n };
}
export const rowTotal = (row: Record<ISODate, number> | undefined, days: ISODate[]): number => days.reduce((s, d) => s + (row?.[d] ?? 0), 0);
export const weekTotal = (e: Entries, days: ISODate[]): number => Object.values(e).reduce((s, r) => s + rowTotal(r, days), 0);
export const dayTotal = (e: Entries, day: ISODate): number => Object.values(e).reduce((s, r) => s + (r[day] ?? 0), 0);
/** Copies last week's rows to this week, shifted by seven days. Cells that already have hours are kept. */
export function copyWeek(prev: Entries, current: Entries): Entries {
  const out: Entries = JSON.parse(JSON.stringify(current)) as Entries;
  for (const [row, days] of Object.entries(prev)) for (const [d, h] of Object.entries(days)) {
    const to = addDays(d, 7);
    const cell = (out[row] ??= {});
    if (!cell[to] && h > 0) cell[to] = h;
  }
  return out;
}
/** Hours a project row shows in Mode A: its own hours plus the hours split by task (5.15). */
export function projectHours(e: Entries, key: string, day: ISODate): { own: number; byTask: number } {
  let byTask = 0;
  for (const [row, days] of Object.entries(e)) if (row.startsWith(`t:${key}-`)) byTask += days[day] ?? 0;
  return { own: e[`p:${key}`]?.[day] ?? 0, byTask };
}

/** Every logged cell, flat. `weeks` is the list of the person's week documents. Used for the CSV and for "hours you logged" (5.14, 5.15). */
export interface TimeRow { date: ISODate; row: string; hours: number }
export function flatten(weeks: { entries?: Entries }[]): TimeRow[] {
  const out: TimeRow[] = [];
  for (const w of weeks) for (const [row, days] of Object.entries(w.entries ?? {})) for (const [date, hours] of Object.entries(days)) if (hours > 0) out.push({ date, row, hours });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.row.localeCompare(b.row));
}
export const hoursOnTask = (rows: TimeRow[], taskKey: string) => rows.filter((r) => r.row === `t:${taskKey}`).reduce((s, r) => s + r.hours, 0);
export function timeCsv(rows: TimeRow[], csvCell: (v: unknown) => string): string {
  const label = (r: string) => (r.startsWith("p:") ? ["Project", r.slice(2)] : r.startsWith("t:") ? ["Task", r.slice(2)] : ["Non-project", r.slice(2)]);
  return ["Date,Kind,Row,Hours", ...rows.map((r) => [r.date, ...label(r.row), r.hours].map(csvCell).join(","))].join("\r\n") + "\r\n";
}

/** Your own hours on one project, for the project Time tab (5.1): split on the project row, by task, and by week. Only the signed-in person's time is read. */
export interface ProjectTime { total: number; onProject: number; byTask: { taskKey: string; hours: number }[]; byWeek: { week: ISODate; hours: number }[] }
export function projectTime(rows: TimeRow[], key: string): ProjectTime {
  const mine = rows.filter((r) => r.row === `p:${key}` || r.row.startsWith(`t:${key}-`));
  const task = new Map<string, number>(), week = new Map<ISODate, number>();
  let onProject = 0;
  for (const r of mine) {
    if (r.row === `p:${key}`) onProject += r.hours; else task.set(r.row.slice(2), (task.get(r.row.slice(2)) ?? 0) + r.hours);
    const w = weekStart(r.date); week.set(w, (week.get(w) ?? 0) + r.hours);
  }
  return {
    total: mine.reduce((n, r) => n + r.hours, 0), onProject,
    byTask: [...task].map(([taskKey, hours]) => ({ taskKey, hours })).sort((a, b) => b.hours - a.hours || a.taskKey.localeCompare(b.taskKey)),
    byWeek: [...week].map(([w, hours]) => ({ week: w, hours })).sort((a, b) => b.week.localeCompare(a.week)),
  };
}
