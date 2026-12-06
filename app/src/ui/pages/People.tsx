import { useState } from "react";
import { useSession } from "../session";
import { Banner, Empty } from "../components";
import { asText } from "../../lib/untrusted";
import type { TabProps } from "./Overview";

const SIDES = [["mitti", "Mitti team"], ["customer", "Customer"], ["partner", "Partner"]] as const;

export function PeoplePage({ d, reload, editable }: TabProps) {
  const s = useSession();
  const [f, setF] = useState({ name: "", role: "", email: "", side: "customer" });
  const [msg, setMsg] = useState(""); const [last, setLast] = useState("");
  const people = d.people.filter((p) => p.archived !== true);
  async function add() {
    if (!s.store) return;
    if (!f.name.trim()) { setMsg("Write a name before you add the person."); return; }
    try { await s.store.put(`projects/${d.project.key}/people/${crypto.randomUUID()}`, { name: f.name.trim().slice(0, 80), role: f.role.trim().slice(0, 80), email: f.email.trim().slice(0, 120), side: f.side, source: "Manual", active: true }); setF({ ...f, name: "", role: "", email: "" }); setMsg("Person added."); await reload(); }
    catch (e) { setMsg(`The person was not saved. ${e instanceof Error ? e.message : String(e)} Try again.`); }
  }
  async function toggle(id: string, active: boolean) {
    if (!s.store) return;
    const p = d.people.find((x) => x.id === id); if (!p) return;
    const { id: _id, ...rest } = p;
    try { await s.store.put(`projects/${d.project.key}/people/${id}`, { ...rest, active }); await reload(); } catch (e) { setMsg(`The change was not saved. ${e instanceof Error ? e.message : String(e)}`); }
  }
  async function archive(id: string) { if (!s.store) return; try { await s.store.archive(`projects/${d.project.key}/people/${id}`); setLast(id); setMsg("Person archived."); await reload(); } catch (e) { setMsg(`It could not be archived. ${e instanceof Error ? e.message : String(e)}`); } }
  async function undo() { if (!s.store || !last) return; try { await s.store.restore(`projects/${d.project.key}/people/${last}`); setLast(""); setMsg("Restored."); await reload(); } catch (e) { setMsg(`It could not be restored. ${e instanceof Error ? e.message : String(e)}`); } }
  return (
    <>
      {SIDES.map(([side, label]) => {
        const list = people.filter((p) => (p.side as string) === side);
        return (
          <section className="card" key={side} aria-labelledby={`h-${side}`}>
            <h2 id={`h-${side}`}>{label}</h2>
            {side === "mitti" && <p>{asText(d.project.ownerName)} <span className="badge idle">Project owner</span></p>}
            {list.length === 0 ? (side === "mitti" ? <p className="muted">Add the CSE, CDA, or others who work on this project.</p> : <Empty title={`No ${label.toLowerCase()} contacts yet.`}>{side === "customer" ? "Contacts from the AC Request are added when the project starts. Add anyone else below." : "Add people from partner companies below."}</Empty>)
              : <table><thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">Email</th><th scope="col">Active</th><th scope="col"><span className="sr">Actions</span></th></tr></thead>
                <tbody>{list.map((p) => <tr key={p.id}><td>{asText(p.name)}</td><td>{asText(p.role)}</td><td>{asText(p.email)}</td>
                  <td><label className="check"><input type="checkbox" checked={p.active !== false} disabled={!editable} onChange={(e) => void toggle(p.id, e.target.checked)} aria-label={`${p.name} is active`} /> Active</label></td>
                  <td>{editable && <button type="button" className="link" onClick={() => void archive(p.id)} aria-label={`Archive ${p.name}`}>Archive</button>}</td></tr>)}</tbody></table>}
          </section>);
      })}
      {msg && <p role="status">{msg} {last && <button type="button" className="link" onClick={() => void undo()}>Undo</button>}</p>}
      {editable && <section className="card" aria-labelledby="h-people-add"><h2 id="h-people-add">Add a person</h2>
        <div className="form">
          <label>Name<input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>Role<input value={f.role} maxLength={80} onChange={(e) => setF({ ...f, role: e.target.value })} /></label>
          <label>Email<input value={f.email} maxLength={120} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label>Side<select value={f.side} onChange={(e) => setF({ ...f, side: e.target.value })}>{SIDES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <div className="actions"><button type="button" onClick={() => void add()}>Add person</button></div>
        </div>
        <Banner tone="info">Salesforce contacts are added once, when the project starts. Refreshing them from Salesforce arrives later.</Banner>
      </section>}
    </>
  );
}
