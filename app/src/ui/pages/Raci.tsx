import { useCallback, useEffect, useState } from "react";
import { useSession } from "../session";
import { listLive } from "../../engine/store";
import { Banner, Empty, Loading } from "../components";
import { asText } from "../../lib/untrusted";
import { PHASE_NAMES } from "../../domain/summary";
import type { TabProps } from "./Overview";

const VALUES = ["", "R", "A", "C", "I"];
interface Row { id: string; label: string; order: number; cells: Record<string, string> }
const MEANING = "R is responsible, A is accountable, C is consulted, I is informed.";

export function RaciPage({ d, editable }: TabProps) {
  const s = useSession();
  const [rows, setRows] = useState<Row[] | null>(null); const [msg, setMsg] = useState("");
  const people = [{ id: "owner", name: d.project.ownerName, side: "Mitti" }, ...d.people.filter((p) => p.archived !== true && p.active !== false).map((p) => ({ id: p.id, name: p.name, side: String(p.side ?? "") }))];
  const load = useCallback(async () => {
    if (!s.store) { setRows([]); return; }
    try { setRows((await listLive(s.store, `projects/${d.project.key}/raci`)).map((x) => ({ id: x.id, ...(x.data as object) }) as Row).sort((a, b) => a.order - b.order)); }
    catch (e) { setRows([]); setMsg(`The RACI could not be read. ${e instanceof Error ? e.message : String(e)} Reload the page to try again.`); }
  }, [s.store, d.project.key]);
  useEffect(() => { void load(); }, [load]);
  if (rows === null) return <Loading what="the RACI" />;

  /** Pre-fill from the template's owner teams (5.10): the project owner is R where the Mitti COM owns tasks, customer contacts are I. */
  async function prefill() {
    if (!s.store) return;
    try {
      for (let ph = 0; ph < PHASE_NAMES.length; ph++) {
        const inPh = d.tasks.filter((t) => t.phase === ph);
        if (inPh.length === 0) continue;
        const cells: Record<string, string> = {};
        if (inPh.some((t) => t.owner === "COM")) cells.owner = "R";
        for (const p of d.people) if (p.side === "customer" && p.archived !== true) cells[p.id] = "I";
        await s.store.put(`projects/${d.project.key}/raci/phase-${ph}`, { label: PHASE_NAMES[ph], order: ph, cells });
      }
      setMsg("RACI created from the plan."); await load();
    } catch (e) { setMsg(`The RACI was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); }
  }
  async function setCell(r: Row, person: string, v: string) {
    if (!s.store) return;
    if (v === "A" && Object.entries(r.cells).some(([k, x]) => x === "A" && k !== person)) { setMsg(`${r.label} already has an accountable person. Only one A is allowed per row. Change the other one first.`); return; }
    const { id: _id, ...rest } = r;
    try { await s.store.put(`projects/${d.project.key}/raci/${r.id}`, { ...rest, cells: { ...r.cells, [person]: v } }); setMsg(""); await load(); }
    catch (e) { setMsg(`The change was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); }
  }
  return (
    <>
      <section className="card" aria-labelledby="h-raci">
        <h2 id="h-raci">RACI</h2>
        <p className="muted">{MEANING} Each row has one A. The RACI is shown in the customer view.</p>
        {rows.length === 0 ? <Empty title="No RACI yet.">{editable ? "Create it from the plan. It adds a row per phase and fills in the project owner." : "The project owner has not created it yet."}</Empty>
          : <div className="scroll"><table><thead><tr><th scope="col">Phase</th>{people.map((p) => <th scope="col" key={p.id}>{asText(p.name)}</th>)}</tr></thead>
            <tbody>{rows.map((r) => { const hasA = Object.values(r.cells).includes("A"); return <tr key={r.id}><th scope="row">{asText(r.label)}{!hasA && <div className="badge warn">No accountable person</div>}</th>{people.map((p) => <td key={p.id}><select aria-label={`${r.label}, ${p.name}`} value={r.cells[p.id] ?? ""} disabled={!editable} onChange={(e) => void setCell(r, p.id, e.target.value)}>{VALUES.map((v) => <option key={v} value={v}>{v || "None"}</option>)}</select></td>)}</tr>; })}</tbody></table></div>}
        {editable && rows.length === 0 && <p><button type="button" onClick={() => void prefill()}>Create RACI from the plan</button></p>}
        {msg && <Banner tone="warn">{msg}</Banner>}
      </section>
    </>
  );
}
