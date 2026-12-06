import { useEffect, useState, useCallback, useRef } from "react";
import { useSession } from "../session";
import { listLive } from "../../engine/store";
import { Badge, Banner, Empty, Loading, fmtDate } from "../components";
import { asText } from "../../lib/untrusted";
import { csvCell } from "../../domain/filters";
import { use } from "../../lib/claude";
import type { TabProps } from "./Overview";

export const RAID_TYPES = ["Risk", "Action", "Issue", "Decision"] as const;
const PREFIX: Record<string, string> = { Risk: "R", Action: "A", Issue: "I", Decision: "D" };
const STATUS = ["Open", "In progress", "Closed"];
export interface RaidItem { id: string; key: string; type: string; title: string; owner: string; due: string; status: string; internal: boolean; probability?: number; impact?: number; mitigation?: string; linkedTasks?: string[] }

/** Risk score is probability times impact, 1 to 25. 15 or more is red, 8 to 14 amber (5.9). */
export const riskScore = (r: Pick<RaidItem, "probability" | "impact">) => (r.probability ?? 0) * (r.impact ?? 0);
export const riskTone = (n: number) => (n >= 15 ? "err" : n >= 8 ? "warn" : "ok") as "err" | "warn" | "ok";
const nextKey = (items: { key: string }[], type: string) => `${PREFIX[type]}-${String(items.filter((i) => i.key.startsWith(`${PREFIX[type]}-`)).reduce((m, i) => Math.max(m, Number(i.key.slice(2))), 0) + 1).padStart(2, "0")}`;

export function RaidPage({ d, editable }: TabProps) {
  const s = useSession();
  const [items, setItems] = useState<RaidItem[] | null>(null);
  const [err, setErr] = useState(""); const [msg, setMsg] = useState(""); const [last, setLast] = useState("");
  const adding = useRef(false);
  const [tab, setTab] = useState<string>("All");
  const [f, setF] = useState({ type: "Risk", title: "", owner: "", due: "", probability: 3, impact: 3, mitigation: "", internal: true });
  const load = useCallback(async () => {
    if (!s.store) { setItems([]); setErr(s.dbError); return; }
    try { setItems((await listLive(s.store, `projects/${d.project.key}/raid`)).map((x) => ({ id: x.id, ...(x.data as object) }) as RaidItem).sort((a, b) => a.key.localeCompare(b.key))); setErr(""); }
    catch (e) { setItems([]); setErr(`RAID items could not be read. ${e instanceof Error ? e.message : String(e)} Reload the page to try again.`); }
  }, [s.store, s.dbError, d.project.key]);
  useEffect(() => { void load(); }, [load]);
  if (items === null) return <Loading what="RAID items" />;
  const shown = items.filter((i) => tab === "All" || i.type === tab);
  async function add() {
    if (!s.store) return;
    if (!f.title.trim()) { setMsg("Write a title before you add the item."); return; }
    if (adding.current) return; adding.current = true;
    let key: string;
    try { key = nextKey((await s.store.list(`projects/${d.project.key}/raid`)).map((x) => ({ key: x.id })), f.type); } // archived items count too, so a key is never reused
    catch { adding.current = false; setMsg("The item was not saved. Nothing was changed. Try again."); return; }
    const data = { key, type: f.type, title: f.title.trim().slice(0, 200), owner: f.owner.trim().slice(0, 80), due: f.due, status: "Open", internal: f.internal, ...(f.type === "Risk" ? { probability: f.probability, impact: f.impact, mitigation: f.mitigation.slice(0, 500) } : {}), linkedTasks: [] };
    try { await s.store.put(`projects/${d.project.key}/raid/${key}`, data); setMsg(`${key} added.`); setF({ ...f, title: "", mitigation: "" }); await load(); }
    catch (e) { setMsg(`The item was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); }
    finally { adding.current = false; }
  }
  async function patch(i: RaidItem, p: Partial<RaidItem>) {
    if (!s.store) return;
    try { const { id: _id, ...rest } = i; await s.store.put(`projects/${d.project.key}/raid/${i.id}`, { ...rest, ...p }); await load(); }
    catch (e) { setMsg(`The change was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); }
  }
  async function archive(i: RaidItem) {
    if (!s.store) return;
    try { await s.store.archive(`projects/${d.project.key}/raid/${i.id}`); setLast(i.id); setMsg(`${i.key} archived.`); await load(); } catch (e) { setMsg(`It could not be archived. ${e instanceof Error ? e.message : String(e)}`); }
  }
  async function undo() { if (!s.store || !last) return; try { await s.store.restore(`projects/${d.project.key}/raid/${last}`); setLast(""); setMsg("Restored."); await load(); } catch (e) { setMsg(`It could not be restored. ${e instanceof Error ? e.message : String(e)}`); } }
  async function csv() {
    const dl = await use("downloads");
    if (!dl) { setMsg("Downloads are not available to this page."); return; }
    const head = ["Key", "Type", "Title", "Owner", "Due", "Status", "Score", "Internal"];
    const body = shown.map((i) => [i.key, i.type, i.title, i.owner, i.due, i.status, i.type === "Risk" ? riskScore(i) : "", i.internal ? "Yes" : "No"].map(csvCell).join(","));
    try { await dl.save({ filename: `${d.project.key}-raid.csv`, data: [head.join(","), ...body].join("\r\n") + "\r\n" }); setMsg(`Exported ${shown.length} items.`); } catch (e) { setMsg(`The file was not saved. ${e instanceof Error ? e.message : String(e)}`); }
  }
  return (
    <>
      {err && <Banner tone="err">{err}</Banner>}
      <section className="card" aria-label="RAID items">
        <div role="group" aria-label="Filter by type">{["All", ...RAID_TYPES].map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)} <button type="button" onClick={() => void csv()} disabled={shown.length === 0}>Export CSV</button></div>
        {shown.length === 0 ? <Empty title="No items yet.">Risks, actions, issues, and decisions appear here. Add the first one below.</Empty>
          : <div className="scroll"><table><thead><tr><th scope="col">Key</th><th scope="col">Title</th><th scope="col">Owner</th><th scope="col">Due</th><th scope="col">Status</th><th scope="col">Score</th><th scope="col">Visibility</th><th scope="col"><span className="sr">Actions</span></th></tr></thead>
            <tbody>{shown.map((i) => (
              <tr key={i.id}>
                <td>{asText(i.key)}</td><td>{asText(i.title)}{i.mitigation ? <div className="muted">Mitigation: {asText(i.mitigation)}</div> : null}</td><td>{asText(i.owner)}</td><td>{i.due ? fmtDate(i.due) : ""}</td>
                <td><select aria-label={`Status of ${i.key}`} value={i.status} disabled={!editable} onChange={(e) => void patch(i, { status: e.target.value })}>{STATUS.map((x) => <option key={x}>{x}</option>)}</select></td>
                <td>{i.type === "Risk" ? <Badge tone={riskTone(riskScore(i))}>{riskScore(i)} {riskScore(i) >= 15 ? "High" : riskScore(i) >= 8 ? "Medium" : "Low"}</Badge> : ""}</td>
                <td><label className="check"><input type="checkbox" checked={i.internal} disabled={!editable} onChange={(e) => void patch(i, { internal: e.target.checked })} /> Internal</label></td>
                <td>{editable && <button type="button" className="link" onClick={() => void archive(i)} aria-label={`Archive ${i.key}`}>Archive</button>}</td>
              </tr>))}</tbody></table></div>}
        {msg && <p role="status">{msg} {last && <button type="button" className="link" onClick={() => void undo()}>Undo</button>}</p>}
      </section>
      {editable && <section className="card" aria-labelledby="h-raid-add"><h2 id="h-raid-add">Add an item</h2>
        <div className="form">
          <label>Type<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{RAID_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label>Title<input value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
          <label>Owner<input value={f.owner} maxLength={80} onChange={(e) => setF({ ...f, owner: e.target.value })} /></label>
          <label>Due<input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></label>
          {f.type === "Risk" && <><label>Probability (1 to 5)<input type="number" min={1} max={5} value={f.probability} onChange={(e) => setF({ ...f, probability: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })} /></label>
            <label>Impact (1 to 5)<input type="number" min={1} max={5} value={f.impact} onChange={(e) => setF({ ...f, impact: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })} /></label>
            <label>Mitigation<input value={f.mitigation} maxLength={500} onChange={(e) => setF({ ...f, mitigation: e.target.value })} /></label></>}
          <label className="check"><input type="checkbox" checked={f.internal} onChange={(e) => setF({ ...f, internal: e.target.checked })} /> Internal only</label>
          <div className="actions"><button type="button" onClick={() => void add()}>Add item</button></div>
        </div>
        <p className="muted">Items start as internal. Untick Internal to show an item in the customer view.</p>
      </section>}
    </>
  );
}
