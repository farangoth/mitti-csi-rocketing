import type { ProjectStatus } from "./status";

/** Projects list filters, sort, and CSV (5.3). */
export interface ProjectRow {
  key: string; account: string; type: string; tier: string; ownerId: string; ownerName: string; region: string; phase: string; status: ProjectStatus; sfStatus: string;
  rag: string; goLiveForecast: string; goLiveTarget: string; goLiveGap: number; handoverForecast: string; handoverTarget: string; handoverGap: number;
  daysToGoLive: number; completion: number; flags: string[]; archived?: boolean; sfId: string;
}
export interface Filters { region: string[]; owner: string[]; type: string[]; tier: string[]; status: string[]; phase: string[]; rag: string[]; mine: boolean; includeClosed: boolean }
export const EMPTY_FILTERS: Filters = { region: [], owner: [], type: [], tier: [], status: [], phase: [], rag: [], mine: true, includeClosed: false };
export const FILTER_KEYS = ["region", "owner", "type", "tier", "status", "phase", "rag"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

const value = (r: ProjectRow, k: FilterKey): string => (k === "owner" ? r.ownerName : r[k]);

/** Default view is "My projects, not closed" (FB-1011). One click shows everyone's. */
export function applyFilters(rows: ProjectRow[], f: Filters, myId: string | null): ProjectRow[] {
  return rows.filter((r) => {
    if (r.archived) return false;
    if (f.mine && myId && r.ownerId !== myId) return false;
    if (!f.includeClosed && (r.status === "Closed" || r.status === "Cancelled")) return false;
    return FILTER_KEYS.every((k) => f[k].length === 0 || f[k].includes(value(r, k)));
  });
}
export function countActive(f: Filters): number {
  return FILTER_KEYS.reduce((n, k) => n + f[k].length, 0);
}
export function optionsFor(rows: ProjectRow[], k: FilterKey): string[] {
  return [...new Set(rows.map((r) => value(r, k)).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export type SortKey = keyof ProjectRow;
export function sortRows(rows: ProjectRow[], key: SortKey, dir: "asc" | "desc"): ProjectRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = a[key], y = b[key];
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""), "en", { numeric: true });
    return c * sign || a.key.localeCompare(b.key, "en", { numeric: true });
  });
}

export interface SavedFilter { name: string; filters: Filters }
export function saveFilter(list: SavedFilter[], name: string, filters: Filters): SavedFilter[] {
  const n = name.trim();
  if (!n) throw new Error("Give the filter a name before you save it.");
  return [...list.filter((s) => s.name !== n), { name: n, filters }];
}

// ---------- CSV ----------
/** Cells that start with = + - @ tab or CR are read as formulas by spreadsheets. Prefix them so they stay text. */
export function csvCell(v: unknown): string {
  let t = v === null || v === undefined ? "" : String(v);
  if (typeof v !== "number" && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export const CSV_COLUMNS: { header: string; get: (r: ProjectRow) => unknown }[] = [
  { header: "Key", get: (r) => r.key }, { header: "Account", get: (r) => r.account }, { header: "Type", get: (r) => r.type }, { header: "Tier", get: (r) => r.tier },
  { header: "Owner", get: (r) => r.ownerName }, { header: "Region", get: (r) => r.region }, { header: "Phase", get: (r) => r.phase }, { header: "Status", get: (r) => r.status },
  { header: "RAG", get: (r) => r.rag }, { header: "Go-live forecast", get: (r) => r.goLiveForecast }, { header: "Go-live target", get: (r) => r.goLiveTarget },
  { header: "Go-live gap (working days)", get: (r) => r.goLiveGap }, { header: "Handover forecast", get: (r) => r.handoverForecast }, { header: "Handover target", get: (r) => r.handoverTarget },
  { header: "Handover gap (working days)", get: (r) => r.handoverGap }, { header: "Working days to go-live", get: (r) => r.daysToGoLive },
  { header: "Completion %", get: (r) => Math.round(r.completion * 100) }, { header: "Flags", get: (r) => r.flags.join("; ") },
];
export function toCsv(rows: ProjectRow[]): string {
  return [CSV_COLUMNS.map((c) => csvCell(c.header)).join(","), ...rows.map((r) => CSV_COLUMNS.map((c) => csvCell(c.get(r))).join(","))].join("\r\n") + "\r\n";
}
