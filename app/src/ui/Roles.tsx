import { useCallback, useEffect, useState } from "react";
import { useSession } from "./session";
import { ROLES, type Role } from "../domain/roles";
import { listDirectory, type DirectoryEntry } from "../domain/timeExport";
import { Banner, Empty, Loading } from "./components";
import { asText } from "../lib/untrusted";

interface Row extends DirectoryEntry { role: Role | ""; active: boolean }

/** Roles, 5.20. Admin only. The confirmed role wins over detection (2.5). Only the artifact owner can write the `roles` path. */
export function Roles() {
  const s = useSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [msg, setMsg] = useState<{ tone: "info" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    if (!s.store) { setRows([]); return; }
    try {
      const dir = await listDirectory(s.store);
      setRows(await Promise.all(dir.map(async (e): Promise<Row> => { const d = await s.store!.get(`roles/${e.id}`); return { ...e, role: d && ROLES.includes(d.role as Role) ? (d.role as Role) : "", active: d?.active !== false }; })));
    } catch { setRows([]); setMsg({ tone: "err", text: "The people list could not be read. Reload the page to try again." }); }
  }, [s.store]);
  useEffect(() => { void load(); }, [load]);
  const edit = (id: string, p: Partial<Row>) => setRows((r) => (r ?? []).map((x) => (x.id === id ? { ...x, ...p } : x)));

  async function save(r: Row) {
    if (!s.store || !r.role) { setMsg({ tone: "err", text: `Pick a role for ${r.name} first.` }); return; }
    setBusy(r.id); setMsg(null);
    try { await s.store.put(`roles/${r.id}`, { role: r.role, active: r.active, name: r.name, setBy: s.name, setAt: new Date().toISOString() }, { log: false }); setMsg({ tone: "info", text: `Saved ${r.name} as ${r.role}${r.active ? "" : ", inactive"}. It applies the next time they open the platform.` }); }
    catch { setMsg({ tone: "err", text: `${r.name}'s role was not saved. Only the artifact owner can change roles. Nothing was changed.` }); }
    finally { setBusy(""); }
  }
  if (!s.isAdmin) return null;
  return (
    <section className="card" aria-labelledby="h-roles"><h2 id="h-roles">Roles (admin)</h2>
      <p className="muted">A role set here wins over the one detected from Salesforce. Managers need it set here to see the Team view. When someone is inactive, the role set here is ignored and their own role or the detected one is used.</p>
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
      {rows === null ? <Loading what="people" /> : rows.length === 0 ? <Empty title="No one has opened the platform yet.">People appear here after their first visit.</Empty> : (
        <div className="tablewrap"><table className="plan"><caption className="sr-only">Roles</caption>
          <thead><tr><th scope="col">Person</th><th scope="col">Role</th><th scope="col">Active</th><th scope="col"><span className="sr-only">Save</span></th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><th scope="row">{asText(r.name)}</th>
              <td><select aria-label={`Role of ${r.name}`} value={r.role} onChange={(e) => edit(r.id, { role: e.target.value as Role })}><option value="">Not set</option>{ROLES.map((x) => <option key={x}>{x}</option>)}</select></td>
              <td><input type="checkbox" aria-label={`${r.name} is active`} checked={r.active} onChange={(e) => edit(r.id, { active: e.target.checked })} /></td>
              <td><button type="button" disabled={busy === r.id} onClick={() => void save(r)}>Save</button></td></tr>))}</tbody></table></div>
      )}
    </section>
  );
}
