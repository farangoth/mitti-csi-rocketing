import type { ProjectRow } from "./filters";

/** Top bar search, 5.1: matches the project key, account, owner, or region. Every word must match somewhere. */
export function searchProjects(rows: ProjectRow[], query: string, limit = 8): ProjectRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const score = (r: ProjectRow): number => {
    const hay = [r.key, r.account, r.ownerName, r.region].join(" ").toLowerCase();
    if (!words.every((w) => hay.includes(w))) return -1;
    return (r.key.toLowerCase() === words[0] ? 3 : 0) + (r.account.toLowerCase().startsWith(words[0]!) ? 2 : 0) + (r.archived ? -1 : 0);
  };
  return rows.map((r) => ({ r, s: score(r) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s || a.r.account.localeCompare(b.r.account)).slice(0, limit).map((x) => x.r);
}
