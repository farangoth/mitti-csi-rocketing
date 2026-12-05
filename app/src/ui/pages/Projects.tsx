import { useMemo, useState } from "react";
import { useSession } from "../session";
import { useData } from "../projectsData";
import { Banner, Empty, Loading, RagPill, fmtShort } from "../components";
import { asText } from "../../lib/untrusted";
import { EMPTY_FILTERS, FILTER_KEYS, applyFilters, countActive, optionsFor, saveFilter, sortRows, toCsv, type FilterKey, type Filters, type ProjectRow, type SavedFilter, type SortKey } from "../../domain/filters";
import { use } from "../../lib/claude";
import { can } from "../../domain/roles";
import { listArchivedProjects, restoreProject } from "../../domain/projectActions";
import { useEffect } from "react";

/** Archived projects with Restore, for managers and admin. Archiving never removes data (rule 1). */
function ArchivedProjects({ reload }: { reload: () => void }) {
  const s = useSession();
  const [rows, setRows] = useState<{ key: string; account: string }[] | null>(null); const [msg, setMsg] = useState("");
  const allowed = can(s.role.role, "changeOwner", { admin: s.isAdmin });
  useEffect(() => { if (!allowed || !s.store) return; let on = true; listArchivedProjects(s.store).then((x) => on && setRows(x)).catch(() => on && setRows([])); return () => { on = false; }; }, [allowed, s.store]);
  if (!allowed || !s.store) return null;
  const store = s.store;
  async function restore(key: string) {
    try { await restoreProject(store, key); setRows((r) => (r ?? []).filter((x) => x.key !== key)); setMsg(`${key} is back in Projects.`); reload(); }
    catch (e) { setMsg(`${key} was not restored. ${e instanceof Error ? e.message : ""} Try again.`.replace("  ", " ")); }
  }
  return (
    <section className="card" aria-labelledby="h-archp"><h2 id="h-archp">Archived projects</h2>
      {rows === null ? <p className="muted">Loading archived projects.</p>
        : rows.length === 0 ? <Empty title="No archived projects.">A project you archive from its Overview appears here, and you can restore it.</Empty>
        : <ul>{rows.map((r) => <li key={r.key}>{asText(r.account)} ({asText(r.key)}) <button type="button" className="link" onClick={() => void restore(r.key)} aria-label={`Restore project ${asText(r.key)}`}>Restore</button></li>)}</ul>}
      {msg && <Banner tone="info">{msg}</Banner>}
    </section>
  );
}

/** Filters survive navigation (5.3): they live outside the page so leaving and coming back keeps them. */
let kept: Filters = EMPTY_FILTERS;
let keptSort: { key: SortKey; dir: "asc" | "desc" } = { key: "goLiveForecast", dir: "asc" };
const LABEL: Record<FilterKey, string> = { region: "Region", owner: "Owner", type: "Type", tier: "Tier", status: "Status", phase: "Phase", rag: "RAG" };
const RAG_OF: Record<string, string> = { "On track": "Green", "At risk": "Amber", "Off track": "Red" };

export function Projects() {
  const s = useSession(); const d = useData();
  const [f, setF] = useState<Filters>(kept);
  const [sort, setSort] = useState(keptSort);
  const [name, setName] = useState(""); const [msg, setMsg] = useState("");
  const [saved, setSaved] = useState<SavedFilter[] | null>(null);
  const update = (n: Filters) => { kept = n; setF(n); };
  const rows = d.rows ?? [];
  const shown = useMemo(() => sortRows(applyFilters(rows, f, s.sf?.id ?? null), sort.key, sort.dir), [rows, f, sort, s.sf]);
  if (d.rows === null) return <><h1>Projects</h1><Loading what="projects" /></>;
  const sortBy = (key: SortKey) => { const n = { key, dir: sort.key === key && sort.dir === "asc" ? "desc" as const : "asc" as const }; keptSort = n; setSort(n); };
  const th = (key: SortKey, label: string) => <th scope="col" aria-sort={sort.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}><button type="button" className="link" onClick={() => sortBy(key)}>{label}</button></th>;

  const list = saved ?? (s.savedFilters as SavedFilter[]).filter((x) => x && typeof x.name === "string" && x.filters);
  async function persist(next: SavedFilter[]) { setSaved(next); try { await s.saveProfile({ savedFilters: next }); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } }
  async function exportCsv() {
    const dl = await use("downloads");
    if (!dl) { setMsg("Downloads are not available to this page, so the file could not be saved."); return; }
    try { await dl.save({ filename: "projects.csv", data: toCsv(shown) }); setMsg(`Exported ${shown.length} projects.`); } catch (e) { setMsg(`The file was not saved. ${e instanceof Error ? e.message : String(e)}`); }
  }
  return (
    <>
      <h1>Projects</h1>
      {d.rowsError && <Banner tone="err">{d.rowsError}</Banner>}
      <section className="card" aria-label="Filters">
        <label className="check"><input type="checkbox" checked={f.mine} onChange={(e) => update({ ...f, mine: e.target.checked })} /> My projects only</label>
        <label className="check"><input type="checkbox" checked={f.includeClosed} onChange={(e) => update({ ...f, includeClosed: e.target.checked })} /> Include closed and cancelled</label>
        <div className="filters">
          {FILTER_KEYS.map((k) => (
            <details key={k}><summary>{LABEL[k]}{f[k].length ? ` (${f[k].length})` : ""}</summary>
              {optionsFor(rows, k).length === 0 ? <p className="muted">No values yet.</p> : optionsFor(rows, k).map((o) => (
                <label key={o} className="check"><input type="checkbox" checked={f[k].includes(o)} onChange={(e) => update({ ...f, [k]: e.target.checked ? [...f[k], o] : f[k].filter((x) => x !== o) })} /> {asText(o)}</label>))}
            </details>))}
        </div>
        <p>{countActive(f) > 0 && <button type="button" onClick={() => update({ ...EMPTY_FILTERS, mine: f.mine, includeClosed: f.includeClosed })}>Clear filters</button>} <button type="button" onClick={() => void exportCsv()} disabled={shown.length === 0}>Export CSV</button></p>
        <div className="form">
          <label>Save this view as<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
          <div className="actions"><button type="button" onClick={() => { try { void persist(saveFilter(list, name, f)); setName(""); setMsg("View saved."); } catch (e) { setMsg(e instanceof Error ? e.message : String(e)); } }}>Save view</button></div>
          {list.length > 0 && <label>Saved views<select value="" onChange={(e) => { const v = list.find((x) => x.name === e.target.value); if (v) update(v.filters); }}><option value="">Choose a view</option>{list.map((v) => <option key={v.name}>{asText(v.name)}</option>)}</select></label>}
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>

      {shown.length === 0 ? <Empty title="No projects match.">{rows.length === 0 ? "Projects you start from an AC Request on Home appear here." : "Clear a filter or untick My projects only to see more."}</Empty>
        : <div className="scroll"><table><thead><tr>{th("key", "Project")}{th("account", "Account")}{th("rag", "RAG")}{th("phase", "Phase")}{th("status", "Status")}{th("goLiveForecast", "Go-live forecast")}{th("goLiveGap", "Gap")}{th("ownerName", "Owner")}<th scope="col">Flags</th></tr></thead>
          <tbody>{shown.map((r: ProjectRow) => <tr key={r.key}><td><a href={`#project-${r.key}`}>{asText(r.key)}</a></td><td>{asText(r.account)}</td><td><RagPill rag={RAG_OF[r.rag] ?? ""} /></td><td>{asText(r.phase)}</td><td>{asText(r.status)}</td><td>{fmtShort(r.goLiveForecast)}</td><td className="num">{r.goLiveGap > 0 ? `+${r.goLiveGap}` : r.goLiveGap}</td><td>{asText(r.ownerName)}</td><td>{r.flags.map((x) => asText(x)).join(", ")}</td></tr>)}</tbody></table></div>}
      <p className="muted">Gap is working days between forecast and target. Positive means late.</p>
      <ArchivedProjects reload={d.reload} />
    </>
  );
}
