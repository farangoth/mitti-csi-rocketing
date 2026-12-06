import type { Db } from "../lib/claude";
import { ADD_ONS, FEATURES } from "./seed/catalogues";
import { ONBOARDING_TEMPLATE } from "./seed/onboarding";
import type { Template, TemplateRow } from "./types";

/**
 * Data layer, 3.8 and 8.3.
 *  - The port has NO delete method. Nothing in the app can remove data (rule 1, 2.2). Archive and restore only.
 *  - Writes to the same document run one at a time (runtime rule). Different documents can be written together.
 *  - Changes under projects/{key}/ are written to that project's activity log (2.9) with the values before.
 *  - Who may write is checked by the app's role layer (Monday), not here.
 */
export type Doc = Record<string, unknown>;
export interface DbPort {
  get(path: string): Promise<Doc | null>;
  set(path: string, value: Doc): Promise<void>;
  list(collectionPath: string): Promise<{ id: string; data: Doc }[]>;
}

export interface LogEntry extends Doc { at: string; by: string; action: "create" | "update" | "archive" | "restore"; path: string; before: Doc | null; detail?: Doc }

const clean = (v: Doc): Doc => JSON.parse(JSON.stringify(v)) as Doc; // drops undefined, which documents cannot hold

export function projectOf(path: string): string | null {
  const m = /^projects\/([^/]+)\//.exec(path);
  return m ? m[1]! : null;
}

export interface PutOptions { log?: boolean }

/** The db treats an even number of path segments as a document and an odd number as a collection (8.3). A wrong shape is caught here with a clear message. */
export function checkDocPath(path: string): string {
  if (path.split("/").length % 2 !== 0 || path.split("/").some((x) => !x)) throw new Error(`The path "${path}" is not a document path (it needs an even number of parts). This is a bug in the platform: tell Clément.`);
  return path;
}
export function checkCollectionPath(path: string): string {
  if (path.split("/").length % 2 !== 1 || path.split("/").some((x) => !x)) throw new Error(`The path "${path}" is not a collection path (it needs an odd number of parts). This is a bug in the platform: tell Clément.`);
  return path;
}

export function createStore(rawPort: DbPort, by: string, now: () => string = () => new Date().toISOString()) {
  const port: DbPort = { get: (p) => rawPort.get(checkDocPath(p)), set: (p, v) => rawPort.set(checkDocPath(p), v), list: (c) => rawPort.list(checkCollectionPath(c)) };
  // One write at a time per document (runtime rule). Different documents can be written in parallel.
  const chains = new Map<string, Promise<unknown>>();
  let counter = 0;
  const queued = <T>(path: string, fn: () => Promise<T>): Promise<T> => {
    const prev = chains.get(path) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    const tail = run.catch(() => undefined);
    chains.set(path, tail);
    void tail.then(() => { if (chains.get(path) === tail) chains.delete(path); });
    return run;
  };
  const writeLog = async (project: string, entry: LogEntry) => {
    const id = `${Date.parse(entry.at).toString(36)}-${(counter++).toString(36)}`;
    await port.set(`projects/${project}/log/${id}`, clean(entry));
  };
  const logIt = async (action: LogEntry["action"], path: string, before: Doc | null) => {
    const project = projectOf(path);
    if (!project || path.includes("/log/")) return;
    await writeLog(project, { at: now(), by, action, path, before });
  };
  return {
    get: (path: string) => port.get(path),
    list: (collectionPath: string) => port.list(collectionPath),
    /** Create or replace a document. Returns what was there before (null if new). */
    put: (path: string, data: Doc, opts: PutOptions = {}) => queued(path, async () => {
      const before = await port.get(path);
      await port.set(path, clean(data));
      if (opts.log !== false) await logIt(before ? "update" : "create", path, before);
      return before;
    }),
    /** Many documents at once, without a log entry each. Pair with note(). Progress is reported after each write. */
    putMany: async (entries: { path: string; data: Doc }[], onProgress?: (done: number, total: number) => void, concurrency = 6) => {
      let next = 0, done = 0;
      const worker = async () => {
        while (next < entries.length) {
          const e = entries[next++]!;
          await queued(e.path, () => port.set(e.path, clean(e.data)));
          onProgress?.(++done, entries.length);
        }
      };
      await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker));
    },
    /** One activity log entry for an event that touched many documents, such as creating a project (2.9). */
    note: (project: string, action: LogEntry["action"], detail: Doc) => writeLog(project, { at: now(), by, action, path: `projects/${project}`, before: null, detail }),
    /** Archive instead of delete, with the old values in the log so it can be undone (2.2). */
    archive: (path: string) => queued(path, async () => {
      const before = await port.get(path);
      if (!before) throw new Error(`There is nothing at ${path} to archive. Check the name and try again.`);
      await port.set(path, clean({ ...before, archived: true, archivedAt: now(), archivedBy: by }));
      await logIt("archive", path, before);
    }),
    restore: (path: string) => queued(path, async () => {
      const before = await port.get(path);
      if (!before) throw new Error(`There is nothing at ${path} to restore. Check the name and try again.`);
      const { archivedAt: _a, archivedBy: _b, ...rest } = before;
      await port.set(path, clean({ ...rest, archived: false }));
      await logIt("restore", path, before);
    }),
  };
}
export type Store = ReturnType<typeof createStore>;

/** Live (not archived) documents of a collection. */
export async function listLive(store: Store, path: string) {
  return (await store.list(path)).filter((d) => d.data.archived !== true);
}

// ---------- Seed templates (step 8) ----------

export interface SeedResult { template: "created" | "updated" | "unchanged"; rows: number; addOns: number; features: number }

/** Writes the onboarding template and catalogues. Run by the owner after publish; seeds are never hardcoded in the page (runtime rule). */
export async function seedTemplates(store: Store, now: () => string = () => new Date().toISOString()): Promise<SeedResult> {
  const t = ONBOARDING_TEMPLATE;
  const existing = await store.get(`templates/${t.id}`);
  const same = existing && ((existing.version as number) > t.version || (existing.version === t.version && existing.rowCount === t.rows.length)); // never overwrite a version published from the editor
  if (!same) {
    await store.put(`templates/${t.id}`, { id: t.id, offering: t.offering, tiers: t.tiers, version: t.version, status: t.status, rowCount: t.rows.length, seededAt: now() });
    for (const [order, row] of t.rows.entries()) await store.put(`templates/${t.id}/rows/${row.key}`, { ...row, order });
    await store.put("catalogues/addons", { items: ADD_ONS });
    await store.put("catalogues/features", { items: FEATURES });
  }
  return { template: same ? "unchanged" : existing ? "updated" : "created", rows: t.rows.length, addOns: ADD_ONS.length, features: FEATURES.length };
}

export async function loadTemplate(store: Store, id: string): Promise<Template | null> {
  const meta = await store.get(`templates/${id}`);
  if (!meta) return null;
  const rows = (await listLive(store, `templates/${id}/rows`)).map((d) => d.data as unknown as TemplateRow & { order: number }).sort((a, b) => a.order - b.order);
  return { id, offering: meta.offering as Template["offering"], tiers: meta.tiers as Template["tiers"], version: meta.version as number, status: meta.status as Template["status"], rows: rows.map(({ order: _o, ...r }) => r as TemplateRow) };
}

// ---------- Adapter for window.claude db ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
/** Snapshot shapes are UNVERIFIED: accept a plain value, or an object with data(), and arrays or forEach for collections. */
function snapData(snap: unknown): Doc | null {
  if (isObj(snap) && typeof snap.exists === "boolean" && !snap.exists) return null;
  const d = isObj(snap) && typeof snap.data === "function" ? (snap.data as () => unknown)() : snap;
  return isObj(d) ? (d as Doc) : null;
}
export function claudePort(db: Db): DbPort {
  return {
    get: async (path) => snapData(await db.doc(path).get()),
    set: async (path, value) => { await db.doc(path).set(value); },
    list: async (path) => {
      const col = db.collection(path);
      if (!col.get) throw new Error("This database does not list collections. Check the db capability.");
      const snap = await col.get();
      const out: { id: string; data: Doc }[] = [];
      const docs = isObj(snap) && Array.isArray(snap.docs) ? snap.docs : Array.isArray(snap) ? snap : null;
      if (docs) for (const d of docs) { if (isObj(d)) { const data = snapData(d); if (data && typeof d.id === "string") out.push({ id: d.id, data }); } }
      else if (isObj(snap) && typeof snap.forEach === "function") (snap.forEach as (f: (d: unknown) => void) => void)((d) => { if (isObj(d)) { const data = snapData(d); if (data && typeof d.id === "string") out.push({ id: d.id, data }); } });
      return out;
    },
  };
}

/** In-memory port for tests and for the page when no database is available. */
export function memoryPort(): DbPort & { docs: Map<string, Doc> } {
  const docs = new Map<string, Doc>();
  const depth = (p: string) => p.split("/").length;
  return {
    docs,
    get: async (p) => (docs.has(p) ? (JSON.parse(JSON.stringify(docs.get(p))) as Doc) : null),
    set: async (p, v) => { docs.set(p, JSON.parse(JSON.stringify(v)) as Doc); },
    list: async (c) => [...docs.entries()].filter(([p]) => p.startsWith(c + "/") && depth(p) === depth(c) + 1).map(([p, d]) => ({ id: p.slice(c.length + 1), data: JSON.parse(JSON.stringify(d)) as Doc })),
  };
}
