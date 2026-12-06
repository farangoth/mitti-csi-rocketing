import { safeHttpsUrl } from "../lib/untrusted";
import { clean } from "./advisor";

/** Readers for the Mitti org, meetings, and calls cards (5.5). The connector shapes are read tolerantly, and anything unreadable becomes "not shown". */
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

export interface Seats { type: string; used: number; allocated: number | null }
/** Finds seat counts anywhere in the answer: an object with a used count and an allocated count, named by its key. */
export function readSeats(payload: unknown): Seats[] {
  const out: Seats[] = [];
  const walk = (v: unknown, name: string, depth: number) => {
    const o = rec(v); if (depth > 4) return;
    const used = num(o.used ?? o.usedCount ?? o.inUse), alloc = num(o.allocated ?? o.total ?? o.allocatedCount ?? o.bought);
    if (used !== null && /premium|collab|lite|seat/i.test(name) && out.length < 6) out.push({ type: clean(name.replace(/seats?/i, "").replace(/_/g, " ").trim() || "Seats", 40), used, allocated: alloc });
    else for (const [k, x] of Object.entries(o)) if (x && typeof x === "object") walk(x, k, depth + 1);
  };
  walk(payload, "seats", 0);
  return out;
}
export interface Meeting { title: string; start: string; url: string }
export function readEvents(payload: unknown): Meeting[] {
  const p = rec(payload);
  return arr(p.events ?? p.items ?? payload).slice(0, 20).map((x) => {
    const e = rec(x), st = rec(e.start);
    return { title: clean(e.summary ?? e.title, 120), start: String(st.dateTime ?? st.date ?? e.start ?? "").slice(0, 16), url: safeHttpsUrl(e.htmlLink ?? e.viewUrl) ?? "" };
  }).filter((m) => m.title && m.start);
}
