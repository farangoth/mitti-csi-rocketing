import type { Store } from "../engine/store";
import { DEFAULT_RAG, setRagSettings, type RagSettings } from "./rag";

/** Platform settings, 5.20. Only the artifact owner can write them (database rule). Today they hold the RAG thresholds. */
export const SETTINGS_PATH = "settings/platform";
export interface RagField { key: keyof RagSettings; label: string; min: number; max: number; help: string }
export const RAG_FIELDS: RagField[] = [
  { key: "dueSoonWorkdays", label: "Due soon (working days)", min: 1, max: 20, help: "A task not started and due within this many working days is At risk." },
  { key: "redGap", label: "Off track gap (working days)", min: 1, max: 60, help: "A go-live or handover forecast this many working days after its target is Off track." },
  { key: "redTasksForAmber", label: "Off track tasks that make the project At risk", min: 1, max: 20, help: "This many Off track tasks make the whole project At risk." },
  { key: "overrideDays", label: "RAG override lasts (days)", min: 1, max: 90, help: "A manual RAG override expires after this many days." },
];

/** Every problem with the values, in plain sentences. Empty means they are safe to save. */
export function validateRag(v: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const f of RAG_FIELDS) {
    const n = v[f.key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < f.min || n > f.max) out.push(`${f.label} must be a whole number from ${f.min} to ${f.max}.`);
  }
  return out;
}

/** Reads the settings. A missing or broken document gives the defaults, so the page never depends on it (rule 8). */
export function parseRag(doc: Record<string, unknown> | null | undefined): RagSettings {
  const raw = (doc?.rag ?? {}) as Record<string, unknown>;
  return validateRag(raw).length === 0 ? (raw as unknown as RagSettings) : DEFAULT_RAG;
}
export async function loadPlatformSettings(store: Store): Promise<RagSettings> {
  let c = DEFAULT_RAG;
  try { c = parseRag(await store.get(SETTINGS_PATH)); } catch { /* defaults */ }
  setRagSettings(c);
  return c;
}
export async function savePlatformRag(store: Store, v: RagSettings, who: string): Promise<void> {
  const problems = validateRag(v as unknown as Record<string, unknown>);
  if (problems.length) throw new Error(problems[0]);
  const old = (await store.get(SETTINGS_PATH)) ?? {};
  await store.put(SETTINGS_PATH, { ...old, rag: { dueSoonWorkdays: v.dueSoonWorkdays, redGap: v.redGap, redTasksForAmber: v.redTasksForAmber, overrideDays: v.overrideDays }, updatedBy: who, updatedAt: new Date().toISOString() });
  setRagSettings(v);
}
